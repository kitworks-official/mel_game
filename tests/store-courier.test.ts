import test from 'node:test';
import assert from 'node:assert/strict';
import {CollisionWorld} from '../src/game/collision';
import {RabbitLocomotion} from '../src/game/forest/RabbitLocomotion';
import {advanceCourierDeparture,courierExitPose,courierExitOpacity,COURIER_EXIT_LENGTH} from '../src/game/store/CourierDeparture';
import {freshStore,restoreStore} from '../src/game/store/StoreState';

test('Courier farewell walks continuously to the far corner, fades only near the destination',()=>{
 const world=new CollisionWorld();let progress=0;const hop=new RabbitLocomotion();let sawHop=false;
 assert.deepEqual(courierExitPose(0),{x:8,y:0,z:-43});
 for(let i=0;i<1000&&progress<1;i++){
  const before=progress,a=courierExitPose(before);progress=advanceCourierDeparture(world,progress,.1);const b=courierExitPose(progress);
  assert.ok(Math.hypot(b.x-a.x,b.z-a.z)<=.261);hop.update((progress-before)*COURIER_EXIT_LENGTH,.1);sawHop ||=hop.lift>.025;
  if(progress<.9)assert.equal(courierExitOpacity(progress),1);
 }
 assert.ok(sawHop);assert.equal(progress,1);assert.deepEqual(courierExitPose(progress),{x:50,y:0,z:-94});assert.equal(courierExitOpacity(progress),0);
 assert.ok(courierExitOpacity(.99)>0&&courierExitOpacity(.99)<1);
});

test('Courier farewell respects collision, waits instead of teleporting, and resumes when clear',()=>{
 const world=new CollisionWorld(),block=world.addBox(7,1,-46,5,2,.3,'temporary cart');
 const progress=advanceCourierDeparture(world,0,10);assert.ok(progress<.05);assert.equal(advanceCourierDeparture(world,progress,10),progress);
 block.enabled=false;assert.equal(advanceCourierDeparture(world,progress,100),1);
 assert.equal(advanceCourierDeparture(world,.3,0),.3);assert.equal(advanceCourierDeparture(world,.3,-1),.3);assert.equal(advanceCourierDeparture(world,.3,NaN),.3);
});

test('Courier departure saves its progress, clamps corrupt data and does not resurrect legacy completed Couriers',()=>{
 const s=freshStore();s.flags.push('courier-battery');s.courierExit=.42;assert.equal(restoreStore(JSON.parse(JSON.stringify(s))).courierExit,.42);
 const legacy={...s} as Partial<typeof s>;delete legacy.courierExit;assert.equal(restoreStore(legacy).courierExit,1);
 legacy.flags=[];assert.equal(restoreStore(legacy).courierExit,0);
 assert.equal(restoreStore({...s,courierExit:4}).courierExit,1);assert.equal(restoreStore({...s,courierExit:-4}).courierExit,0);
});
