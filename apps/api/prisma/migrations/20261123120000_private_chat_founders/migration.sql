CREATE TABLE "Conversation" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "userAId" TEXT NOT NULL, "userBId" TEXT NOT NULL,
 "contextKey" TEXT NOT NULL DEFAULT 'profile', "projectId" TEXT,
 "projectTitle" TEXT NOT NULL DEFAULT '',
 "lastReadA" INTEGER NOT NULL DEFAULT 0, "lastReadB" INTEGER NOT NULL DEFAULT 0,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Conversation_userAId_fkey" FOREIGN KEY ("userAId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "Conversation_userBId_fkey" FOREIGN KEY ("userBId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "Conversation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 CONSTRAINT "Conversation_ordered_pair" CHECK ("userAId" < "userBId")
);
CREATE UNIQUE INDEX "Conversation_userAId_userBId_contextKey_key" ON "Conversation"("userAId", "userBId", "contextKey");
CREATE TABLE "DirectMessage" (
 "seq" SERIAL NOT NULL PRIMARY KEY, "conversationId" TEXT NOT NULL, "senderId" TEXT NOT NULL,
 "clientId" TEXT NOT NULL, "text" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "DirectMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "DirectMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "DirectMessage_conversationId_senderId_clientId_key" ON "DirectMessage"("conversationId", "senderId", "clientId");
CREATE INDEX "DirectMessage_conversationId_seq_idx" ON "DirectMessage"("conversationId", "seq");
CREATE INDEX "DirectMessage_senderId_createdAt_idx" ON "DirectMessage"("senderId", "createdAt");
CREATE TABLE "UserBlock" (
 "blockerId" TEXT NOT NULL, "blockedId" TEXT NOT NULL,
 PRIMARY KEY ("blockerId", "blockedId"),
 CONSTRAINT "UserBlock_blockerId_fkey" FOREIGN KEY ("blockerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "UserBlock_blockedId_fkey" FOREIGN KEY ("blockedId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
UPDATE "User" SET "role" = 'FOUNDER'
WHERE "role" = 'STUDENT' AND EXISTS (SELECT 1 FROM "Project" WHERE "Project"."ownerId" = "User"."id");
