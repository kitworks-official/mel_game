/** Small deterministic policy: preferences, not new enemy species. Shared species, different spacing and attack preferences. */
export type FogProfile='ranged'|'thrower'|'pursuer'|'mixed';
export type FogAttack='charged'|'burst'|'scan'|'throw';
export const FOG_PROFILES:Record<FogProfile,{range:number;speed:number;throws:number}>={
 ranged:{range:12,speed:1.25,throws:.16},thrower:{range:9,speed:1.15,throws:.72},pursuer:{range:3,speed:1.65,throws:.3},mixed:{range:7,speed:1.3,throws:.45},
};
export function profileFor(id:string):FogProfile{return id==='first'||id.includes('mixed')?'mixed':id.includes('lowland')||id.endsWith('-1')?'thrower':id.includes('tower')||id.endsWith('-0')?'ranged':id.includes('clearing')?'pursuer':'mixed';}
export function chooseFogAttack(id:string,turn:number,hasProp:boolean,covered:boolean,tutorial=false):FogAttack{
 if(tutorial)return turn%2===0?'charged':'throw';
 let hash=turn*1103515245;for(const c of id)hash=Math.imul(hash^c.charCodeAt(0),16777619);const n=(hash>>>0)/4294967296;
 if(hasProp&&(covered||n<FOG_PROFILES[profileFor(id)].throws))return 'throw';
 return (['charged','burst','scan'] as const)[(turn+Math.floor(n*7))%3];
}
export const ATTACK_TIMING={charged:{warning:1.65,active:.18},burst:{warning:1.25,active:1.3},scan:{warning:1.6,active:1.7},throw:{warning:1.65,active:1.2}};
/** One damaging sequence at a time, including projectile flight. Other Fogs reposition. */
export class FogAttackDirector{
 owner:string|null=null;gap=1.1;
 update(dt:number){this.gap=Math.max(0,this.gap-dt);}
 claim(id:string){if(this.owner||this.gap>0)return false;this.owner=id;return true;}
 release(id:string){if(this.owner===id){this.owner=null;this.gap=.85;}}
 reset(){this.owner=null;this.gap=1.1;}
}
