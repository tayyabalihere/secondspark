import { Body, Controller, Get, Post, Param, Query, Req, UseGuards, BadRequestException, ForbiddenException, NotFoundException, HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from './data';
import { Auth, AuthRequest, access } from './access';
const peerFields={id:true,name:true,role:true,suspended:true} as const;
const memberWhere=(userId:string)=>({OR:[{userAId:userId},{userBId:userId}]});
async function participant(id:string,userId:string,client:Prisma.TransactionClient=db){
  const chat=await client.conversation.findFirst({where:{id,...memberWhere(userId)},include:{userA:{select:peerFields},userB:{select:peerFields}}});
  if(!chat)throw new NotFoundException('Conversation not found.');return chat;
}
function other<T extends {userAId:string;userA:unknown;userB:unknown}>(chat:T,userId:string){return (chat.userAId===userId?chat.userB:chat.userA) as {id:string;name:string;role:string;suspended:boolean};}
async function blocked(a:string,b:string,client:Prisma.TransactionClient=db){return !!await client.userBlock.findFirst({where:{OR:[{blockerId:a,blockedId:b},{blockerId:b,blockedId:a}]}});}
const seqInput=z.coerce.number().int().min(1).max(2147483647);
async function sendTransaction<T>(work:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T>{
  for(let attempt=0;;attempt++){
    try{return await db.$transaction(work,{isolationLevel:'Serializable'});}
    catch(error){
      if(attempt>=2||!(error instanceof Prisma.PrismaClientKnownRequestError)||!['P2034','P2002'].includes(error.code))throw error;
    }
  }
}

@Controller('api/chats')
@UseGuards(Auth)
export class Chat {
  @Get() async inbox(@Req() req:AuthRequest){
    const chats=await db.conversation.findMany({where:memberWhere(req.user.id),include:{userA:{select:peerFields},userB:{select:peerFields},messages:{orderBy:{seq:'desc'},take:1}},orderBy:[{lastMessageAt:'desc'},{id:'asc'}]});
    const blocks=await db.userBlock.findMany({where:{OR:[{blockerId:req.user.id},{blockedId:req.user.id}]}});
    const unread=chats.length?await db.directMessage.groupBy({by:['conversationId'],where:{senderId:{not:req.user.id},OR:chats.map(c=>({conversationId:c.id,seq:{gt:c.userAId===req.user.id?c.lastReadA:c.lastReadB}}))},_count:{_all:true}}):[];
    return chats.map(c=>{
      const peer=other(c,req.user.id);const last=c.messages[0];
      return {id:c.id,peer:{id:peer.id,name:peer.name,role:peer.role},projectId:c.projectId,projectTitle:c.projectTitle,lastMessageAt:c.lastMessageAt,lastMessage:last?{seq:last.seq,text:last.text.slice(0,160),senderId:last.senderId,createdAt:last.createdAt}:null,unread:unread.find(n=>n.conversationId===c.id)?._count._all||0,peerReadThrough:c.userAId===req.user.id?c.lastReadB:c.lastReadA,blockedByMe:blocks.some(b=>b.blockerId===req.user.id&&b.blockedId===peer.id),canSend:!peer.suspended&&!blocks.some(b=>b.blockerId===peer.id||b.blockedId===peer.id)};
    });
  }
  @Get('unread') async unread(@Req() req:AuthRequest){
    const chats=await db.conversation.findMany({where:memberWhere(req.user.id),select:{id:true,userAId:true,lastReadA:true,lastReadB:true}});
    return {unread:chats.length?await db.directMessage.count({where:{senderId:{not:req.user.id},OR:chats.map(c=>({conversationId:c.id,seq:{gt:c.userAId===req.user.id?c.lastReadA:c.lastReadB}}))}}):0};
  }
  @Post() async start(@Body() body:unknown,@Req() req:AuthRequest){
    const {userId,projectId}=z.object({userId:z.string().min(1).max(80),projectId:z.string().min(1).max(80).optional()}).parse(body);
    if(userId===req.user.id)throw new BadRequestException('Choose another person to chat with.');
    const peer=await db.user.findUnique({where:{id:userId},select:peerFields});
    if(!peer||peer.suspended)throw new NotFoundException('This account is not available for chat.');
    if(await blocked(userId,req.user.id))throw new ForbiddenException('Messaging is unavailable for this account.');
    let projectTitle='';
    if(projectId){
      const p=await access(projectId,req);
      if(p.moderated)throw new ForbiddenException('New conversations cannot start from hidden projects.');
      if(p.ownerId!==req.user.id&&p.ownerId!==userId)throw new BadRequestException('Project conversations must include the project founder/owner. Use a profile chat to contact another contributor.');
      await access(projectId,{user:{id:userId,role:peer.role}} as AuthRequest);
      projectTitle=p.title;
    }
    const [userAId,userBId]=[req.user.id,userId].sort();const contextKey=projectId?`project:${projectId}`:'profile';
    return db.conversation.upsert({where:{userAId_userBId_contextKey:{userAId,userBId,contextKey}},update:{},create:{userAId,userBId,contextKey,projectId,projectTitle},select:{id:true}});
  }
  @Get(':id/messages') async messages(@Param('id') id:string,@Query() query:unknown,@Req() req:AuthRequest){
    const {before,after}=z.object({before:seqInput.optional(),after:z.coerce.number().int().min(0).max(2147483647).optional()}).parse(query);
    if(before!==undefined&&after!==undefined)throw new BadRequestException('Use before or after, not both.');
    const chat=await participant(id,req.user.id);
    const forward=after!==undefined;const limit=forward?100:50;
    const rows=await db.directMessage.findMany({where:{conversationId:id,...(before!==undefined?{seq:{lt:before}}:after!==undefined?{seq:{gt:after}}:{})},orderBy:{seq:forward?'asc':'desc'},take:limit+1});
    const hasMore=rows.length>limit;const selected=rows.slice(0,limit);
    return {messages:forward?selected:selected.reverse(),hasMore,peerReadThrough:chat.userAId===req.user.id?chat.lastReadB:chat.lastReadA};
  }
  @Post(':id/messages') async send(@Param('id') id:string,@Body() body:unknown,@Req() req:AuthRequest){
    const input=z.object({text:z.string().trim().min(1).max(4000),clientId:z.string().uuid()}).parse(body);
    return sendTransaction(async tx=>{
      const chat=await participant(id,req.user.id,tx);const peer=other(chat,req.user.id);
      if(peer.suspended||await blocked(peer.id,req.user.id,tx))throw new ForbiddenException('Messaging is unavailable for this account.');
      const existing=await tx.directMessage.findUnique({where:{conversationId_senderId_clientId:{conversationId:id,senderId:req.user.id,clientId:input.clientId}}});
      if(existing){if(existing.text!==input.text)throw new BadRequestException('A retry must contain the original message.');return existing;}
      if(await tx.directMessage.count({where:{senderId:req.user.id,createdAt:{gte:new Date(Date.now()-60000)}}})>=30)throw new HttpException('Message limit reached. Please wait a minute.',429);
      const message=await tx.directMessage.create({data:{conversationId:id,senderId:req.user.id,...input}});
      await tx.conversation.update({where:{id},data:{lastMessageAt:message.createdAt}});
      return message;
    });
  }
  @Post(':id/read') async read(@Param('id') id:string,@Body() body:unknown,@Req() req:AuthRequest){
    const {through}=z.object({through:seqInput}).parse(body);
    const chat=await participant(id,req.user.id);
    if(!await db.directMessage.findFirst({where:{conversationId:id,seq:through}}))throw new BadRequestException('Choose a message in this conversation.');
    // Conditional updates never move a read cursor backwards during overlapping polls.
    if(chat.userAId===req.user.id)await db.conversation.updateMany({where:{id,lastReadA:{lt:through}},data:{lastReadA:through}});
    else await db.conversation.updateMany({where:{id,lastReadB:{lt:through}},data:{lastReadB:through}});
    return {success:true};
  }
  @Post(':id/block') async block(@Param('id') id:string,@Body() body:unknown,@Req() req:AuthRequest){
    const input=z.object({blocked:z.boolean()}).parse(body);const chat=await participant(id,req.user.id);const peer=other(chat,req.user.id);
    if(input.blocked)await db.userBlock.upsert({where:{blockerId_blockedId:{blockerId:req.user.id,blockedId:peer.id}},update:{},create:{blockerId:req.user.id,blockedId:peer.id}});
    else await db.userBlock.deleteMany({where:{blockerId:req.user.id,blockedId:peer.id}});
    return {blocked:input.blocked};
  }
}
