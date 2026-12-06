import * as THREE from 'three';
import {StoreMaterials} from './StoreMaterials';

export type StockKind='carton'|'tin'|'jar'|'bottle'|'packet'|'milk'|'crate'|'tray'|'batteries';
export type ItemKind=StockKind|'diesel'|'fuel'|'fuse'|'plan'|'key'|'bag'|'cans'|'tag'|'battery'|'card';
interface Part {geometry:THREE.BufferGeometry;material:THREE.Material;matrix:THREE.Matrix4}
const COLOURS=['#667c48','#aa7049','#638387','#a48b42'];

/** Shared composite models. Interactive objects and shelf stock use the SAME catalogue;
 * static copies are instanced by geometry/material, not thousands of independent draw calls. */
export class StoreModels {
 private geometry=new Map<string,THREE.BufferGeometry>();
 private templates=new Map<string,Part[]>();
 private batches=new Map<string,{geometry:THREE.BufferGeometry;material:THREE.Material;matrices:THREE.Matrix4[]}>();
 readonly counts:Partial<Record<ItemKind,number>>={};
 constructor(readonly p:StoreMaterials){}
 private geo(kind:string){
  if(!this.geometry.has(kind)){
   let g:THREE.BufferGeometry;
   if(kind==='cylinder')g=new THREE.CylinderGeometry(.5,.5,1,12);
   else if(kind==='sphere')g=new THREE.SphereGeometry(.5,10,7);
   else if(kind==='ring')g=new THREE.TorusGeometry(.5,.055,5,16);
   else if(kind==='plane')g=new THREE.PlaneGeometry(1,1);
   else if(kind==='gable'){const s=new THREE.Shape();s.moveTo(-.5,0);s.lineTo(.5,0);s.lineTo(0,.45);s.closePath();g=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});g.translate(0,0,-.5);}
   else g=new THREE.BoxGeometry(1,1,1);
   this.geometry.set(kind,g);
  }return this.geometry.get(kind)!;
 }
 private template(kind:ItemKind,variant:number){
  const v=((variant%4)+4)%4,key=`${kind}:${v}`;if(this.templates.has(key))return this.templates.get(key)!;
  const parts:Part[]=[],p=this.p,steel=p.material('steel','#b1b8b3',.5),black=p.material('rubber','#3d433c'),paper=p.material('cardboard'),wood=p.material('wood','#c3b08d',.8),plastic=p.material('plastic',COLOURS[v]),silver=p.material('steel','#dadcd2',.4);
  const part=(geo:string,m:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0)=>{const o=new THREE.Object3D();o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(w,h,d);o.updateMatrix();parts.push({geometry:this.geo(geo),material:m,matrix:o.matrix.clone()});};
  const box=(m:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0)=>part('box',m,x,y,z,w,h,d,rx,ry,rz);
  const cylinder=(m:THREE.Material,x:number,y:number,z:number,r:number,h:number,rx=0,rz=0)=>part('cylinder',m,x,y,z,r*2,h,r*2,rx,0,rz);
  const label=(title:string,detail:string,x:number,y:number,z:number,w:number,h:number,yaw=0,color=COLOURS[v])=>part('plane',p.label(title,detail,color),x,y,z,w,h,1,0,yaw);
  const tin=(x:number,y:number,z:number,r=.085,h=.23)=>{cylinder(silver,x,y+h/2,z,r,h);cylinder(steel,x,y+.012,z,r*1.025,.018);cylinder(steel,x,y+h-.008,z,r*1.025,.018);label(['ГОРОШЕК','ФАСОЛЬ','ТУШЁНКА','КУКУРУЗА'][v],'ГОСТ · 400 г',x,y+h*.52,z+r+.001,r*1.8,h*.7);part('ring',steel,x,y+h+.002,z,.06,.035,.06,Math.PI/2);};
  if(kind==='carton'){
   const w=[.56,.42,.7,.46][v],h=[.38,.62,.32,.43][v],d=[.42,.38,.5,.55][v];
   box(paper,0,h/2,0,w,h,d);const tape=p.material('plastic','#b39c68');box(tape,0,h+.001,0,w*.16,.006,d);box(tape,0,h/2,d/2+.002,w*.16,h,.006);
   for(const x of [-w/2+.006,w/2-.006])box(p.material('cardboard','#7e6d4f'),x,h/2,d/2+.004,.009,h,.006);
   label(['КРУПА / РИС','ЧАЙ ЧЁРНЫЙ','КОНСЕРВЫ','БЫТОВАЯ ХИМИЯ'][v],['12 × 900 г','24 упаковки','6 × 400 г','ХРАНИТЬ СУХИМ'][v],0,h*.52,d/2+.008,w*.72,h*.56);
   if(v===3){box(paper,-w*.27,h+.045,0,w*.48,.014,d,0,0,.22);box(paper,w*.27,h+.04,0,w*.48,.014,d,0,0,-.18);}
   if(v===2)for(const x of [-w*.28,w*.28])box(p.material('rubber','#4b5548'),x,h/2,d/2+.013,.016,h,.007);
  }else if(kind==='tin'){tin(0,0,0);}
  else if(kind==='jar'){
   const glass=p.material('plastic',['#526747','#7a573d','#755c43','#7c824a'][v]);cylinder(glass,0,.13,0,.087,.26);part('sphere',glass,0,.25,0,.16,.09,.16);cylinder(plastic,0,.302,0,.076,.034);label('ОВОЩИ','СОЛЕНЬЯ · 720 мл',0,.14,.087,.145,.125);
  }else if(kind==='bottle'){
   cylinder(plastic,0,.17,0,.065,.31);part('sphere',plastic,0,.32,0,.13,.13,.13);cylinder(plastic,0,.385,0,.025,.09);cylinder(black,0,.435,0,.029,.022);for(let y=.055;y<.3;y+=.045)cylinder(p.material('plastic','#b5bd9a'),0,y,0,.066,.008);label(['МАСЛО','ВОДА','СРЕДСТВО','СОК'][v],'1 Л',0,.21,.068,.105,.13);
  }else if(kind==='packet'){
   part('sphere',plastic,0,.16,0,.25,.31,.12);box(plastic,0,.303,0,.23,.012,.035);box(plastic,0,.015,0,.23,.012,.035);label(['МАКАРОНЫ','ПЕЧЕНЬЕ','КРУПА','КОФЕ'][v],'500 г',0,.17,.061,.18,.18);
  }else if(kind==='milk'){
   box(p.material('plastic','#e0ded0'),0,.15,0,.15,.3,.15);part('gable',plastic,0,.3,0,.15,.16,.15);box(plastic,0,.38,0,.016,.03,.15);label('МОЛОКО','1 Л · 3,2%',0,.16,.077,.135,.22);
  }else if(kind==='crate'){
   box(plastic,0,.025,0,.58,.05,.4);for(const side of [-1,1]){box(plastic,0,.23,side*.2,.62,.045,.035);box(plastic,side*.29,.23,0,.035,.045,.4);for(let i=-2;i<=2;i++)box(plastic,i*.12,.13,side*.2,.025,.2,.028);for(let i=-1;i<=1;i++)box(plastic,side*.29,.13,i*.16,.028,.2,.025);}
   for(let i=0;i<6;i++)part('sphere',p.material('plastic',v%2?'#b5a45d':'#7f9160'),(i%3-1)*.16,.13,(Math.floor(i/3)-.5)*.17,.14,.14,.14);
  }else if(kind==='tray'){
   box(p.material('plastic','#d3d9c9'),0,.022,0,.32,.044,.23);for(const x of [-.16,.16])box(plastic,x,.047,0,.012,.045,.23);for(const z of [-.115,.115])box(plastic,0,.047,z,.32,.045,.012);for(const x of [-.07,.07])part('sphere',p.material('meat','#b28777'),x,.07,0,.13,.075,.16);label('ОХЛАЖДЁННОЕ','ХРАНИТЬ ПРИ +2°',0,.05,.123,.25,.07);
  }else if(kind==='batteries'){
   const card=p.material('cardboard','#e5c44d');box(card,0,.11,0,.17,.22,.009);label('AA / LR6','ЩЕЛОЧНЫЕ · 4 ШТ',0,.178,.007,.16,.065,0,'#4e5a31');
   for(let i=0;i<4;i++){const x=(i-1.5)*.033;cylinder(silver,x,.081,.021,.014,.085);cylinder(black,x,.1,.021,.0142,.047);cylinder(silver,x,.126,.021,.005,.006);}
   box(p.material('plastic','#aab5a2'),0,.024,.025,.15,.008,.04);
  }else if(kind==='diesel'||kind==='fuel'){
   const can=p.material('plastic',kind==='diesel'?'#c4a34a':'#ad5639');box(can,0,.25,0,.39,.5,.25);box(can,0,.035,0,.42,.045,.27);box(can,0,.48,0,.4,.045,.255);
   for(const side of [-1,1]){box(can,side*.075,.565,0,.035,.15,.075);box(can,side*.13,.25,.13,.025,.38,.015,0,0,side*.35);}box(can,0,.63,0,.185,.035,.075);cylinder(black,.12,.535,0,.045,.042);
   label(kind==='diesel'?'ДИЗЕЛЬ':'БЕНЗИН',kind==='diesel'?'ДЛЯ ГЕНЕРАТОРА · 20 Л':'ДЛЯ БЕНЗОПИЛЫ · 5 Л',0,.28,.136,.31,.21,0,kind==='diesel'?'#665224':'#783c2d');
  }else if(kind==='fuse'){
   cylinder(p.material('plastic','#e1ddc8'),0,.035,0,.029,.16,0,Math.PI/2);for(const x of [-.07,.07])cylinder(silver,x,.035,0,.032,.037,0,Math.PI/2);label('16 А','ПРЕДОХРАНИТЕЛЬ',0,.038,.033,.09,.032);
  }else if(kind==='plan'){
   box(wood,0,.012,0,.8,.024,.55);part('plane',p.label('СХЕМА МАГАЗИНА','ЗАЛ · СКЛАД · ПРИЁМКА','#4e6d57'),0,.025,0,.77,.52,1,-Math.PI/2);for(const x of [-.2,0,.2])box(black,x,.027,0,.006,.002,.3);
  }else if(kind==='key'){
   part('ring',p.material('steel','#d8c27c'),0,.014,0,.09,.09,.09,Math.PI/2);box(p.material('steel','#d8c27c'),0,.014,.085,.018,.022,.12);box(steel,.017,.014,.12,.025,.022,.015);box(p.material('plastic','#7a9e95'),0,.016,-.035,.085,.025,.055);
  }else if(kind==='card'){
   box(p.material('plastic','#b8d0be'),0,.004,0,.095,.008,.06);box(black,0,.009,-.012,.09,.002,.012);part('plane',p.label('ДОСТУП','СЛУЖЕБНАЯ КАРТА'),0,.01,.006,.086,.038,1,-Math.PI/2);box(p.material('plastic','#c0844d'),0,.006,-.09,.018,.006,.13);
  }else if(kind==='bag'){
   const cloth=p.material('rubber','#758e92');box(cloth,0,.22,0,.6,.44,.42);box(p.material('plastic','#a4b9b5'),0,.445,0,.61,.035,.43);for(const x of [-.285,.285])box(silver,x,.22,.217,.012,.4,.01);box(black,0,.4,.22,.58,.018,.01);
   for(const x of [-.16,.16]){box(black,x,.43,0,.035,.08,.04);part('ring',black,x,.52,0,.18,.22,.065,0,Math.PI/2);}label('ТЕРМОСУМКА','ХОЛОДОВАЯ ЦЕПЬ',0,.23,.224,.38,.18);
  }else if(kind==='cans'){
   box(wood,0,.035,0,.63,.07,.42);for(const side of [-1,1]){box(wood,0,.12,side*.21,.65,.18,.025);box(wood,side*.315,.12,0,.025,.18,.42);}
   for(let i=0;i<6;i++)tin((i%3-1)*.19,.07,(Math.floor(i/3)-.5)*.19);label('ЗАКАЗ / КОНСЕРВЫ','6 × 400 г',0,.12,.226,.42,.12);
  }else if(kind==='tag'){
   cylinder(steel,0,.015,0,.1,.03);cylinder(steel,0,.33,0,.012,.64);box(p.material('plastic','#dcc144'),0,.73,0,.28,.18,.012);label('17.','ОСОБЫЙ ЦЕННИК',0,.73,.009,.255,.15,0,'#99842d');
  }else if(kind==='battery'){
   const body=p.material('rubber','#4e5d59'),lid=p.material('plastic','#777e69'),red=p.material('plastic','#b65a43');
   box(body,0,.242,0,.82,.464,.52);box(black,0,.025,0,.86,.05,.56);box(lid,0,.486,0,.86,.035,.56);
   for(let x=-.34;x<.4;x+=.17)for(const z of [-.266,.266])box(body,x,.24,z,.026,.4,.02);
   for(const x of [-.36,.36])for(const z of [-.21,.21])cylinder(steel,x,.511,z,.012,.012);
   for(const [x,m]of [[-.25,red],[.25,black]] as const){cylinder(m,x,.525,0,.047,.045);cylinder(p.material('steel','#c8ab76'),x,.559,0,.022,.04);box(m,x,.515,.11,.1,.012,.12);}
   for(const x of [-.36,.36]){box(steel,x,.53,0,.025,.055,.23);box(black,x,.57,0,.04,.035,.17);}
   label('ТЯГОВЫЙ АКБ','48 V · 180 А·ч · 86 кг',0,.3,.278,.62,.19,0,'#4b5a52');label('ОСТОРОЖНО','КИСЛОТА · НЕ НАКЛОНЯТЬ',0,.13,.278,.43,.095,0,'#a18a39');
  }
  this.templates.set(key,parts);return parts;
 }
 model(kind:ItemKind,variant=0){
  const g=new THREE.Group();g.name=`Store model / ${kind} / ${variant}`;g.userData.stockKind=kind;
  for(const part of this.template(kind,variant)){const mesh=new THREE.Mesh(part.geometry,part.material);mesh.matrix.copy(part.matrix);mesh.matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);mesh.receiveShadow=true;g.add(mesh);}
  const bounds=new THREE.Box3().setFromObject(g);g.userData.height=bounds.max.y;g.userData.width=bounds.max.x-bounds.min.x;g.userData.depth=bounds.max.z-bounds.min.z;return g;
 }
 place(kind:ItemKind,x:number,y:number,z:number,scale=1,yaw=0,variant=0){
  const o=new THREE.Object3D();o.position.set(x,y,z);o.rotation.y=yaw;o.scale.setScalar(scale);o.updateMatrix();
  for(const part of this.template(kind,variant)){
   const key=`${part.geometry.uuid}/${part.material.uuid}`;if(!this.batches.has(key))this.batches.set(key,{geometry:part.geometry,material:part.material,matrices:[]});this.batches.get(key)!.matrices.push(o.matrix.clone().multiply(part.matrix));
  }this.counts[kind]=(this.counts[kind]??0)+1;
 }
 flush(root:THREE.Object3D){for(const {geometry,material,matrices}of this.batches.values()){const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);mesh.name=`Store stock / ${material.name}`;matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);}this.batches.clear();root.userData.stockCounts={...this.counts};}
}
