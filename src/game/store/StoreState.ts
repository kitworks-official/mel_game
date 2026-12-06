import type {EnemySave} from '../forest/ForestState';
import type {QuestEntry,QuestGoal} from '../forest/ForestQuestLog';
export const SAW={capacity:100,upgradedCapacity:130,drain:3,can:40} as const;
export const MISSIONS=['Хоть глаз выколи','Лабиринт паллет','Да будет свет','Инструмент с витрины','Сухой бак','Мясной отдел','Чих-пых','Заказ не собран','Верхние полки','Приёмка товара','Санитарный день'] as const;
export interface StoreSave {
 version:1;flags:string[];collected:string[];fuel:number;sawCans:number;generatorFuel:number;switches:number;lightTime:number;tool:'crowbar'|'saw';
 boxFall:number;collapse:number;cart:number[];repair:number;repairWave:number;enemies:EnemySave[];cut:Record<string,number>;creatures:Record<string,'sleep'|'awake'|'fallen'|'dead'>;
 tracked:string|null;cartLoaded:boolean;gateBattery:boolean;pallet:number;finalCuts:number;departure:number;completed:boolean;
 tags:number[];safeDigits:number[];safeCode:string;paTime:number;courierTime:number;courierReturning:boolean;courierActive:boolean;courierExit:number;
}
export function freshStore():StoreSave{return {version:1,flags:[],collected:[],fuel:0,sawCans:0,generatorFuel:0,switches:0,lightTime:0,tool:'crowbar',boxFall:0,collapse:0,cart:[0,0,0],repair:0,repairWave:0,enemies:[],cut:{},creatures:{},tracked:'store-1',cartLoaded:false,gateBattery:false,pallet:0,finalCuts:0,departure:0,completed:false,tags:[],safeDigits:[],safeCode:'',paTime:0,courierTime:0,courierReturning:false,courierActive:false,courierExit:0};}
export function restoreStore(value:unknown):StoreSave{
 const s=freshStore();if(!value||typeof value!=='object')return s;const v=value as StoreSave;if(v.version!==1)return s;
 for(const k of ['flags','collected'] as const)if(Array.isArray(v[k]))s[k]=[...new Set(v[k].filter(x=>typeof x==='string'))];
 // Legacy completed saves already hid the Courier: do not resurrect him at the reward table.
 s.courierExit=Number.isFinite(v.courierExit)?Math.max(0,Math.min(1,v.courierExit)):s.flags.includes('courier-battery')?1:0;
 for(const k of ['fuel','sawCans','generatorFuel','switches','lightTime','boxFall','collapse','repair','repairWave','pallet','finalCuts','departure','paTime','courierTime'] as const)if(Number.isFinite(v[k]))s[k]=Math.max(0,Math.min(10000,v[k]));
 for(const k of ['cartLoaded','gateBattery','completed','courierReturning','courierActive'] as const)if(typeof v[k]==='boolean')s[k]=v[k];
 s.fuel=Math.min(tankCapacity(s),s.fuel);s.sawCans=Math.min(99,Math.floor(s.sawCans));s.switches=Math.min(3,Math.floor(s.switches));s.repairWave=Math.min(2,Math.floor(s.repairWave));s.finalCuts=Math.min(3,Math.floor(s.finalCuts));s.repair=Math.min(24,s.repair);s.boxFall=Math.min(1,s.boxFall);s.collapse=Math.min(1,s.collapse);s.pallet=Math.min(1,s.pallet);
 if(Array.isArray(v.cart)&&v.cart.length===3&&v.cart.every(x=>Number.isFinite(x)))s.cart=v.cart.map(x=>Math.min(1,Math.max(0,x)));
 if(v.tool==='saw'||v.tool==='crowbar')s.tool=v.tool;
 if(v.tracked===null||typeof v.tracked==='string')s.tracked=v.tracked;
 if(Array.isArray(v.enemies)){const ids=new Set<string>();let alive=0;s.enemies=v.enemies.filter(e=>e&&typeof e.id==='string'&&[e.hp,e.x,e.z].every(Number.isFinite)&&Math.abs(e.x)<52&&e.z> -108&&e.z<14&&!ids.has(e.id)&&!!ids.add(e.id)).map(e=>({id:e.id,x:e.x,z:e.z,...(Number.isFinite(e.y)?{y:Math.max(0,Math.min(4,e.y!))}:{}),hp:e.hp>0&&alive++<3?Math.min(1000,e.hp):0,attack:Number.isFinite(e.attack)?Math.max(0,Math.floor(e.attack)):0,timer:0,aim:[e.x,1.64,e.z]}));}
 if(v.cut&&typeof v.cut==='object')for(const [k,n]of Object.entries(v.cut))if(Number.isFinite(n))s.cut[k]=Math.max(0,Math.min(12,n));
 if(v.creatures&&typeof v.creatures==='object')for(const[k,status]of Object.entries(v.creatures))if(['sleep','awake','fallen','dead'].includes(status))s.creatures[k]=status;
 for(const k of ['tags','safeDigits'] as const)if(Array.isArray(v[k]))s[k]=[...new Set(v[k].filter(n=>Number.isInteger(n)&&n>=0&&n<(k==='tags'?5:3)))];
 if(typeof v.safeCode==='string')s.safeCode=v.safeCode.replace(/[^0-9]/g,'').slice(0,3);
 return s;
}
export const has=(s:StoreSave,id:string)=>s.flags.includes(id);
export function flag(s:StoreSave,id:string){if(has(s,id))return false;s.flags.push(id);return true;}
export function take(s:StoreSave,id:string){if(s.collected.includes(id))return false;s.collected.push(id);return true;}
export function tankCapacity(s:StoreSave){return has(s,'tank-upgrade')?130:100;}
/** Pickups remain collectable at a full tank; excess cans are carried, never lost. */
export function refuel(s:StoreSave,id:string,mandatory=false){
 if(s.collected.includes(id)&&!(mandatory&&s.fuel<.01&&s.sawCans===0))return false;
 take(s,id);s.sawCans++;
 if(s.fuel<tankCapacity(s))useSawCan(s);
 return true;
}
export function useSawCan(s:StoreSave){if(s.sawCans<=0||s.fuel>=tankCapacity(s))return false;s.sawCans--;s.fuel=Math.min(tankCapacity(s),s.fuel+SAW.can);return true;}
export function spendSaw(s:StoreSave,dt:number){const used=Math.min(s.fuel,Math.max(0,dt)*SAW.drain);s.fuel-=used;return used/SAW.drain;}
export function switchGenerator(s:StoreSave,index:number){
 if(has(s,'generator')||!has(s,'gen-fuse')||!has(s,'gen-can'))return false;
 const order=[1,0,2];if(index!==order[s.switches]){s.switches=0;return false;}
 s.switches++;if(s.switches===3){s.generatorFuel=120;flag(s,'generator');}return true;
}
export function completedMissions(s:StoreSave){return [has(s,'plan')&&has(s,'tech-key'),has(s,'tech-door')&&s.collapse>=1&&s.cart[0]>=1,has(s,'generator'),has(s,'saw')&&has(s,'tutorial-cut'),['fuel-hall','fuel-checkout','fuel-meat'].every(id=>s.collected.includes(id)),has(s,'access-card'),has(s,'repaired'),has(s,'courier-battery'),s.pallet>=1,s.gateBattery,s.completed];}
const goals:Record<number,QuestGoal>={2:{x:-28,z:-38,name:'Склад'},3:{x:-42,z:-23,name:'Генератор'},4:{x:-30,z:-61,name:'Клетка инструмента'},7:{x:-42,z:-23,name:'Ремонт генератора'},8:{x:8,z:-43,name:'Курьер'},9:{x:-12,z:-84,name:'Верхние мостки'},10:{x:0,z:-92,name:'Приёмка'},11:{x:0,z:-101,name:'Грузовой лифт'}};
export function storeQuests(s:StoreSave):QuestEntry[]{
 const done=completedMissions(s),objectives=[
 'Без света не пройти склад. Найдите схему магазина и ключ от технической комнаты',
 !has(s,'tech-door')?'Ключ откроет путь к генератору. Отоприте затвор с табличкой «Электропитание» на западной стене':s.cart[0]<1?'Техкомната открыта. У складской тележки возьмитесь за рукоять и толкайте W в свободный проход':'Стеллаж рушится. Обойдите его с востока, чтобы пройти к запасам генератора',
 !has(s,'gen-fuse')||!has(s,'gen-can')?`Для света нужны ${!has(s,'gen-fuse')?'предохранитель на верстаке техкомнаты':''}${!has(s,'gen-fuse')&&!has(s,'gen-can')?' и ':''}${!has(s,'gen-can')?'жёлтая канистра дизеля в начале склада':''}`:'Компоненты собраны. У генератора замкните рубильники II → I → III — свет откроет клетку инструмента',
 !has(s,'saw')?'Электричество сняло замок клетки. На складском верстаке возьмите пилу: она нужна для проходов холодильника':'Пила разбудила потолочника. При захвате быстро нажимайте E или удерживайте ЛКМ пилой',
 `Пиле понадобится бензин для завалов. Заберите канистры из зала, касс и мясного отдела (${['fuel-hall','fuel-checkout','fuel-meat'].filter(id=>s.collected.includes(id)).length}/3); полный бак — канистра в запас, R — заправка`,
 'За холодильными камерами — карта доступа к воротам. Перепилите доски; бензина хватит на проход, рядом аварийный запас',
 `Генератор заглох: без него не запустить складскую автоматику. Вернитесь в техкомнату, удерживайте E (${Math.floor(s.repair)}/24 с) и отбейте две волны монтировкой`,
 !has(s,'courier-met')?'Курьер в центральном проходе предлагает аккумулятор для ворот. Поговорите с ним':`Аккумулятор обменяют на три товара: консервы с мостков, AA у касс и термосумку из холодильника (${['order-cans','order-cells','order-bag'].filter(id=>s.collected.includes(id)).length}/3). Затем вернитесь к Курьеру`,
 'Аккумулятор получен, но пульт дока закрыт паллетой. Со складских мостков сбросьте паллету, чтобы освободить управление',
 !s.cartLoaded?'Пульт освобождён. Загрузите тяжёлый аккумулятор с подставки Курьера на тележку рядом':s.cart[2]<1?`Довезите питание до ворот: W у рукояти, смотрите по ходу тележки (${Math.floor(s.cart[2]*100)}%)`:'Тележка у ворот. У разъёма слева подключите аккумулятор: карта доступа уже с вами',
 `Ворота запитаны. За ними лифт, но проход завален: распилите три секции (${s.finalCuts}/3), отбейте засаду и войдите в кабину`,
 ];
 const list:QuestEntry[]=[];for(let i=0;i<11;i++){
  const available=i===0||i===5?i===0||done[3]:i===6?done[4]&&done[5]:done[i-1];
  if(!available&&!done[i])continue;
  let goal=goals[i+1]??null;if(i===1)goal=!has(s,'tech-door')?{x:-36,z:-22,name:'Вход в техкомнату'}:{x:-28,z:-35,name:'Складская тележка'};if(i===9)goal=!s.cartLoaded?{x:12,z:-44,name:'Тележка у Курьера'}:{x:-5.3,z:-95,name:'Питание ворот'};
  list.push({id:`store-${i+1}`,title:`${i+1}. ${MISSIONS[i]}`,objective:done[i]?'Завершено':objectives[i],done:done[i],steps:[{title:objectives[i],done:done[i]}],goal:done[i]||!has(s,'plan')?null:goal});
 }
 for(const[id,title,objective,complete]of [['tags','Жёлтые ценники',`Найдите пять странных ценников (${s.tags.length}/5) и откройте тайник: внутри обычные и золотая Шляпности`,has(s,'tag-reward')],['safe','Директорская','В записях камер — код сейфа. Найдите его, чтобы увеличить бак пилы до 130',has(s,'tank-upgrade')],['pa','Бэм в громкой связи','Подключите усилитель в директорской и два динамика. Запись Друна отвлечёт ближайших Фогов от вас',has(s,'pa-used')]] as const)list.push({id:`store-${id}`,title,objective:complete?'Завершено':objective,done:complete,steps:[{title:objective,done:complete}],goal:null});
 return list;
}
export function advanceStoreTracking(s:StoreSave){const q=storeQuests(s);if(s.tracked&&q.find(e=>e.id===s.tracked)?.done)s.tracked=q.find(e=>!e.done&&/^store-\d+$/.test(e.id))?.id??null;}

