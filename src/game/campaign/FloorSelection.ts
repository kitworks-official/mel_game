import {freshCampaign,type CampaignSave,type PlayerSave} from './CampaignState';

export const FLOOR_CHOICES=[
 {id:'prologue',title:'Пролог',number:'00',description:'Поезд, пробуждение и начало путешествия.'},
 {id:'forest',title:'Лес Бурмалды',number:'01',description:'Прибытие в лес. Задания и находки — с начала этажа.'},
 {id:'store',title:'Светофор',number:'02',description:'Прибытие в магазин с Друном, фонарём и монтировкой.'},
 {id:'lab',title:'Научный комплекс',number:'03',description:'Заключительный этаж Мурино. Лаборатории, ангар и путь в новый сезон.'},
] as const;
export type FloorId=typeof FLOOR_CHOICES[number]['id'];
export function isFloorId(id:unknown):id is FloorId{return FLOOR_CHOICES.some(f=>f.id===id);}
/** Fresh chapter checkpoints, not completed quest flags masquerading as a teleport.
 * Prior chapters supply required equipment; the selected floor remains untouched. */
export function createFloorCheckpoint(id:FloorId,audio:PlayerSave['audio']):CampaignSave{
 if(!isFloorId(id))throw new Error('Неизвестный этаж');
 const state=freshCampaign(),later=id!=='prologue';
 state.phase=id==='prologue'?'train':id;state.destination=later?'forest':null;
 if(later){
  Object.assign(state.flags,{trainCompleted:true,awakened:true,equipmentCollected:true,destinationSelected:true,flashlight:true,battery:true,meat:true,vkusnost:true});
  Object.assign(state.forest!,{intro:true,companion:'arrival',companionPosition:[.9,0,44]});
 }
 if(id==='store'||id==='lab')Object.assign(state.forest!,{arrival:7,completed:true,departure:6,companion:'departed',crowbar:true,equipped:true,firstFog:true,companionPosition:[1.5,0,5]});
 if(id==='lab'){Object.assign(state.store!,{completed:true,departure:6,fuel:100});state.store!.flags.push('saw');}
 state.player={position:id==='forest'?{x:0,y:0,z:44}:(id==='store'||id==='lab')?{x:0,y:0,z:6}:{x:0,y:0,z:0},yaw:0,pitch:0,
  health:100,stamina:100,exhausted:false,regenDelay:0,inventory:{meat:later?1:0,vkusnost:later?1:0},equipment:{owned:later,charge:100,spares:later?2:0,enabled:later},
  items:[],doors:[],bus:{position:{x:0,y:0,z:31},yaw:Math.PI,speed:0,occupied:false,engine:'off'},audio:{...audio}};
 return state;
}
