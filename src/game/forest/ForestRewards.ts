import {DOD_RUMORS,type ForestSave} from './ForestState';
/** Completion flag IS the permanent reward. One save mutation, never two independently committed ledgers. */
export const FOREST_REWARDS={
 rabbit:{flag:'reward-rabbit',title:'Тропа Зайца',description:'Открыта короткая тропа от бытовки в низину.'},
 mark:{flag:'reward-mark',title:'Заячья отметка',description:'Рядом со скрытыми припасами появляется ненавязчивая подсказка.'},
 cache:{flag:'reward-cache',title:'Смола из тайника',description:'Редкий компонент настоя · одна порция вместо Золотой Шляпности.'},
 hammam:{flag:'branches-delivered',title:'Хаммам Дода улучшен',description:'Отдых: +20 HP и +25 выносливости; у печи силы возвращаются быстрее.'},
 pouch:{flag:'reward-pouch',title:'Курьерский подсумок',description:'Бережное хранение: Вкусность и мясо восстанавливают на 20% больше.'},
 grip:{flag:'reward-grip',title:'Усиленная рукоять',description:'Удар: 6 вместо 8 выносливости. Прерывание Фога: 1,05 вместо 0,65 с.'},
 battery:{flag:'reward-battery',title:'Перемотанный аккумулятор',description:'Расход фонаря снижен на 20%. Фонарь по-прежнему не оружие.'},
 recipe:{flag:'reward-recipe',title:'Рецепт настоя',description:'У чайника в хаммаме: обычная + золотая Шляпность (или смола). [8]: +25 HP и +30 сил.'},
 pump:{flag:'reward-pump',title:'Сухой переход',description:'Насос откачал лоток. Открыт сухой сервисный переход у низины.'},
 base:{flag:'reward-base',title:'Подходы защищены',description:'У хаммама открыт запас: две Вкусности и две мясные консервы.'},
 echo:{flag:'reward-echo',title:'Номер без двери',description:'Две подсказки и байки привели к нише: порция настоя и запись об одинаковых номерах.'},
} as const;
export type RewardId=keyof typeof FOREST_REWARDS;
export type RewardNotice={id:RewardId;title:string;description:string};
export function grantForestReward(s:ForestSave,id:RewardId){const flag=FOREST_REWARDS[id].flag;if(s.secrets.includes(flag))return false;s.secrets.push(flag);if(id==='cache')s.resin++;if(id==='echo')s.infusions=Math.min(2,s.infusions+1);return true;}
export function reconcileForestRewards(s:ForestSave){const earned:RewardId[]=[];
 for(const [id,condition]of [['rabbit',s.friendly],['cache',s.secrets.includes('cache')],['recipe',s.varieties.length===3],['mark',s.friendly&&s.secrets.includes('cache')&&s.secrets.includes('rabbit-path')],['pouch',s.secrets.includes('order-returned')],['grip',s.secrets.includes('clearing-cleared')],['battery',s.secrets.includes('cable-connected')],['pump',s.secrets.includes('pump-running')],['base',s.secrets.includes('approach-cleared')]] as [RewardId,boolean][])if(condition&&grantForestReward(s,id))earned.push(id);
 return earned;
}
export function brewInfusion(s:ForestSave){if(!s.heated||!s.secrets.includes('reward-recipe')||s.infusions>=2||s.mushrooms.ordinary<1||(s.mushrooms.golden<1&&s.resin<1))return false;s.mushrooms.ordinary--;if(s.resin>0)s.resin--;else s.mushrooms.golden--;s.infusions++;return true;}
export function useInfusion(s:ForestSave,health:number,stamina:number,heal:(n:number)=>void,restore:(n:number)=>void){if(s.infusions<=0||(health>=100&&stamina>=100))return false;s.infusions--;heal(25);restore(30);return true;}
export function forestJournal(s:ForestSave){return [
 'ОСНОВНОЕ · кнопка и предохранитель — в любом порядке. Теплица и насосы ведут к кнопке; служба и овраг — к вышке. Кабель нужен для запуска лифта.',
 `Питомец: ${s.rabbitTamed?'приручён · сытость '+Math.ceil(s.rabbitSatiety)+'%':s.sweetRoot?'корешок в кармане · отдайте зайцу':s.rabbitClue?'Дод подсказал: Сладкий корешок в теплице':s.metDod&&s.friendly?'спросите Дода о Бурмалдаеце':'познакомьтесь с Додом и угостите зайца'}. Тайник для приручения не нужен.`,
 'Еда питомца: взаимодействие с зайцем — Вкусность/мясо, затем обычная или золотая Шляпность. Голод отключает только боевую помощь.',
 'НЕОБЯЗАТЕЛЬНОЕ · тайник, заказы, испытания и находки',
 ...Object.values(FOREST_REWARDS).filter(r=>s.secrets.includes(r.flag)).map(r=>'✓ '+r.title+' — '+r.description),
 !s.friendly?'Заяц: поделитесь Вкусностью или мясом.':'Заяц: тайник у (-21,19); короткая тропа от бытовки к низине.',
 s.secrets.includes('branches-delivered')?'Веник передан Доду.':'Веник: после отдыха ищите ветки на восточной опушке, вернитесь к Доду.',
 'Насосная (-29,-25): подайте воду по крайним трубам, центральная — слив. Рычаг запуска рядом.',
 'Кабельная тележка (20,-29): монтировкой снимите тормоз, толкайте к гнезду на восток.',
 'Заказ (-12,-40): за проломом — поднимитесь по трём ступеням и отнесите посылку Доду.',
 'Фоговая поляна (51,-29): добровольный бой за рукоять; подходы (-14,17) — отдельная защита базы.',
 `Коллекция: ${s.varieties.length}/3 · настой ${s.infusions}/2 · смола ${s.resin}`,
 ...s.rumors.map(i=>`Байка ${i+1}: ${DOD_RUMORS[i]}`),
 s.secrets.includes('window')?'Окно: рама висит без стены; номер на раме совпадает с отметкой на странной поляне.':'Секрет: светите выше уровня деревьев на востоке.',
 s.secrets.includes('bam')?'Дальнее «Бэм»: отметка на поляне отсылает к технической нише у насосной.':'Секрет: после первого боя прислушайтесь на востоке.',
 s.secrets.includes('window')&&s.secrets.includes('bam')&&s.rumors.length>=2?'Совпадение: проверьте закрытую нишу у (-32,-27).':'Для ниши нужны две восточные находки и хотя бы две байки Дода.',
 ...s.secrets.filter(x=>['eyes','pipe-mirror','dry-footprints'].includes(x)).map(x=>'Находка: '+({eyes:'Два огонька','pipe-mirror':'Отражение в глухой трубе','dry-footprints':'Сухие следы в мокром лотке'}[x])),
 ];}

/** Installing the main lift may retire an unfinished optional fight, but must never award it as a victory. */
export function cancelUnfinishedChallenges(s:ForestSave){
 for(const [prefix,start,complete] of [['clearing-','clearing-started','clearing-cleared'],['approach-','approach-started','approach-cleared']]){
  if(s.secrets.includes(complete))continue;
  s.enemies=s.enemies.filter(e=>!e.id.startsWith(prefix));s.secrets=s.secrets.filter(flag=>flag!==start);
 }
}
