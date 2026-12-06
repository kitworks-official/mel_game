import type {ForestSave} from './ForestState';
export interface QuestGoal{x:number;z:number;name:string;instruction?:string}
export interface QuestEntry{id:string;title:string;objective:string;done:boolean;steps:{title:string;done:boolean}[];goal:QuestGoal|null}
export const QUEST_IDS=['bath','button','fuse','lift','pet','cache','order','branches','rumors','clearing','base','collection','niche'] as const;
const point=(x:number,z:number,name:string,instruction?:string):QuestGoal=>({x,z,name,instruction});
/** A view of existing flags, not a second progression engine. */
export function questEntries(s:ForestSave):QuestEntry[]{
 const has=(id:string)=>s.secrets.includes(id),dead=(id:string)=>s.enemies.some(e=>e.id===id&&e.hp<=0),list:QuestEntry[]=[];
 const add=(id:string,title:string,objective:string,steps:[string,boolean][],goal:QuestGoal|null)=>{const done=steps.every(p=>p[1]);list.push({id,title,objective:done?'Завершено':objective,done,steps:steps.map(([title,done])=>({title,done})),goal:done?null:goal});};
 add('bath','Тепло и инструмент',!s.metDod?'Найдите Дода в баньке':!s.heated?`Соберите дрова ${s.wood}/3 и воду, растопите печь`:!s.rested?'Отдохните у печи':!s.key?'Получите у Дода ключ':'Откройте бытовку и возьмите монтировку', [['Поговорить с Додом',s.metDod],['Прогреть баньку',s.heated],['Отдохнуть',s.rested],['Получить ключ',s.key],['Найти монтировку',s.crowbar]],!s.metDod?null:!s.heated?(s.wood<3||!s.water?null:point(-3,-1.5,'Печь')):!s.rested?point(-3,-1.5,'Печь','E — отдых'):!s.key?point(3,0,'Дод'):!s.shed?point(-26,-4.2,'Бытовка'):point(-25,-9,'Монтировка'));
 if(s.crowbar){
 const irrigation=has('irrigation-0')&&has('irrigation-1');
 add('button','Кнопка из низины',!s.firstFog?'Победите обучающего Фога':!has('pump-belt')?'Откройте полив двух секций и заберите ремень в теплице':!has('pump-running')?'Установите ремень и запустите насос (I и III открыты, II закрыт)':!dead('lowland')?'Победите Фога в низине':'Заберите кнопку', [['Обучающий бой',s.firstFog],['Ремень теплицы',has('pump-belt')],['Насосы',has('pump-running')],['Кнопка',s.button]],!s.firstFog?point(-23,-2,'Обучающий бой'):!has('pump-belt')?(!irrigation?point(-83,has('irrigation-0')?-22:-11,'Полив теплицы'):null):!has('pump-running')?point(-29,-25,'Насосы'):point(-40,-41,'Низина'));
 add('fuse','Предохранитель вышки',!has('service-power')?'Замкните три реле службы слева направо':s.bridgeProgress<4?'Толкайте лебёдочную тележку W — мост соединит берега':!has('ravine-power')?'Перейдите мост и победите Фогов на широкой площадке у рубильника':!s.panel?'Ударами монтировки сбейте защёлку щитка':'Победите охрану вышки и возьмите предохранитель', [['Реле службы',has('service-power')],['Мост',s.bridgeProgress>=4],['Дальний рубильник',has('ravine-power')],['Предохранитель',s.fuse]],!has('service-power')?point(-82,-70,'Реле службы'):s.bridgeProgress<4?point(72,-90.8-s.bridgeProgress,'Лебёдка', 'W — толкать вперёд'):!has('ravine-power')?point(113.6,-50.8,'Дальний рубильник'):point(36.9,-29.5,'Щиток вышки','ЛКМ — монтировка'));
 }
 if(s.button&&s.fuse||s.reunion||s.installed)add('lift','Грузовой лифт',!s.reunion?'Вернитесь в хаммам за Друном':!has('cable-connected')?'Освободите тормоз монтировкой, толкайте кабельную тележку W и подключите кабель':!s.installed?'Следуйте с Друном к щитку лифта':s.panelFault?'Сбросьте защиту щитка':s.wave<3||s.enemies.some(e=>e.hp>0)?`Защитите лифт · волна ${s.wave}/3`:'Войдите с Друном в кабину и отправляйтесь', [['Воссоединение',s.reunion],['Кабель',has('cable-connected')],['Установка',s.installed],['Три волны',s.wave>=3&&!s.enemies.some(e=>e.hp>0)&&!s.panelFault],['Отъезд',s.completed]],!s.reunion?point(2,6,'Друн'):!has('cable-connected')?point(s.cartProgress<5?18.8+s.cartProgress:23.7,-29,'Кабель',has('cart-released')?'W — толкать тележку':'ЛКМ — освободить тормоз'):point(s.installed&&s.wave>=3?0:3.8,s.installed&&s.wave>=3?-75.4:-69.8,'Лифт'));
 if(s.metDod&&s.friendly)add('pet','Заяц Бурмалдаец',!s.rabbitClue?'Спросите Дода о Бурмалдаеце':!s.sweetRoot?'Найдите Сладкий корешок в теплице':'Отдайте корешок зайцу', [['Подсказка Дода',s.rabbitClue],['Корешок',s.sweetRoot||s.rabbitTamed],['Приручение',s.rabbitTamed]],!s.rabbitClue?point(3,0,'Дод'):!s.sweetRoot?null:point(s.rabbitPosition[0],s.rabbitPosition[2],'Заяц'));
 if(s.friendly)add('cache','Заячий тайник','Следуйте за зайцем к развилке; рядом с тайником дайте ему время раскопать находку',[['Раскопать тайник',s.cacheDig>=4.5]],null);
 if(s.crowbar)add('order','Потерянный заказ',!has('order-open')?`Разбейте гнилые доски обычными ударами (${s.orderBoardHits}/4)`:!s.collected.includes('courier-order')?'Поднимитесь по ступеням за заказом':'Верните найденный заказ Доду', [['Разбить доски',has('order-open')],['Подобрать заказ',s.collected.includes('courier-order')],['Вернуть Доду',has('order-returned')]],has('order-returned')?null:s.collected.includes('courier-order')?point(3,0,'Дод'):null);
 if(s.rested)add('branches','Веник для Дода',has('branches')?'Отнесите ветки Доду':'Найдите ветки на восточной опушке',[['Найти ветки',has('branches')],['Передать Доду',has('branches-delivered')]],has('branches')?point(3,0,'Дод'):null);
 if(s.key)add('rumors','Байки у печи',`Поговорите с Додом · услышано ${s.rumors.length}/3`,[['Три байки',s.rumors.length>=3]],point(3,0,'Дод'));
 if(s.secrets.includes('clearing-started'))add('clearing','Испытание поляны','Победите двух Фогов',[['Победа',has('clearing-cleared')]],point(51,-23,'Поляна'));
 if(has('approach-started'))add('base','Подходы к баньке','Защитите подходы в двух встречах',[['Защита',has('approach-cleared')]],point(-14,20,'Подходы'));
 if(s.varieties.length)add('collection','Коллекция Шляпностей',`Найдено ${s.varieties.length}/3 видов · исследуйте лес`,[['Три вида',s.varieties.length===3]],null);
 if(has('window')&&has('bam'))add('niche','Повторяющийся номер','Сопоставьте находки, выслушайте две байки и откройте нишу',[['Две байки',s.rumors.length>=2],['Ниша',has('reward-echo')]],s.rumors.length<2?point(3,0,'Дод'):point(-32,-25.5,'Ниша'));
 return list;
}
export function trackedEntry(s:ForestSave){return questEntries(s).find(q=>q.id===s.trackedQuest&&!q.done)??null;}
export function selectQuest(s:ForestSave,id:string|null){if(id!==null&&!questEntries(s).some(q=>q.id===id&&!q.done))return false;s.trackedQuest=id;return true;}

/** Only known, explicit objectives get navigation. Search stages deliberately have no point. */
export function navigationGoal(s:ForestSave):QuestGoal|null {
 const q=trackedEntry(s);
 if(!q?.goal||!(s.mapUnlocked||s.metDod))return null;
 return q.goal;
}
export function goalIcon(goal:QuestGoal){
 if(/Дод|Друн|Заяц/.test(goal.name))return '◉';
 if(/Лифт|Кабель|Реле|рубильник|Лебёдка|Щиток|Насос|Полив/.test(goal.name))return '⚙';
 if(/Печь|Хаммам|Бытовка/.test(goal.name))return '⌂';
 return '◇';
}
