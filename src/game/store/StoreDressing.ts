import * as THREE from 'three';
import {StaticBatch} from '../district/StaticBatch';
import {CollisionWorld} from '../collision';
import {addStoreSign as addMapSign} from './StoreSigns';
import {StoreMaterials} from './StoreMaterials';
import {StoreModels} from './StoreModels';

/** Addressed dressing: merchandise on fixtures, logistics in bays, services on walls.
 * All bulky fixtures have matching collisions; the centre/delivery lanes remain clear. */
export function dressStore(root:THREE.Group,world:CollisionWorld,p:StoreMaterials,stock:StoreModels){
 const mats={steel:p.material('steel','#8a9691',1),dark:p.material('steel','#48574f',1),wood:p.material('wood','#c1aa83',1),plastic:p.material('plastic','#6b7d65'),paper:p.material('cardboard'),rubber:p.material('rubber','#303c33')};
 const b=new StaticBatch(root,mats,world);
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,material='steel',solid=false,name='store fixture')=>b.box({x,y,z,w,h,d,material,solid,name});
 const label=(text:string,detail:string,x:number,y:number,z:number,width=1,yaw=0)=>addMapSign(root,text,detail,x,y,z,width,yaw);
 const pallet=(x:number,z:number,variant:number,rows=2)=>{
  for(const dx of [-.65,0,.65])box(x+dx,.13,z,.18,.22,1.4,'wood');for(let i=0;i<6;i++)box(x,.27,z-.6+i*.24,1.8,.08,.18,'wood');
  for(let i=0;i<4;i++){let base=.31;for(let j=0;j<rows;j++){const v=(variant+j+i)%4;stock.place('carton',x+(i%2-.5)*.76,base,z+(Math.floor(i/2)-.5)*.61,1,0,v);base+=[.38,.62,.32,.5][v];}}
  world.addBox(x,.31+rows*.325,z,1.8,rows*.65,1.4,'logistics pallet stack');
  // Stretch straps, two timber corner protectors and a dispatch label distinguish freight from shelf stock.
  for(const dx of [-.68,.68])box(x+dx,.31+rows*.325,z+.71,.025,rows*.65,.01,'rubber');
  label(`ПАРТИЯ ${120+variant}`,'ПРИЁМКА / ХРАНИТЬ СУХИМ',x,.8,z+.73,.8);
 };
 const bin=(x:number,z:number,variant:number)=>{
  box(x,.39,z,1.4,.78,1,'wood',true,'promotional island');box(x,.8,z,1.46,.06,1.06,'steel');
  for(let i=0;i<9;i++)stock.place(variant%2?'packet':'crate',x+(i%3-1)*.38,.84,z+(Math.floor(i/3)-1)*.28,variant%2?1:.58,(i%2)*.12,variant+i);
  label('НИЗКАЯ ЦЕНА','ОСТАТКИ ПАРТИИ',x,1.1,z+.56,1.1);
 };
 box(5,.25,1,.75,.5,.6,'wood',true,'flashlight battery display');
 // Front-of-house: basket stack, two promotions and identifiable endcaps, not random floor debris.
 bin(-18,1,1);bin(18,1,2);bin(6,-11,3);
 for(const x of [-44,-42])for(let y=.12;y<1.05;y+=.18){box(x,y,4,.8,.07,.52,'plastic');for(const dx of [-.38,.38])box(x+dx,y+.08,4,.025,.16,.5,'plastic');for(const dz of [-.25,.25])box(x,y+.08,4+dz,.8,.16,.025,'plastic');}
 label('КОРЗИНЫ','ПОСЛЕ ПОКУПОК ВЕРНИТЕ НА МЕСТО',-43,1.6,4.3,2.1);
 for(const [x,z]of [[-43,-5],[-35,-5],[-43,-12]]){
  box(x,.12,z,3,.24,2,'wood',true,'retail pallet display');for(let i=0;i<12;i++)stock.place(i%3===0?'bottle':i%3===1?'packet':'milk',x+(i%4-1.5)*.57,.24,z+(Math.floor(i/4)-1)*.49,1.6,0,i);
  label('ОПТОВАЯ УПАКОВКА','ТОВАРЫ ПОВСЕДНЕВНОГО СПРОСА',x,1.6,z-1.05,2);
 }
 // Sidewall stock, endcap prices and a few supported fallen products at actual damaged displays.
 for(const x of [-24,-12,12,24])for(const z of [-3.95,-19.95,-32.05]){
  box(x,1,z,2.4,.12,.1,'steel');label('ОТ 39 ₽','ЦЕНА ЗА УПАКОВКУ',x,1.03,z+.065,.8);
 }
 for(const [x,z]of [[-23,-17],[-11,-32],[25,-17]]){stock.place('carton',x,0,z,.8,.24,3);stock.place('tin',x+.6,0,z+.2,1.2,.5,1);stock.place('packet',x-.5,0,z+.35,1,1.1,2);}
 // Workable checkout infrastructure: till drawer, poles, dividers, receipt rolls and impulse racks.
 for(const [i,x]of [30,37,44].entries()){
  box(x-.45,1.35,-2,.85,.13,.6,'dark');box(x-.45,1.44,-2,.8,.06,.55,'steel');
  for(let k=0;k<3;k++)box(x-.65+k*.2,1.481,-1.9,.13,.01,.15,'rubber');
  box(x-.45,1.38,-1.68,.12,.025,.025,'rubber');
  for(const z of [-.4,.8])box(x,1.35,z,1.4,.045,.06,'plastic');
  const roll=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,.09,12),p.material('cardboard','#e6e0cb'));roll.rotation.z=Math.PI/2;roll.position.set(x+.4,1.38,-1.4);root.add(roll);
  for(let k=0;k<4;k++)stock.place(k%2?'tin':'packet',x-.52+k*.35,1.28,.25,1,0,i+k);
  // Rack remains outside the clear player route used to reach the order cells on checkout 2.
  box(x+1.65,.7,-3.3,.55,1.4,.5,'dark',true,'checkout impulse rack');
  for(let y=.45;y<1.5;y+=.4)for(let k=0;k<2;k++)stock.place('batteries',x+1.5+k*.17,y,-3.02,1,0,k+i);
  box(x+1,1.85,-2,.035,1.7,.035,'steel');label(String(i+1).padStart(2,'0'),'КАССА',x+1,2.9,-2,.6);
 }
 // Warehouse logistics: leave stair approach x=-35,z=-34 and saw cage x=-30,z=-63 clear.
 for(const [i,x,z]of [[0,-49,-49],[1,-38,-61],[2,-34,-75],[3,-48,-86],[4,-21,-89],[5,-35,-91],[6,23,-88],[7,43,-83],[8,48,-90]])pallet(x,z,i,i%3===0?3:2);
 // Pallet jack: low fork tips, hydraulic pump, steering handle, wheels and tow label.
 box(-29,.12,-87,1.25,.12,2.2,'dark');for(const x of [-29.45,-28.55]){box(x,.18,-88,.28,.12,2.5,'steel');const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.14,12),mats.rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.18,-86.3);root.add(wheel);}
 box(-29,.55,-86.2,.24,.85,.24,'steel');box(-29,1.15,-86,.12,.75,.12,'dark');box(-29,1.55,-86,.65,.08,.08,'rubber');world.addBox(-29,.85,-86.4,1.4,1.7,1.2,'parked pallet jack');
 label('СКЛАД / Б','ПРИЁМКА → ХРАНЕНИЕ',-39,3.7,-80,3);
 // Packing station, wall-mounted paperwork and roll cages in receiving bays.
 for(const x of [-38,-34]){box(x,.95,-92,2.6,.12,1.1,'wood');for(const dx of [-1.1,1.1])box(x+dx,.45,-92,.07,.9,.9,'steel');stock.place('carton',x,.0,-90.7,.7,.12,3);stock.place('packet',x,1.02,-92,1,Math.PI/2,0);}
 for(const [x,z]of [[17,-83],[36,-89]]){
  box(x,.18,z,2,.16,1.7,'steel',true,'roll cage base');for(const dx of [-.96,.96])for(const dz of [-.78,.78])box(x+dx,1.3,z+dz,.045,2.3,.045,'steel');for(let y=.5;y<2.5;y+=.22)for(const dz of [-.8,.8])box(x,y,z+dz,2,.025,.025,'steel');
  for(let i=0;i<5;i++)stock.place('crate',x,(i*.3)+.28,z,.95,i%2*.15,i);
 }
 label('ДОК 02','НЕ ЗАГРОМОЖДАТЬ ЗОНУ ВОРОТ',0,6.65,-95.72,4.5);
 for(const x of [-44,-25,25,44])label('ЗОНА РАЗГРУЗКИ','ПАЛЛЕТЫ / ВОЗВРАТ ТАРЫ',x,2.5,-95.75,2.2);
 // Freezer racks: distinguish trays, crates and sealed cartons; add drains/compressor detail.
 for(const x of [21,31,39,49])for(let i=0;i<6;i++){
  stock.place(x<35?'tray':'crate',x,1.85,-70+i*1.65,.95,Math.PI/2,i);
  stock.place(x<35?'tray':'milk',x-.25,1.15,-70+i*1.65,1.1,Math.PI/2,i);
 }
 // Order bag has an actual low refrigerated service trolley underneath it.
 box(43.5,.25,-69,.85,.5,.75,'steel',true,'cold chain bag trolley');
 for(const z of [-41,-60,-73]){box(34.7,3.9,z,.15,.15,3,'steel');box(50.7,3.9,z,.15,.15,3,'steel');}
 for(const x of [24,44]){box(x,.035,-73.8,2,.05,.45,'dark');for(let i=0;i<15;i++)box(x-.9+i*.13,.065,-73.8,.025,.015,.42,'steel');for(const dx of [-.75,.75])for(let k=0;k<5;k++)box(x+dx,4.4,-72.38,.045,.5,.02,'dark');}
 label('ХОЛОДОВАЯ ЦЕПЬ','+2 °C / ДВЕРИ ДЕРЖАТЬ ЗАКРЫТЫМИ',26.5,3.2,-36.8,2.5);
 label('МОРОЗИЛЬНАЯ','−18 °C / ТЕРМОСУМКИ',43.5,3.2,-36.8,2.5);
 // Technical room: services follow the walls, never across the generator/repair standing space.
 for(const x of [-50.7,-48.9]){box(x,1.3,-29.5,1.15,2.6,.45,'steel',true,'service electrical cabinet');for(let y=.35;y<2.4;y+=.25)box(x,y,-29.25,.8,.025,.015,'dark');label('400 V','ОПАСНО',x,1.9,-29.22,.55);}
 for(const y of [2.9,3.2]){box(-44,y,-29.65,14,.075,.075,'steel');for(const x of [-49,-43,-38])box(x,y,-29.55,.1,.13,.12,'dark');}
 box(-38,.35,-21,.75,.7,.7,'wood',true,'tool supply crate');
 // Side-mounted maintenance cabinet is the existing repair target, with a real accessible face.
 box(-42.2,1.1,-22,.6,.16,.16,'steel');box(-41.6,1.1,-22,.9,.85,.55,'dark',true,'generator maintenance cabinet');box(-41.135,1.2,-22,.025,.5,.43,'steel');label('РЕМОНТ','УДЕРЖИВАТЬ E',-41.115,1.2,-22,.4,Math.PI/2);
 // Fuse tray sits on the existing bench; tools have recognisable handles/jaws, not pickup prompts.
 box(-46,1.075,-28,.45,.025,.3,'dark');for(const x of [-44.2,-43.8]){box(x,1.09,-28,.045,.04,.35,'steel');box(x,1.1,-27.83,.075,.045,.16,'plastic');}
 label('ЭЛЕКТРОПИТАНИЕ','КЛЮЧ → ПРЕДОХРАНИТЕЛЬ → ДИЗЕЛЬ',-35.74,2.95,-22,2,Math.PI/2);
 // Wayfinding, conduit and wall damage give transitions a functional identity without floor GPS.
 for(const [x,z,text]of [[-47,-34,'СКЛАД'],[16,-33,'ХОЛОДИЛЬНЫЕ КАМЕРЫ'],[-7,-79,'ПРИЁМКА']] as const)label(text,'СЛУЖЕБНЫЙ ПРОХОД',x,3,z,2.5);
 for(const x of [-50.9,50.9])for(let z=-8;z> -93;z-=14){box(x,4.5,z,.12,.4,8,'dark');box(x,3.4,z,.09,.06,8,'steel');}
 // Lower speaker junctions correspond exactly to the player's interaction, with a cable to the PA horn.
 for(const [x,z]of [[-10,-8],[10,-70]]){box(x,2.8,z,.075,5.6,.075,'steel',true,'speaker conduit support');box(x,1.4,z,.35,.32,.22,'dark');label('PA','ПОДКЛЮЧЕНИЕ',x,1.4,z+.12,.27);}
 box(-27,4.05,-55,.75,.1,.5,'wood');
 // Upper cover is multiple strapped cases with visible deck support, not a single giant cube.
 for(const z of [-63,-75])for(const dz of [-.4,.4]){let y=4.2;for(let i=0;i<3;i++){stock.place('carton',-15.8,y,z+dz,1,Math.PI/2,1);y+=.62;}}
 for(let z=-58;z> -81;z-=3)box(-16.36,4.16,z,.16,.16,2.8,'dark');
 label('МОСТКИ / 4 м','ОСТОРОЖНО · НЕ СБРАСЫВАТЬ ГРУЗ',-35,2.1,-33,2.4);
 // Visible gate controls: upper release behind pallet, ground connector beside the delivered battery.
 box(-3.3,4.85,-84,.35,1.7,.1,'steel');box(-3.3,5.15,-83.88,.7,.6,.16,'dark');label('ПУЛЬТ ДОКА','ДОСТУП ЗАКРЫТ ПАЛЛЕТОЙ',-3.3,5.15,-83.78,.64);
 box(-5.3,1.4,-95.7,1.1,1.2,.18,'dark');label('ПИТАНИЕ ВОРОТ','48 V / ПОДКЛЮЧИТЬ АКБ',-5.3,1.55,-95.59,1);
 box(-5.3,.18,-94.8,1.2,.36,.8,'steel',true,'gate battery plinth');
 // Courier staging table supports the heavy battery before loading.
 box(10,.7,-43,1.15,.12,.8,'steel');for(const x of [9.5,10.5])box(x,.35,-43,.06,.7,.7,'steel');
 b.flush(true);
 return {stockCounts:stock.counts};
}
