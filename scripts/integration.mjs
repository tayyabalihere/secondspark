import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
config({ path: 'apps/api/.env' });
const db = new PrismaClient();
const users = [];
let projectId;
const suffix = Date.now();
async function request(path, method = 'GET', body, cookie) {
  const response = await fetch(`http://127.0.0.1:3000/api${path}`, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
}
try {
  assert.equal((await request('/auth/me')).status, 401);
  async function register(name) {
    const r = await request('/auth/register', 'POST', { name: `Test ${name}`, email: `${name}-${suffix}@test.local`, password: 'Integration123!', skills: ['React'] });
    assert.equal(r.status, 201, JSON.stringify(r.body)); users.push(r.body.id); return r;
  }
  const owner = await register('owner'); const applicant = await register('applicant'); const outsider = await register('outsider');
  assert.equal((await request('/auth/login', 'POST', { email: owner.body.email, password: 'wrong' })).status, 401);
  const p = await request('/projects', 'POST', { title: `Integration fixture ${suffix}`, description: 'A temporary project for testing the complete collaboration workflow.', category: 'Web Development', technologies: ['React'], progress: 30, capacity: 2 }, owner.cookie);
  assert.equal(p.status, 201, JSON.stringify(p.body)); projectId = p.body.id;
  assert.equal((await request(`/projects/${projectId}/apply`, 'POST', { message: 'I want to join my own project.' }, owner.cookie)).status, 400);
  const application = await request(`/projects/${projectId}/apply`, 'POST', { message: 'I can build the React frontend for this project.' }, applicant.cookie);
  assert.equal(application.status, 201, JSON.stringify(application.body));
  assert.equal((await request(`/projects/${projectId}/apply`, 'POST', { message: 'A duplicate application should fail.' }, applicant.cookie)).status, 400);
  assert.equal((await request(`/requests/${application.body.id}`, 'PATCH', { status: 'ACCEPTED' }, outsider.cookie)).status, 403);
  assert.equal((await request(`/requests/${application.body.id}`, 'PATCH', { status: 'ACCEPTED' }, owner.cookie)).status, 200);
  assert.equal((await request(`/projects/${projectId}/apply`, 'POST', { message: 'This team should now be at full capacity.' }, outsider.cookie)).status, 400);
  assert.equal((await request(`/projects/${projectId}/tasks`, 'POST', { title: 'Unauthorized task creation' }, applicant.cookie)).status, 403);
  const task = await request(`/projects/${projectId}/tasks`, 'POST', { title: 'Finish the frontend', assigneeId: applicant.body.id }, owner.cookie);
  assert.equal(task.status, 201, JSON.stringify(task.body));
  const outsiderDetail = await request(`/projects/${projectId}`, 'GET', undefined, outsider.cookie);
  assert.equal(outsiderDetail.body.tasks.length, 0);
  assert.equal((await request(`/tasks/${task.body.id}`, 'PATCH', { status: 'DONE' }, outsider.cookie)).status, 403);
  assert.equal((await request(`/projects/${projectId}`, 'PATCH', { status: 'COMPLETED' }, owner.cookie)).status, 400);
  assert.equal((await request(`/tasks/${task.body.id}`, 'PATCH', { status: 'DONE' }, applicant.cookie)).status, 200);
  const completed = await request(`/projects/${projectId}`, 'PATCH', { status: 'COMPLETED' }, owner.cookie);
  assert.equal(completed.status, 200); assert.equal(completed.body.progress, 100); assert.equal(completed.body.recruiting, false);
  assert.equal((await request('/workspace', 'GET', undefined, applicant.cookie)).body.includes(projectId), true);
  assert.ok((await request('/notifications', 'GET', undefined, applicant.cookie)).body.length > 0);
  assert.equal((await request('/auth/logout', 'POST', undefined, applicant.cookie)).status, 201);
  assert.equal((await request('/auth/me', 'GET', undefined, applicant.cookie)).status, 401);
  console.log('PASS: authentication, permissions, duplicates, capacity, approval, task privacy, task updates, completion, notifications and logout.');
} finally {
  // Clean only IDs created by this test execution; preserve all demo/user data.
  if (projectId) await db.project.delete({ where: { id: projectId } });
  if (users.length) await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
}