export const STORE_RESULTS=[
 'Схема найдена, ключ у вас. Теперь можно открыть техническую комнату.',
 'Доступ к запасам открыт. Генератору нужны дизель и предохранитель.',
 'Свет вернулся, электрический замок клетки инструмента отключён.',
 'Пила у вас. Бензин и карту доступа можно искать в любом порядке.',
 'Канистры собраны. Запас понадобится для холодильника и финального завала.',
 'Карта доступа найдена. Она разрешит подать питание на ворота.',
 'Генератор снова работает. Курьер ждёт в центральном проходе.',
 'Курьер выдал тяговый аккумулятор: он на подставке рядом с тележкой.',
 'Пульт дока освобождён. Теперь везите аккумулятор к разъёму ворот.',
 'Аккумулятор установлен; ворота открываются. Осталось разобрать завал у лифта.',
 'Проход свободен. Герои продолжают путь на грузовом лифте.',
];
/** UI explanation uses the existing quest list/tracking; this is not a second progression system. */
export function storeTransition(before:boolean[],s:StoreSave){
 const done=completedMissions(s),changed=done.findIndex((v,i)=>v&&!before[i]);if(changed<0)return null;
 const next=storeQuests(s).find(q=>!q.done&&/^store-\d+$/.test(q.id));
 return {title:`Завершено · ${MISSIONS[changed]}`,text:STORE_RESULTS[changed]+(next?` Далее: ${next.title}. ${next.objective}`:'')};
}
