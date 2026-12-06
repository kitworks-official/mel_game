import test from 'node:test';
import assert from 'node:assert/strict';
import {menuTheme,menuEventAt} from '../src/game/MenuPresentation';
import {RabbitLocomotion} from '../src/game/forest/RabbitLocomotion';
import {GREENHOUSE_SLOTS,DECORATIVE_SPROUTS,SWEET_ROOT_SLOT} from '../src/game/forest/GreenhouseLayout';

test('menu follows existing saved phases; no second floor invented',()=>{
  assert.equal(menuTheme('forest'),'hammam');
  for(const phase of ['train','awakening','apartment','elevator','chapter1'] as const)assert.equal(menuTheme(phase),'space');
});
test('menu events have a quiet start, finite crossing and long absence, without state',()=>{
  for(const theme of ['space','hammam'] as const){
    assert.equal(menuEventAt(0,theme).visible,false);assert.equal(menuEventAt(4.99,theme).visible,false);
    assert.equal(menuEventAt(5,theme).visible,true);assert.equal(menuEventAt(6,theme).visible,true);
    assert.equal(menuEventAt(20,theme).visible,false);assert.equal(menuEventAt(40,theme).visible,false);
    assert.equal(menuEventAt(theme==='space'?47:62,theme).visible,true);
  }
});
test('planting slots use integer rows: no floating eleventh plant, no leaf buffer overflow; quest root replaces one slot',()=>{
  assert.equal(GREENHOUSE_SLOTS.length,60);assert.equal(DECORATIVE_SPROUTS.length,59);
  assert.equal(new Set(GREENHOUSE_SLOTS.map(s=>`${s.x}:${s.z}`)).size,60);
  for(const bay of [-92,-83,-74])for(const side of [-1,1]){
    const rows=GREENHOUSE_SLOTS.filter(s=>s.bay===bay&&s.side===side);assert.equal(rows.length,10);
    assert.deepEqual(rows.map(s=>s.row),[0,1,2,3,4,5,6,7,8,9]);assert.ok(rows.every(s=>s.z>=-25&&s.z<=-12.4));
  }
  assert.equal(DECORATIVE_SPROUTS.includes(SWEET_ROOT_SLOT),false);
  assert.equal(SWEET_ROOT_SLOT.x,-94.1);
});
test('cache-guide and follower share distance-paced hops, settle at idle and freeze during pause',()=>{
  const guide=new RabbitLocomotion(),follower=new RabbitLocomotion();
  for(let i=0;i<60;i++){guide.update(2.2/60,1/60);follower.update(3.7/60,1/60);}
  assert.ok(Math.abs(guide.phase-7)<1e-8);assert.ok(Math.abs(follower.phase-7*3.7/2.2)<1e-8);
  assert.ok(guide.lift>0);assert.ok(follower.lift>0);
  const frozen=follower.lift;follower.update(0,0);assert.equal(follower.lift,frozen);
  for(let i=0;i<60;i++)follower.update(0,1/60);
  assert.equal(follower.lift,0);
  const blockedPhase=follower.phase;for(let i=0;i<30;i++)follower.update(0,1/60);assert.equal(follower.phase,blockedPhase);
});
