import test from 'node:test';
import assert from 'node:assert/strict';
import {FLOOR_CHOICES,createFloorCheckpoint,isFloorId} from '../src/game/campaign/FloorSelection';
import {CampaignState,parseCampaign,SAVE_KEY} from '../src/game/campaign/CampaignState';
import {completedMissions} from '../src/game/store/StoreState';
const audio={musicVolume:.23,effectsVolume:.54,engineVolume:.12,muted:true};

test('floor picker exposes all four playable chapters and rejects arbitrary phases',()=>{
 assert.deepEqual(FLOOR_CHOICES.map(f=>f.id),['prologue','forest','store','lab']);for(const x of ['train','chapter1','elevator',null,'bad'])assert.equal(isFloorId(x),false);
 assert.throws(()=>createFloorCheckpoint('bad' as never,audio));
});
for(const id of ['prologue','forest','store'] as const)test(`selected ${id} is an independent reloadable start checkpoint with audio preferences`,()=>{
 const s=createFloorCheckpoint(id,audio),parsed=parseCampaign(JSON.stringify(s))!;assert.ok(parsed);assert.deepEqual(parsed.player!.audio,audio);assert.equal(parsed.player!.health,100);assert.equal(parsed.player!.stamina,100);
 assert.equal(parsed.phase,id==='prologue'?'train':id);assert.equal(parsed.store!.flags.length,0);assert.ok(completedMissions(parsed.store!).every(x=>!x));assert.equal(parsed.forest!.rabbitTamed,false);
 if(id==='prologue'){assert.equal(parsed.forest!.intro,false);assert.equal(parsed.player!.equipment.owned,false);assert.deepEqual(parsed.player!.inventory,{meat:0,vkusnost:0});}
 if(id==='forest'){assert.equal(parsed.forest!.mapUnlocked,false);assert.equal(parsed.forest!.metDod,false);assert.equal(parsed.forest!.crowbar,false);assert.equal(parsed.forest!.arrival,0);assert.equal(parsed.forest!.completed,false);assert.equal(parsed.player!.equipment.owned,true);}
 if(id==='store'){assert.equal(parsed.forest!.completed,true);assert.equal(parsed.forest!.crowbar,true);assert.equal(parsed.forest!.equipped,true);assert.equal(parsed.store!.courierExit,0);assert.equal(parsed.store!.fuel,0);assert.deepEqual(parsed.player!.position,{x:0,y:0,z:6});}
 s.player!.audio.musicVolume=1;s.store!.flags.push('test');assert.equal(audio.musicVolume,.23);assert.equal(createFloorCheckpoint(id,audio).store!.flags.length,0);
});

test('explicit selection wins over an old completed save and persists through the normal save path',()=>{
 const values=new Map<string,string>(),storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);}};
 const old=createFloorCheckpoint('store',audio);old.store!.completed=true;storage.setItem(SAVE_KEY,JSON.stringify(old));
 const selected=new CampaignState(storage,createFloorCheckpoint('forest',audio));assert.equal(selected.state.phase,'forest');assert.equal(selected.state.store!.completed,false);selected.persist();assert.equal(new CampaignState(storage).state.phase,'forest');
});
