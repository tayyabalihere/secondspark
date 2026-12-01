import assert from 'node:assert/strict';
import test from 'node:test';
import { discoveryOrder, openPlaces } from '../apps/web/src/discovery-list';
import type { Project } from '../apps/web/src/lib';
const project=(id:string,createdAt:string,updatedAt:string,capacity:number,members:number,status='ACTIVE',recruiting=true)=>({id,createdAt,updatedAt,capacity,_count:{members},status,recruiting}) as Project;
const rows=[project('older','2026-01-01','2026-11-23',5,2),project('newer','2026-11-22','2026-11-22',4,1),project('closed','2026-11-23','2026-11-23',20,1,'COMPLETED',false),project('full','2026-11-20','2026-11-20',3,3)];
test('recently added and recently updated use different timestamps',()=>{
 assert.deepEqual([...rows].sort((a,b)=>discoveryOrder(a,b,'newest')).map(p=>p.id),['closed','newer','full','older']);
 assert.deepEqual([...rows].sort((a,b)=>discoveryOrder(a,b,'active')).map(p=>p.id),['closed','older','newer','full']);
});
test('opportunities exclude completed, closed, full and over-capacity teams',()=>{
 assert.equal(openPlaces(rows[0]),3);assert.equal(openPlaces(rows[2]),0);assert.equal(openPlaces(rows[3]),0);
 assert.equal(openPlaces({...rows[0],recruiting:false}),0);assert.equal(openPlaces({...rows[0],status:'ON_HOLD'}),0);assert.equal(openPlaces({...rows[0],_count:{members:8}}),0);
 assert.deepEqual(rows.filter(p=>openPlaces(p)>0).map(p=>p.id),['older','newer']);
});
test('open-place sorting uses real available seats and a stable date tie break',()=>{
 assert.deepEqual([...rows].sort((a,b)=>discoveryOrder(a,b,'places')).map(p=>p.id),['newer','older','closed','full']);
});
