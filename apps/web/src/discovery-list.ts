import type { Project } from './lib';
export function openPlaces(project:Project) {
  return project.recruiting&&['ACTIVE','PUBLISHED'].includes(project.status)?Math.max(0,project.capacity-(project._count?.members||1)):0;
}
export function discoveryOrder(a:Project,b:Project,sort:string) {
  if(sort==='active')return Date.parse(b.updatedAt)-Date.parse(a.updatedAt)||a.id.localeCompare(b.id);
  if(sort==='places')return openPlaces(b)-openPlaces(a)||Date.parse(b.createdAt)-Date.parse(a.createdAt)||a.id.localeCompare(b.id);
  return Date.parse(b.createdAt)-Date.parse(a.createdAt)||a.id.localeCompare(b.id);
}
