import type { ItemCounts } from './Inventory';
import type { ForestSave } from './forest/ForestState';
import { tankCapacity, type StoreSave } from './store/StoreState';
import type { LabSave } from './lab/LabState';
import { availableLabTools } from './lab/LabWeaponCycle';

export type HotbarId = 'crowbar'|'saw'|'plasma'|'vkusnost'|'meat'|'ordinary'|'golden'|'universal'|'chequshka'|'infusion'|'flashlight'|'battery';
export type HotbarSlot = {
  id: HotbarId; name: string; key: string; code: string; kind: 'weapon'|'supply'|'equipment';
  count?: number; secondaryKey?: string; badge?: string; detail?: string; meter?: number; meterLabel?: string;
};
export type HotbarSnapshot = { slots: HotbarSlot[]; selected: HotbarId|null; equipped: HotbarId|null };
export type HotbarSource = {
  phase: string; inventory: ItemCounts; equipment: {owned:boolean;charge:number;spares:number}; flashlight:boolean;
  forest?: ForestSave; store?: StoreSave; lab?: LabSave;
};
export const HOTBAR_CODES: Record<HotbarId,string> = {
  crowbar:'Digit3',saw:'Digit9',plasma:'Digit0',vkusnost:'Digit1',meat:'Digit2',ordinary:'Digit4',golden:'Digit5',universal:'Digit6',chequshka:'Digit7',infusion:'Digit8',flashlight:'KeyF',battery:'KeyB',
};
const weapons = new Set<HotbarId>(['crowbar','saw','plasma']);
export function isHotbarWeapon(id:HotbarId) { return weapons.has(id); }
/** A read-only view over existing chapter saves, Inventory and FlashlightBattery. No item storage. */
export function projectHotbar(s:HotbarSource, preferred:HotbarId|null=null):HotbarSnapshot {
  const slots:HotbarSlot[]=[];
  const add=(id:HotbarId,name:string,kind:HotbarSlot['kind'],extra:Partial<HotbarSlot>={})=>slots.push({id,name,kind,key:HOTBAR_CODES[id].replace('Digit','').replace('Key',''),code:HOTBAR_CODES[id],...extra});
  const lab=s.phase==='lab'?s.lab:undefined,store=s.phase==='store'?s.store:undefined;
  const inForest=s.phase==='forest'||s.phase==='store';
  let equipped:HotbarId|null=null;
  if(lab) {
    for(const tool of availableLabTools(lab)) {
      if(tool==='crowbar')add(tool,'Монтировка','weapon');
      if(tool==='saw')add(tool,'Бензопила','weapon');
      if(tool==='plasma')add(tool,'Фогоинатор-3000','weapon',{
        secondaryKey:'R',badge:`${Math.ceil(lab.cartridges[lab.current]??0)}/40`,meter:lab.heat,meterLabel:'Перегрев плазмы',
        detail:`Картридж ${lab.current+1}/${lab.cartridges.length}${lab.lock>0?' · ПЕРЕГРЕВ':''}`,
      });
    }
    equipped=lab.tool;
  } else if(store) {
    add('crowbar','Монтировка','weapon');
    if(store.flags.includes('saw'))add('saw','Бензопила','weapon',{secondaryKey:'R',badge:`${Math.floor(store.fuel)}`,meter:store.fuel/tankCapacity(store),meterLabel:'Топливо бензопилы',detail:`Канистры: ${store.sawCans}`});
    equipped=store.tool;
  } else if(s.phase==='forest'&&s.forest?.crowbar) {
    add('crowbar','Монтировка','weapon');equipped=s.forest.equipped?'crowbar':null;
  }
  add('vkusnost','Вкусность','supply',{count:s.inventory.vkusnost,detail:'Восстановление здоровья'});
  add('meat','Мясная консерва','supply',{count:s.inventory.meat,detail:'Восстановление стамины'});
  if(inForest&&s.forest) {
    for(const [id,name] of [['ordinary','Обычная Шляпность'],['golden','Золотая Шляпность'],['universal','Вселенусная Шляпность']] as const)
      if(s.forest.mushrooms[id]>0)add(id,name,'supply',{count:s.forest.mushrooms[id]});
    if(s.forest.chequshki>0)add('chequshka','Чекушка','supply',{count:s.forest.chequshki});
    if(s.forest.infusions>0)add('infusion','Настой','supply',{count:s.forest.infusions});
  }
  if(s.equipment.owned)add('flashlight','Фонарь','equipment',{badge:s.flashlight?'ВКЛ':'ВЫКЛ',detail:`Заряд ${Math.ceil(s.equipment.charge)}%`});
  if(s.equipment.spares>0)add('battery','Батарейка','equipment',{count:s.equipment.spares,detail:'Заменить батарейку'});
  const selected=slots.some(slot=>slot.id===preferred)?preferred:equipped??slots.find(slot=>slot.kind!=='weapon'&&(slot.count??1)>0)?.id??slots[0]?.id??null;
  return {slots,selected,equipped};
}
/** Wheel up advances; empty stacks are skipped, and selection never uses a supply. */
export function cycleHotbar(snapshot:HotbarSnapshot,delta:number):HotbarId|null {
  const slots=snapshot.slots.filter(slot=>(slot.count??1)>0);
  if(!slots.length||!Number.isFinite(delta)||delta===0)return snapshot.selected;
  const index=slots.findIndex(slot=>slot.id===snapshot.selected);
  const next=index<0?(delta<0?0:slots.length-1):(index+(delta<0?1:-1)+slots.length)%slots.length;
  return slots[next].id;
}
