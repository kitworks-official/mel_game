import {SECOND_CHANCE_CONFIG} from '../PlayerStats';
import {inRabbitHome} from './RabbitHabitat';
import {fogHealth} from './FogConfig';
/** Serializable gameplay, deliberately independent of Three and browser timers. */
export const FOREST_CONFIG = { restHP: 45, restStamina: 70, ordinaryRate: 2, ordinaryDuration: 10, specialDuration: 30, crowbarDamage: 1, attackCooldown: .65, attackReach: 2.9, laserWarning: 1.5, projectileWarning: 1.8, laserDamage: 16, projectileDamage: 20, waveSizes: [1, 2, 3], waveGap: 6, chequshkaEffect: SECOND_CHANCE_CONFIG } as const;
export type Mushroom = 'ordinary' | 'golden' | 'universal';
export type CompanionMode = 'nearby' | 'toLift' | 'waiting' | 'arrival' | 'hammam' | 'reunion' | 'panel' | 'departed';
export interface ForestSave {
  mapUnlocked:boolean;polishVersion:number;orderBoardHits:number;trackedQuest:string|null;questSeen:string[];
  pumpValves:boolean[]; cartProgress:number; panelFault:boolean; infusions:number; resin:number;
  combatVersion:number;journeyVersion:number;bridgeProgress:number;rabbitTamed:boolean;rabbitSatiety:number;rabbitClue:boolean;rabbitClueTime:number;sweetRoot:boolean;discovered:string[];
  introTime:number;intro: boolean; companion: CompanionMode; companionPosition: [number, number, number];
  cacheDig:number; arrival: number; collected: string[]; wood: number; water: boolean; heated: boolean; metDod: boolean; key: boolean; shed: boolean; rested: boolean; rumors: number[];
  friendly: boolean; rabbitStep: number; rabbitPosition: [number, number, number]; crowbar: boolean; equipped: boolean; firstFog: boolean;
  button: boolean; panel: boolean; fuse: boolean; reunion: boolean; installed: boolean;
  wave: number; waveGap: number; enemies: EnemySave[]; completed: boolean; departure: number;
  mushrooms: Record<Mushroom, number>; effect: { type: Mushroom; remaining: number } | null; chequshki: number; secrets: string[]; varieties: Mushroom[];
}
export interface EnemySave { y?:number; id: string; x: number; z: number; hp: number; timer: number; attack: number; aim: [number, number, number] }
export function freshForest(): ForestSave {
  return { mapUnlocked:false,polishVersion:1,orderBoardHits:0,trackedQuest:'bath',questSeen:[],pumpValves:[false,false,false],cartProgress:0,panelFault:false,infusions:0,resin:0,combatVersion:2,journeyVersion:2,bridgeProgress:0,rabbitTamed:false,rabbitSatiety:100,rabbitClue:false,rabbitClueTime:0,sweetRoot:false,discovered:[],introTime:0,intro: false, companion: 'nearby', companionPosition: [-3.9, 0, -1.4], cacheDig:0, arrival: 0, collected: [], wood: 0, water: false, heated: false, metDod: false, key: false, shed: false, rested: false, rumors: [], friendly: false, rabbitStep: 0, rabbitPosition: [4, 0, 12], crowbar: false, equipped: false, firstFog: false, button: false, panel: false, fuse: false, reunion: false, installed: false, wave: 0, waveGap: 0, enemies: [], completed: false, departure: 0, mushrooms: { ordinary: 0, golden: 0, universal: 0 }, effect: null, chequshki: 0, secrets: [], varieties: [] };
}
export function restoreForest(value: unknown): ForestSave {
  const base = freshForest();
  if (!value || typeof value !== 'object') return base;
  const s = value as ForestSave;
  for (const k of Object.keys(base) as (keyof ForestSave)[]) {
    const v = s[k];
    if (typeof base[k] === 'boolean' && typeof v === 'boolean') (base as unknown as Record<string, unknown>)[k] = v;
    if (typeof base[k] === 'number' && typeof v === 'number' && Number.isFinite(v)) (base as unknown as Record<string, unknown>)[k] = Math.max(0, Math.min(10000, v));
  }
  for (const k of ['collected', 'secrets','discovered','questSeen'] as const) if (Array.isArray(s[k])) base[k] = [...new Set(s[k].filter(x => typeof x === 'string'))];
  if (Array.isArray(s.rumors)) base.rumors = [...new Set(s.rumors.filter(x => [0, 1, 2].includes(x)))];
  const types: Mushroom[] = ['ordinary', 'golden', 'universal'];
  if (s.mushrooms) for (const k of types) base.mushrooms[k] = Number.isFinite(s.mushrooms[k]) ? Math.max(0, Math.min(999, Math.floor(s.mushrooms[k]))) : 0;
  if (s.effect && types.includes(s.effect.type) && Number.isFinite(s.effect.remaining) && s.effect.remaining > 0) base.effect = { type: s.effect.type, remaining: Math.min(s.effect.type === 'ordinary' ? 10 : 30, s.effect.remaining) };
  base.varieties = Array.isArray(s.varieties) ? [...new Set(s.varieties.filter(x => types.includes(x)))] : [];
  if (['nearby', 'toLift', 'waiting', 'arrival', 'hammam', 'reunion', 'panel', 'departed'].includes(s.companion)) base.companion = s.companion;
  for (const k of ['companionPosition', 'rabbitPosition'] as const) if (Array.isArray(s[k]) && s[k].length === 3 && s[k].every(x => Number.isFinite(x) && Math.abs(x) < 200)) base[k] = [...s[k]];
  if (Array.isArray(s.enemies)) base.enemies = s.enemies.filter(e => e && typeof e.id === 'string' && [e.x, e.z, e.hp, e.timer, e.attack].every(Number.isFinite) && Array.isArray(e.aim) && e.aim.length === 3 && e.aim.every(Number.isFinite)).map(e => ({ ...e, timer: 0, aim: [...e.aim] }));
  if(Array.isArray(s.pumpValves)&&s.pumpValves.length===3)base.pumpValves=s.pumpValves.map(x=>x===true);
  base.discovered=base.discovered.filter(k=>/^-?\d{1,2}:-?\d{1,2}$/.test(k)).slice(0,1000);
  base.orderBoardHits=base.secrets.includes('order-open')?4:Math.min(3,Math.floor(base.orderBoardHits));
  if(s.trackedQuest===null||typeof s.trackedQuest==='string')base.trackedQuest=s.trackedQuest;
  base.mapUnlocked=base.mapUnlocked||base.metDod;
  base.questSeen=base.questSeen.slice(-160);base.polishVersion=1;
  base.rabbitSatiety=Math.min(100,base.rabbitSatiety);base.bridgeProgress=Math.min(4,base.bridgeProgress);
  // Task12 saves keep already-earned components and the final sequence; no forced rollback.
  if(!s.journeyVersion){
    if(base.button||base.fuse||base.installed){base.secrets=[...new Set([...base.secrets,'legacy-components','irrigation-0','irrigation-1','pump-belt','pump-running','relay-0','relay-1','relay-2','service-power','ravine-power'])];base.bridgeProgress=4;}
    if(base.installed)base.secrets.push('cable-connected');
  }
  if(!s.combatVersion)base.enemies.forEach(e=>{if(e.hp>0)e.hp=Math.min(fogHealth(e.id),e.hp*2);});
  base.combatVersion=2;base.journeyVersion=2;
  base.cartProgress=Math.min(5,base.cartProgress);base.infusions=Math.min(2,Math.floor(base.infusions));base.resin=Math.min(9,Math.floor(base.resin));
  if(base.secrets.includes('cache'))base.cacheDig=4.5;
  base.wave = Math.min(3, Math.floor(base.wave)); base.rabbitStep = Math.min(8, Math.floor(base.rabbitStep));
  // An interrupted introduction resumes at a safe waiting checkpoint, never at a control lock.
  if (base.companion === 'toLift') { base.intro = true; base.companion = 'waiting'; base.companionPosition = [.7, 0, 12.5]; }
  if(!base.crowbar){base.enemies=[];base.equipped=false;}
  if(!base.rabbitTamed&&!inRabbitHome({x:base.rabbitPosition[0],y:0,z:base.rabbitPosition[2]}))base.rabbitPosition=[4,0,12];
  if (base.completed) base.companion = 'departed';
  return base;
}
export class ForestQuest {
  constructor(readonly s: ForestSave) {}
  get both() { return this.s.button && this.s.fuse; }
  get objective() {
    const s = this.s;
    if (s.completed) return 'Лес Бурмалды пройден · следующая локация ещё не создана';
    if (s.installed&&s.panelFault) return 'Щиток перегружен · E — сбросить защиту у лифта · фоги ещё рядом';
    if (s.installed) return s.wave >= 3 && !s.enemies.some(e => e.hp > 0) ? 'Войти с Друном в грузовой лифт · E — отъезд' : `Защитить лифт · волна ${Math.min(3, s.wave + 1)}/3 · фогов: ${s.enemies.filter(e => e.hp > 0).length}`;
    if(s.reunion&&!s.secrets.includes('cable-connected'))return 'Подготовить питание лифта · снять тормоз кабельной тележки, W к гнезду, подключить кабель';
    if (s.reunion) return 'Вместе с Друном добраться до грузового лифта · установить детали';
    if (this.both) return 'Вернуться в хаммам за Друном';
    if(s.crowbar&&!s.button&&!s.fuse)return 'Детали в любом порядке · низина: ремень из теплицы и насосы / вышка: реле службы и овраг';
    if(s.crowbar&&!s.button)return s.secrets.includes('pump-belt')?'Восстановить насосы · победить Фога в низине · забрать кнопку':'Найти ремень в теплице · полив двух секций открывает снабжение';
    if(s.crowbar&&!s.fuse&&!s.secrets.includes('service-power'))return 'Замкнуть три реле служебной площадки · открыть привод моста';
    if(s.crowbar&&!s.fuse&&!s.secrets.includes('ravine-power'))return 'Овраг · W у противовеса на западном берегу · рубильник на дальнем берегу';
    if(s.crowbar&&!s.fuse)return 'Вышка · победить двух Фогов · вскрыть щиток и взять предохранитель';
    if (s.crowbar) return `Восстановить грузовой лифт · кнопка ${s.button ? '✓' : '—'} · предохранитель ${s.fuse ? '✓' : '—'}`;
    if (s.key) return 'Открыть дедову бытовку · найти монтировку';
    if (s.heated) return 'Отдохнуть · поговорить с Додом';
    if (s.metDod) return `Прогреть хаммам · дрова ${s.wood}/3 · вода ${s.water ? '✓' : '—'}`;
    return 'Исследовать Лес Бурмалды · найти путь дальше';
  }
  collect(id: string, apply: () => void) { if (this.s.collected.includes(id)) return false; this.s.collected.push(id); apply(); return true; }
  heat() { if (this.s.heated || this.s.wood < 3 || !this.s.water) return false; this.s.heated = true; this.s.wood -= 3; this.s.water = false; return true; }
  activate(type: Mushroom) {
    if (this.s.effect || this.s.mushrooms[type] <= 0 || (!this.s.crowbar && type !== 'ordinary')) return false;
    this.s.mushrooms[type]--; this.s.effect = { type, remaining: type === 'ordinary' ? FOREST_CONFIG.ordinaryDuration : FOREST_CONFIG.specialDuration }; return true;
  }
  tickEffect(dt: number, heal: (n: number) => void) {
    const e = this.s.effect; if (!e || dt <= 0) return;
    if (e.type === 'ordinary') heal(Math.min(dt, e.remaining) * FOREST_CONFIG.ordinaryRate);
    e.remaining -= dt; if (e.remaining <= 0) this.s.effect = null;
  }
  damage(amount: number, type: 'laser' | 'object') {
    const e = this.s.effect;
    if (e?.type === 'ordinary') this.s.effect = null;
    if (e?.type === 'golden' && ['laser', 'object'].includes(type)) { this.s.effect = null; return amount * .5; }
    return amount;
  }
  suspendObject() { if (this.s.effect?.type !== 'universal') return false; this.s.effect = null; return true; }
}
export const INTRO_SEGMENTS = [
 'Слава богу, ты жив, Друн. Что это вообще было?',
 'Ладно, нет времени обсуждать. Надо собраться и найти выход отсюда.',
 'Ты иди найди ресурсов, а я пойду поищу выход.',
];
export const DOD_RUMORS = [
 'Слышал я, вы не первый раз от Фога бегаете. Говорят, он за вами ещё с общаги увязался.',
 'В Мурино дома такие высокие, что один курьер пошёл на последний этаж и до сих пор идёт.',
 'Ч на муринском языке значит я. Друн значит друг. Так что один ты тут не пропадёшь.',
];
