import test from 'node:test';
import assert from 'node:assert/strict';
import {freshStore,restoreStore,flag,take,refuel,useSawCan,spendSaw,switchGenerator,tankCapacity,completedMissions,storeQuests,advanceStoreTracking} from '../src/game/store/StoreState';
import {freshCampaign,parseCampaign,CampaignState,SAVE_KEY} from '../src/game/campaign/CampaignState';

test('store saves migrate old campaigns and roundtrip all floor systems without resets',()=>{
 const c=freshCampaign();delete c.store;assert.deepEqual(parseCampaign(JSON.stringify(c))!.store,freshStore());
 c.phase='store';c.store=freshStore();const s=c.store;flag(s,'saw');flag(s,'plan');s.fuel=27.5;s.sawCans=2;s.generatorFuel=83;s.lightTime=8;s.tool='saw';s.cart=[1,.2,.7];s.cut={'cold-boards':4.1};s.creatures={'ceiling-0':'fallen'};s.courierActive=true;s.courierTime=7.3;s.courierReturning=true;s.tags=[0,2];s.safeDigits=[1];s.safeCode='417';s.enemies=[{id:'store-test',hp:40,x:2,z:-50,timer:8,attack:1,aim:[2,1,-50]}];
 const restored=parseCampaign(JSON.stringify(c))!;assert.equal(restored.phase,'store');assert.deepEqual({...restored.store,enemies:[]},{...s,enemies:[]});assert.equal(restored.store!.enemies[0].timer,0);assert.equal(restored.store!.enemies[0].hp,40);
 const values=new Map([[SAVE_KEY,JSON.stringify(c)]]);const state=new CampaignState({getItem:k=>values.get(k)??null,setItem:(k,v)=>{values.set(k,v);},removeItem:k=>{values.delete(k);}});state.persist();assert.equal(new CampaignState({getItem:k=>values.get(k)??null,setItem(){},removeItem(){}}).state.store!.fuel,27.5);
});

test('saw drains only performed work, carries full-tank pickups and never shares generator diesel',()=>{
 const s=freshStore();s.fuel=100;s.generatorFuel=81;
 for(const id of ['fuel-hall','fuel-checkout','fuel-meat'])assert.equal(refuel(s,id),true);
 assert.equal(completedMissions(s)[4],true);assert.equal(s.sawCans,3);assert.equal(useSawCan(s),false);assert.equal(spendSaw(s,5),5);assert.equal(s.fuel,85);assert.equal(s.generatorFuel,81);assert.equal(useSawCan(s),true);assert.equal(s.fuel,100);assert.equal(s.sawCans,2);assert.equal(refuel(s,'fuel-meat'),false);
 assert.equal(spendSaw(s,100),100/3);assert.equal(s.fuel,0);assert.equal(spendSaw(s,10),0);assert.equal(spendSaw(s,-1),0);
 flag(s,'tank-upgrade');assert.equal(tankCapacity(s),130);s.fuel=120;useSawCan(s);assert.equal(s.fuel,130);
});

test('emergency canisters are idempotent except genuine empty-tank/no-reserve recovery',()=>{
 const s=freshStore();assert.equal(refuel(s,'emergency',true),true);assert.equal(refuel(s,'emergency',true),false);s.fuel=0;s.sawCans=1;assert.equal(refuel(s,'emergency',true),false);useSawCan(s);spendSaw(s,100);assert.equal(refuel(s,'emergency',true),true);assert.equal(s.fuel,40);
});

test('generator requires both components and II I III, rejects wrong order and cannot duplicate start',()=>{
 const s=freshStore();assert.equal(switchGenerator(s,1),false);flag(s,'gen-fuse');assert.equal(switchGenerator(s,1),false);flag(s,'gen-can');assert.equal(switchGenerator(s,0),false);assert.equal(s.switches,0);assert.equal(switchGenerator(s,1),true);assert.equal(switchGenerator(s,2),false);for(const i of [1,0,2])assert.equal(switchGenerator(s,i),true);assert.equal(s.generatorFuel,120);s.generatorFuel=51;assert.equal(switchGenerator(s,1),false);assert.equal(s.generatorFuel,51);
});

