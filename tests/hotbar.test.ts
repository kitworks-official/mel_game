import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectHotbar,cycleHotbar,type HotbarSource} from '../src/game/Hotbar';
import {freshForest} from '../src/game/forest/ForestState';
import {freshStore} from '../src/game/store/StoreState';
import {freshLab} from '../src/game/lab/LabState';
const source=():HotbarSource=>({phase:'forest',inventory:{vkusnost:67,meat:2},equipment:{owned:true,charge:73,spares:3},flashlight:true,forest:freshForest()});
test('hotbar is a read-only projection of existing inventory and chapter ownership',()=>{
 const s=source(),before=JSON.stringify(s);let bar=projectHotbar(s);
 assert.equal(bar.slots.some(slot=>slot.id==='crowbar'),false);
 s.forest!.crowbar=true;s.forest!.equipped=true;
 const owned=JSON.stringify(s);bar=projectHotbar(s);
 assert.equal(bar.selected,'crowbar');assert.equal(bar.slots.find(slot=>slot.id==='vkusnost')?.count,67);
 assert.equal(bar.slots.find(slot=>slot.id==='battery')?.count,3);
 assert.equal(JSON.stringify(s),owned);assert.notEqual(before,owned);
 assert.equal(new Set(bar.slots.map(slot=>slot.id)).size,bar.slots.length);
});
test('lab tools are guarded by real plasma flag and actual cartridge values',()=>{
 const s=source();s.phase='lab';s.lab=freshLab();let bar=projectHotbar(s);
 assert.deepEqual(bar.slots.filter(slot=>slot.kind==='weapon').map(slot=>slot.id),['crowbar','saw']);
 s.lab.flags.push('plasma');s.lab.cartridges=[7,40];s.lab.tool='plasma';s.lab.heat=.4;
 bar=projectHotbar(s);const slot=bar.slots.find(slot=>slot.id==='plasma')!;
 assert.equal(bar.selected,'plasma');assert.equal(slot.badge,'7/40');assert.equal(slot.meter,.4);assert.equal(slot.code,'Digit0');
});
test('store fuel uses existing upgraded tank capacity rather than a second constant',()=>{
 const s=source();s.phase='store';s.store=freshStore();s.store.flags.push('saw','tank-upgrade');s.store.fuel=65;s.store.sawCans=2;
 const bar=projectHotbar(s);assert.equal(bar.slots.find(slot=>slot.id==='saw')?.meter,.5);
});
test('supply quantities reflect use and collection immediately without separate stacks',()=>{
 const s=source();s.forest!.mushrooms.golden=9;s.forest!.chequshki=2;s.forest!.infusions=1;
 const bar=projectHotbar(s,'golden');assert.equal(bar.selected,'golden');assert.equal(bar.slots.find(slot=>slot.id==='golden')?.count,9);
 s.forest!.mushrooms.golden--;s.inventory.vkusnost--;
 assert.equal(projectHotbar(s).slots.find(slot=>slot.id==='golden')?.count,8);
 assert.equal(projectHotbar(s).slots.find(slot=>slot.id==='vkusnost')?.count,66);
 s.forest!.mushrooms.golden=0;assert.equal(projectHotbar(s,'golden').slots.some(slot=>slot.id==='golden'),false);
});
test('wheel selects but never consumes; wraps in both directions and skips empty stacks',()=>{
 const s=source();s.forest!.crowbar=true;s.forest!.equipped=true;s.inventory.meat=0;
 const before=JSON.stringify(s),bar=projectHotbar(s);
 const next=cycleHotbar(bar,-120);assert.equal(next,'vkusnost');
 assert.equal(cycleHotbar({...bar,selected:next},120),'crowbar');
 assert.notEqual(cycleHotbar({...bar,selected:'vkusnost'},-120),'meat');
 assert.equal(JSON.stringify(s),before);
 for(const delta of [0,NaN,Infinity])assert.equal(cycleHotbar(bar,delta),bar.selected);
});
test('selection falls back if item disappears; chapter-local supplies do not leak into lab',()=>{
 const s=source();s.forest!.mushrooms.universal=2;s.phase='lab';s.lab=freshLab();
 assert.equal(projectHotbar(s,'universal').selected,'crowbar');
 assert.equal(projectHotbar(s).slots.some(slot=>slot.id==='universal'),false);
});
