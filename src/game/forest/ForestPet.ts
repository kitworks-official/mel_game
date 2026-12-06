import type {ForestSave,Mushroom} from './ForestState';
export const PET_CONFIG={decayPerSecond:1/18,food:30,ordinary:35,golden:65,helpCooldown:22,helpDamage:.25,helpStun:.28} as const;
export function canHearRabbitClue(s:ForestSave){return s.metDod&&s.friendly&&!s.rabbitClue;}
export function tameRabbit(s:ForestSave){if(s.rabbitTamed||!s.rabbitClue||!s.sweetRoot)return false;s.sweetRoot=false;s.rabbitTamed=true;s.rabbitSatiety=100;return true;}
export function feedPet(s:ForestSave,shareFood:()=>boolean){
 if(!s.rabbitTamed||s.rabbitSatiety>=99)return false;
 let value=0;if(shareFood())value=PET_CONFIG.food;else for(const k of ['ordinary','golden'] as Mushroom[])if(s.mushrooms[k]>0){s.mushrooms[k]--;value=PET_CONFIG[k as 'ordinary'|'golden'];break;}
 if(!value)return false;s.rabbitSatiety=Math.min(100,s.rabbitSatiety+value);return true;
}
export function tickPet(s:ForestSave,dt:number){if(s.rabbitTamed&&dt>0)s.rabbitSatiety=Math.max(0,s.rabbitSatiety-dt*PET_CONFIG.decayPerSecond);}