for(const order of [[5,6],[6,5]])test(`missions 5/6 accept either order ${order.join(' → ')} and repair waits for both`,()=>{
 const s=freshStore();for(const f of ['plan','tech-key','tech-door','generator','saw','tutorial-cut'])flag(s,f);s.cart[0]=1;s.collapse=1;
 assert.ok(storeQuests(s).some(q=>q.id==='store-5'));assert.ok(storeQuests(s).some(q=>q.id==='store-6'));assert.ok(!storeQuests(s).some(q=>q.id==='store-7'));
 for(const [index,mission]of order.entries()){if(mission===5)for(const id of ['fuel-hall','fuel-checkout','fuel-meat'])take(s,id);else flag(s,'access-card');assert.equal(storeQuests(s).some(q=>q.id==='store-7'),index===1);}
 s.tracked='store-5';advanceStoreTracking(s);assert.equal(s.tracked,'store-7');s.tracked=null;advanceStoreTracking(s);assert.equal(s.tracked,null);
});

test('restore clamps invalid data, unique pickups, creature states and maximum three living Fogs',()=>{
 const s=restoreStore({version:1,flags:['saw','saw',4],fuel:9999,sawCans:3.4,cart:[-.5,4,.3],enemies:Array.from({length:8},(_,i)=>({id:`store-${i}`,hp:80,x:i,z:-40})),creatures:{a:'alien',b:'fallen'},tags:[0,0,5,-1,2],cut:{a:Infinity,b:50},safeCode:'<417>'});
 assert.deepEqual(s.flags,['saw']);assert.equal(s.fuel,100);assert.equal(s.sawCans,3);assert.deepEqual(s.cart,[0,1,.3]);assert.equal(s.enemies.filter(e=>e.hp>0).length,3);assert.deepEqual(s.creatures,{b:'fallen'});assert.deepEqual(s.tags,[0,2]);assert.deepEqual(s.cut,{b:12});assert.equal(s.safeCode,'417');assert.deepEqual(restoreStore({version:2}),freshStore());
});

test('catwalk enemy elevation survives store reload without changing forest ground enemies',()=>{
 const s=freshStore();s.enemies=[{id:'store-upper-0',x:-15,y:4,z:-77,hp:5,timer:4,attack:1,aim:[-15,5.4,-70]}];const restored=restoreStore(JSON.parse(JSON.stringify(s)));assert.equal(restored.enemies[0].y,4);assert.equal(restored.enemies[0].hp,5);assert.equal(restored.enemies[0].timer,0);
});

test('quest explanations preserve eleven main missions, three sides and hidden-search goals',async()=>{
 const {storeTransition,STORE_RESULTS}=await import('../src/game/store/StoreState');const s=freshStore();
 assert.equal(STORE_RESULTS.length,11);assert.equal(storeQuests(s).filter(q=>!/^store-\d+$/.test(q.id)).length,3);
 const before=completedMissions(s);flag(s,'plan');flag(s,'tech-key');const transition=storeTransition(before,s)!;
 assert.match(transition.text,/Далее: 2\./);assert.match(transition.text,/техническ/);
 assert.deepEqual(storeQuests(s).find(q=>q.id==='store-2')!.goal,{x:-36,z:-22,name:'Вход в техкомнату'});
 assert.equal(storeTransition(completedMissions(s),s),null);
 for(const id of ['tech-door','generator','saw','tutorial-cut','access-card','repaired','courier-battery'])flag(s,id);
 s.cart[0]=1;s.collapse=1;s.pallet=1;for(const id of ['fuel-hall','fuel-checkout','fuel-meat'])take(s,id);
 assert.equal(storeQuests(s).length,13);assert.equal(storeQuests(s).find(q=>q.id==='store-5')!.goal,null);assert.equal(storeQuests(s).find(q=>q.id==='store-6')!.goal,null);
 assert.match(storeQuests(s).find(q=>q.id==='store-10')!.objective,/подставки Курьера/);
 s.cartLoaded=true;s.cart[2]=1;assert.match(storeQuests(s).find(q=>q.id==='store-10')!.objective,/слева/);
 s.gateBattery=true;assert.equal(storeQuests(s).length,14);
});
