import {navigationGoal} from './ForestQuestLog';
import type {ForestSave} from './ForestState';
export const MAP_CELL=12;
export const MAP_LANDMARKS=[{id:'arrival',name:'Прибытие',x:0,z:45},{id:'hammam',name:'Хаммам',x:0,z:0},{id:'shed',name:'Бытовка',x:-26,z:-10},{id:'lowland',name:'Низина',x:-40,z:-44},{id:'tower',name:'Вышка',x:36,z:-36},{id:'freight',name:'Лифт',x:0,z:-72},{id:'greenhouse',name:'Теплица',x:-83,z:-17},{id:'service',name:'Служба',x:-82,z:-69},{id:'ravine',name:'Овраг',x:75,z:-89},{id:'bridge',name:'Мост',x:87,z:-86},{id:'pumps',name:'Насосы',x:-29,z:-25},{id:'cable',name:'Кабель',x:23,z:-29},{id:'order',name:'Склад / заказ',x:-12,z:-40},{id:'breaker',name:'Рубильник',x:114,z:-53}] as const;
export interface ForestMapStatus{floor?:'store'|'lab';unlocked:boolean;x:number;z:number;yaw:number;cells:string[];landmarks:{id:string;name:string;x:number;z:number}[];goal:{x:number;z:number;name:string}|null;shortcuts:{x:number;z:number}[];activities:{x:number;z:number;name:string}[];pet:string|null}
export function revealMap(s:ForestSave,x:number,z:number){let changed=false;const known=new Set(s.discovered);for(let a=Math.floor((x-17)/MAP_CELL);a<=Math.floor((x+17)/MAP_CELL);a++)for(let b=Math.floor((z-17)/MAP_CELL);b<=Math.floor((z+17)/MAP_CELL);b++){if(Math.hypot((a+.5)*MAP_CELL-x,(b+.5)*MAP_CELL-z)>19)continue;const id=`${a}:${b}`;if(!known.has(id)){known.add(id);changed=true;}}if(changed)s.discovered=[...known];return changed;}
/** Talking to Dod gives the field plan once. Explored-cell history remains save-compatible. */
export function unlockForestMap(s:ForestSave){if(s.mapUnlocked)return false;s.mapUnlocked=true;return true;}
const FULL_CELLS=Array.from({length:22*19},(_,i)=>`${i%22-11}:${Math.floor(i/22)-12}`);
export function mapStatus(s:ForestSave,x:number,z:number,yaw:number):ForestMapStatus{
 const unlocked=s.mapUnlocked||s.metDod;
 return {x,z,yaw,unlocked,cells:unlocked?FULL_CELLS:[],landmarks:unlocked?[...MAP_LANDMARKS]:[],goal:unlocked?navigationGoal(s):null,
 shortcuts:unlocked?[...(s.secrets.includes('reward-rabbit')?[{x:-32.7,z:-20.3}]:[]),...(s.secrets.includes('reward-pump')?[{x:-30,z:-52.5}]:[]),...(s.bridgeProgress>=4?[{x:87,z:-86}]:[])]:[],
 activities:unlocked?[...(s.trackedQuest==='clearing'&&s.secrets.includes('clearing-started')?[{x:51,z:-29,name:'Испытание'}]:[]),...(s.friendly&&s.trackedQuest==='pet'&&s.sweetRoot?[{x:s.rabbitPosition[0],z:s.rabbitPosition[2],name:'Заяц'}]:[])]:[],
 pet:s.rabbitTamed?`Бурмалдаец · ${s.rabbitSatiety>0?Math.ceil(s.rabbitSatiety)+'% сыт':'голоден · следует без помощи'}`:null};
}
