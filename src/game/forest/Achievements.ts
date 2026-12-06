import type { SaveStorage } from '../campaign/CampaignState';
export const ACHIEVEMENTS = {
 cache: {id:'burmaldy.cache',title:'Заячий тайник',description:'Проследить за Зайцем и увидеть, что скрывает земля.',icon:'❧'},
 window: {id:'burmaldy.window',title:'Окно среди деревьев',description:'Заметить свет там, где не должно быть стен.',icon:'▦'},
 bam: {id:'burmaldy.bam',title:'Дальнее «Бэм»',description:'Найти источник далёкого напева на странной поляне.',icon:'♫'},
 eyes: {id:'burmaldy.eyes',title:'Два огонька',description:'Увидеть два тихих огонька в Туманной низине.',icon:'◉'},
} as const;
export type SecretAchievement=keyof typeof ACHIEVEMENTS;
export type AchievementNotice=typeof ACHIEVEMENTS[SecretAchievement] & {unlockedAt:number};
const KEY='murino.achievements.v1';
/** Account-local discovery history. Migrates legacy secret flags silently, never replays notifications. */
export class Achievements {
 readonly unlocked:Record<string,number>={};
 private queue:AchievementNotice[]=[];private elapsed=0;
 constructor(private storage?:SaveStorage,legacy:readonly string[]=[]){
  try {const v=JSON.parse(storage?.getItem(KEY)??'{}');for(const key of Object.keys(ACHIEVEMENTS) as SecretAchievement[]){const id=ACHIEVEMENTS[key].id;if(typeof v?.[id]==='number'&&Number.isFinite(v[id])&&v[id]>0)this.unlocked[id]=v[id];}}catch{/* invalid optional history never prevents the campaign loading */}
  for(const key of legacy)if(key in ACHIEVEMENTS){const id=ACHIEVEMENTS[key as SecretAchievement].id;this.unlocked[id]??=Date.now();}this.persist();
 }
 get notification(){return this.queue[0]??null;}
 unlock(key:SecretAchievement,now=Date.now()){
  const definition=ACHIEVEMENTS[key];if(this.unlocked[definition.id])return false;
  this.unlocked[definition.id]=now;this.queue.push({...definition,unlockedAt:now});this.persist();return true;
 }
 update(dt:number){if(!this.queue.length)return;this.elapsed+=Math.max(0,dt);if(this.elapsed>=5){this.queue.shift();this.elapsed=0;}}
 private persist(){try{this.storage?.setItem(KEY,JSON.stringify(this.unlocked));}catch{/* campaign save still reports unavailable browser storage */}}
}
