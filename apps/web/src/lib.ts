export type User = { id: string; name: string; email: string; skills: string[]; university: string; portfolioUrl: string; role: string; bio: string; suspended: boolean };
export type Project = RevivalFields & { id: string; title: string; description: string; category: string; technologies: string[]; requiredSkills: string[]; completedWork: string[]; remainingWork: string[]; difficulty: string; visibility: string; agreementText: string; agreementVersion: number; progress: number; capacity: number; status: string; recruiting: boolean; moderated: boolean; ownerId: string; owner: { id: string; name: string }; updatedAt: string; _count?: { members: number } };
export type Member = { userId: string; role: string; joinedAt: string; user: { id: string; name: string } };
export type Application = { id: string; message: string; status: string; user: User; agreementVersion: number; agreementAcceptedAt: string | null };
export type Task = { id: string; title: string; description: string; status: string; dueAt: string | null; milestoneId: string | null; assigneeId: string | null; assignee: { name: string } | null };
export type Milestone = { id: string; title: string; description: string; dueAt: string | null; status: string; tasks: { id: string; status: string }[] };
export type Activity = { id: string; action: string; createdAt: string; user: { name: string }; project?: { title: string } };
export type Detail = Project & { members: Member[]; requests: Application[]; tasks: Task[]; milestones: Milestone[]; isMember: boolean; activities: Activity[]; comments: { id: string; text: string; createdAt: string; user: { name: string } }[]; attachments: { id: string; filename: string; size: number }[] };
export type Notification = { id: string; message: string; createdAt: string; readAt: string | null };
export type Report = { id: string; reason: string; status: string; resolution: string; project: { title: string }; user?: { name: string } };
export type Match = { projectId: string; score: number; matched: string[] };
export type Run = (fn: () => Promise<void>) => Promise<boolean>;
export type RevivalFields = { abandonmentReason:string; blockers:string[]; revivalGoal:string; repositoryUrl:string; demoUrl:string; videoUrl:string; images:{id:string;caption:string;filename?:string}[]; createdAt:string; storyBefore:string;storySolution:string;storyOutcome:string;storyLessons:string;storyPublished:boolean };
export type Story = {id:string;title:string;category:string;technologies:string[];storyBefore:string;storySolution:string;storyOutcome:string;storyLessons:string;storyPublishedAt:string;owner:{id:string;name:string};members:Member[]};
export type Insights = { totalProjects:number;completedProjects:number;recruitingProjects:number;openPlaces:number;categories:InsightGroup[];technologies:InsightGroup[] };
type InsightGroup = {name:string;projects:number;opportunities:number;openPlaces:number};
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await response.json().catch(() => ({ message: 'Cannot reach the API. Check the running terminal.' }));
  if (!response.ok) throw new Error(data.message || 'Request failed.'); return data;
}
export const split = (value: FormDataEntryValue | null, separator = ',') => String(value || '').split(separator).map(s => s.trim()).filter(Boolean);
export const initials = (name: string) => name.split(' ').map(s => s[0]).slice(0,2).join('');
export const accountLabel = (role:string) => role==='ADMIN'?'Administrator':role==='FOUNDER'?'Startup Founder':'Student';
export const displayDate = (value: string | null) => value ? new Date(value).toLocaleDateString() : 'No deadline';
export const dateValue = (value: string | null) => value ? value.slice(0,10) : '';
export const dateInput = (value: FormDataEntryValue | null) => value ? new Date(`${value}T23:59:00`).toISOString() : null;
export const statuses: Record<string, string[]> = { DRAFT: ['PUBLISHED','ACTIVE','CANCELLED'], PUBLISHED: ['ACTIVE','ON_HOLD','CANCELLED'], ACTIVE: ['ON_HOLD','COMPLETED','CANCELLED'], ON_HOLD: ['ACTIVE','CANCELLED'], COMPLETED: ['ARCHIVED'], CANCELLED: ['ON_HOLD','ARCHIVED'], ARCHIVED: ['ON_HOLD'] };
