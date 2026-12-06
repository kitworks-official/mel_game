import {COMPANION_MELEE} from '../campaign/CompanionBehaviour';
import type {Vec3} from '../collision';
import {ravineArena} from './RavineGeometry';
import {fogHealth,FOG_CONFIG} from './FogConfig';
import {sweptPlayerHit} from './FogHitGeometry';
import {FOG_PROFILES,profileFor,chooseFogAttack,ATTACK_TIMING,FogAttackDirector,type FogAttack} from './FogTactics';
import { CombatVFX } from './CombatVFX';
import { ForestPalette } from './ForestMaterials';
import { boxPart } from './ForestModels';
import * as THREE from 'three';
import { CollisionWorld } from '../collision';
import { ASSETS } from '../assets';
import { FOREST_CONFIG as C, type EnemySave, type ForestSave, ForestQuest } from './ForestState';
interface Projectile { mesh: THREE.Mesh; origin: THREE.Vector3; target: THREE.Vector3; t: number; owner: EnemySave; suspended: boolean; reflected: boolean; hold: number }
/** Explicit melee/reflection/ally hits only. Light and mere proximity never deal damage. */
export class FogCombat {
  readonly vfx:CombatVFX;
  private elevation(e:EnemySave){return Number.isFinite(e.y)?e.y!:0;}
  private distraction:THREE.Vector3|null=null;
  /** Auditory memory, not wall vision; combat hit tests always keep the real player camera. */
  attractNoise(point:THREE.Vector3,radius=24){for(const e of this.s.enemies){if(e.hp<=0||Math.hypot(e.x-point.x,e.z-point.z)>radius)continue;let m=this.memory.get(e.id);if(!m){m={home:new THREE.Vector3(e.x,this.elevation(e),e.z),last:point.clone(),age:0,seen:true};this.memory.set(e.id,m);}m.last.copy(point);m.age=0;m.seen=true;}}
  distractAt(point:THREE.Vector3|null){this.distraction=point;if(point)this.attractNoise(point,30);}
  private lastCamera?:THREE.Vector3;private sampleCamera=new THREE.PerspectiveCamera();private pursuitCamera=new THREE.PerspectiveCamera();
  private poise=new Map<string,number>();private memory=new Map<string,{home:THREE.Vector3;last:THREE.Vector3;age:number;seen:boolean}>();
  private visuals = new Map<string, THREE.Group>();
  readonly props: THREE.Mesh[] = [];
  readonly projectiles: Projectile[] = [];
  private lifting = new Map<string,{mesh:THREE.Mesh; origin:THREE.Vector3}>();
  readonly director=new FogAttackDirector();
  private tactics=new Map<string,{kind:FogAttack;t:number;fired:number;hit:boolean;stun:number;rest:number}>();
  strikeWorld:(camera:THREE.Camera)=>boolean=()=>false;
  spendEnergy:(n:number)=>boolean=()=>true;
  private arc=new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:25},()=>new THREE.Vector3())),new THREE.LineDashedMaterial({color:'#b3c5b2',dashSize:.2,gapSize:.2,transparent:true,opacity:.55}));
  private sector=new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:19},()=>new THREE.Vector3())),new THREE.LineBasicMaterial({color:'#d9ab72',transparent:true,opacity:.7}));
  private marker=new THREE.Mesh(new THREE.RingGeometry(.55,.65,24),new THREE.MeshBasicMaterial({color:'#dcad80',transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false}));
  private cooldown=0;
  private swing=0;
  private swingPending=false;
  private aimCamera?: THREE.Camera;
  private fogTexture = new THREE.TextureLoader().load(ASSETS.fog);
  readonly weapon = new THREE.Group();
  feedback = '';
  feedbackTime=0;
  readonly ready: Promise<void>;
  private barMaterial = new THREE.MeshStandardMaterial({color:'#8a9593',metalness:.8,roughness:.42});
  constructor(readonly scene:THREE.Scene, readonly world:CollisionWorld, readonly s:ForestSave, readonly quest:ForestQuest, readonly hitPlayer:(n:number)=>void,readonly impactSound:()=>void=()=>{},palette=new ForestPalette()) {
    this.vfx=new CombatVFX(scene);this.marker.rotation.x=-Math.PI/2;this.marker.visible=false;scene.add(this.marker,this.sector,this.arc);this.sector.visible=this.arc.visible=false;
    this.barMaterial=palette.material('metal',.3,'#b7beb5');
    this.fogTexture.colorSpace=THREE.SRGBColorSpace;
    this.ready=Promise.resolve();
    const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.65,8),this.barMaterial);shaft.position.y=.2;this.weapon.add(shaft);
    const hook=new THREE.Mesh(new THREE.TorusGeometry(.1,.025,6,10,Math.PI*.85),this.barMaterial);hook.position.set(.08,.53,0);hook.rotation.z=.2;this.weapon.add(hook);
    const tip=new THREE.Mesh(new THREE.BoxGeometry(.07,.04,.06),this.barMaterial);tip.position.set(.16,.53,0);this.weapon.add(tip);
    for(const y of [-.1,.05,.2])boxPart(this.weapon,0,y,0,.06,.014,.06,palette.material('rust',.25));
    this.weapon.name='Монтировка / first person';this.weapon.frustumCulled=false;scene.add(this.weapon);
    // Real visible medium-size props in encounter areas. Each throw lifts one of these.
    for(const [cx,cz] of [[-82,-69],[113,-64],[-20,-4],[-40,-39],[34,-32],[0,-70],[51,-29],[-14,17]]) for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,mesh=new THREE.Mesh(new THREE.BoxGeometry(.55,.5,.6),palette.material(i%2?'metal':'wood',.6));
      for(const x of [-.22,.22])boxPart(mesh,x,0,0,.035,.51,.61,palette.material('rust',.7));
      const px=cx+Math.cos(angle)*(cx===113?4:7),pz=cz+Math.sin(angle)*(cx===113?5:7),floor=world.surfaceHeight(px,pz,.3);if(!Number.isFinite(floor)||!world.canOccupy({x:px,y:floor,z:pz},.4,.6))continue;mesh.position.set(px,floor+.25,pz);mesh.userData.home=mesh.position.clone();scene.add(mesh);this.props.push(mesh);
    }
  }
  spawn(id:string,x:number,z:number,y?:number) {
    if(!this.s.crowbar||this.s.enemies.some(e=>e.id===id))return;
    this.s.enemies.push({id,x,z,...(y===undefined?{}:{y}),hp:fogHealth(id),timer:0,attack:0,aim:[x,1,z]});
  }
  attack(camera:THREE.Camera) {
    if(!this.s.crowbar||!this.s.equipped||this.cooldown>0)return false;
    if(!this.spendEnergy(this.s.secrets.includes('reward-grip')?6:8)){this.message('Недостаточно выносливости');return false;}
    this.cooldown=C.attackCooldown;this.swing=.38;this.swingPending=true;this.aimCamera=camera;return true;
  }
  private strike(camera:THREE.Camera) {
    const direction=new THREE.Vector3();camera.getWorldDirection(direction);
    const ray=new THREE.Ray(camera.position.clone(),direction);
    if(this.strikeWorld(camera))return;
    const reflected=this.projectiles.find(p=>p.suspended&&camera.position.distanceTo(p.mesh.position)<C.attackReach&&ray.distanceToPoint(p.mesh.position)<.8&&p.mesh.position.clone().sub(camera.position).dot(direction)>0&&this.world.hasLineOfSight(camera.position,p.mesh.position));
    if(reflected){this.impactSound();this.vfx.burst(reflected.mesh.position,'hit');reflected.suspended=false;reflected.reflected=true;reflected.origin.copy(reflected.mesh.position);reflected.target.set(reflected.owner.x,this.elevation(reflected.owner)+1.3,reflected.owner.z);reflected.t=0;this.message('Отражено · один удар монтировки');return;}
    const target=this.s.enemies.filter(e=>e.hp>0).map(e=>({e,p:new THREE.Vector3(e.x,this.elevation(e)+1.4,e.z)})).filter(({p})=>camera.position.distanceTo(p)<C.attackReach&&ray.distanceToPoint(p)<.9&&p.clone().sub(camera.position).dot(direction)>0&&this.world.hasLineOfSight(camera.position,p)).sort((a,b)=>camera.position.distanceTo(a.p)-camera.position.distanceTo(b.p))[0];
    if(target){this.impactSound();this.vfx.burst(target.p,'hit');const visual=this.visuals.get(target.e.id);if(visual)visual.userData.hit=.18;target.e.hp-=C.crowbarDamage;this.damageStagger(target.e,this.s.secrets.includes('reward-grip')?1.05:.65);this.message(target.e.hp<=0?'Фог рассеялся':'Попадание монтировкой');}
    else {const end=camera.position.clone().addScaledVector(direction,C.attackReach);if(!this.world.hasLineOfSight(camera.position,end)){this.impactSound();this.vfx.burst(end,'hit');}this.message('Взмах · цель вне досягаемости');}
  }
  private message(text:string){this.feedback=text;this.feedbackTime=1.5;}
  private visual(e:EnemySave){
    let root=this.visuals.get(e.id);if(root)return root;
    root=new THREE.Group();this.scene.add(root);this.visuals.set(e.id,root);
    const sprite=new THREE.Mesh(new THREE.PlaneGeometry(2.1,2.85),new THREE.MeshStandardMaterial({map:this.fogTexture,transparent:true,alphaTest:.1,side:THREE.DoubleSide,roughness:1,emissiveMap:this.fogTexture,emissive:'#7d9b8c',emissiveIntensity:.35,opacity:0}));sprite.position.y=1.5;root.add(sprite);
    for(const x of [-.28,.28]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.025,8,6),new THREE.MeshBasicMaterial({color:'#ff4f36'}));eye.position.set(x,2,.04);root.add(eye);const halo=this.vfx.halo('#ed7556',.32);halo.position.copy(eye.position);root.add(halo);}
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,1,6),new THREE.MeshBasicMaterial({color:'#ffb4a0',transparent:true,opacity:.8}));beam.name='laser';const sheath=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,1,8),new THREE.MeshBasicMaterial({color:'#f37f5e',transparent:true,opacity:.2,depthWrite:false,blending:THREE.AdditiveBlending}));beam.add(sheath);const twin=beam.clone();this.scene.add(twin);beam.userData.twin=twin;this.scene.add(beam);root.userData.beam=beam;
    return root;
  }
  companionStrike(from:Vec3,id:string){
    const e=this.s.enemies.find(e=>e.id===id);if(!e||!this.s.crowbar||e.hp<=0||Math.abs(this.elevation(e)-from.y)>.6||Math.hypot(e.x-from.x,e.z-from.z)>COMPANION_MELEE.range)return false;
    if(!this.world.hasLineOfSight({x:from.x,y:from.y+1.3,z:from.z},{x:e.x,y:this.elevation(e)+1.3,z:e.z}))return false;
    return this.petHelp(e,COMPANION_MELEE.damage,COMPANION_MELEE.stun);
  }
  petHelp(e:EnemySave,damage:number,stun:number){if(!this.s.crowbar||e.hp<=0)return false;e.hp=Math.max(0,e.hp-damage);this.damageStagger(e,stun);this.vfx.burst(new THREE.Vector3(e.x,this.elevation(e)+.8,e.z),'hit');return true;}
  private damageStagger(e:EnemySave,stun:number){if((this.poise.get(e.id)??0)>0)return;this.interrupt(e,stun);this.poise.set(e.id,FOG_CONFIG.poiseRecovery);}
  update(dt:number,camera:THREE.Camera,safe:boolean){
    if(!Number.isFinite(dt)||dt<0)return;
    const end=camera.position.clone(),start=this.lastCamera&&this.lastCamera.distanceTo(end)<10?this.lastCamera.clone():end.clone(),steps=Math.max(1,Math.ceil(Math.min(dt,.5)/FOG_CONFIG.fixedStep)),tick=Math.min(dt,.5)/steps;
    for(let i=1;i<=steps;i++){this.sampleCamera.position.lerpVectors(start,end,i/steps);this.sampleCamera.quaternion.copy(camera.quaternion);this.sampleCamera.updateMatrixWorld(true);this.step(tick,this.sampleCamera,safe);}
    this.lastCamera=end;
  }
  private step(dt:number,camera:THREE.Camera,safe:boolean) {
    for(const [id,time]of this.poise)this.poise.set(id,Math.max(0,time-dt));
    this.vfx.update(dt,camera);this.director.update(dt);this.marker.visible=false;this.sector.visible=this.arc.visible=false;
    this.cooldown=Math.max(0,this.cooldown-dt);this.swing=Math.max(0,this.swing-dt);this.feedbackTime-=dt;
    if(this.swingPending&&this.swing<.22&&this.aimCamera){this.swingPending=false;if(this.s.equipped&&this.s.crowbar)this.strike(this.aimCamera);}
    this.weapon.visible=this.s.equipped&&this.s.crowbar;
    camera.updateMatrixWorld();
    this.weapon.position.set(.36,-.42,-.65).applyMatrix4(camera.matrixWorld);this.weapon.quaternion.copy(camera.quaternion);this.weapon.rotateZ(-.25+Math.sin(this.swing/.38*Math.PI)*1.1);this.weapon.rotateX(.35);
    const activeEnemies=this.s.enemies.filter(e=>e.hp>0).sort((a,b)=>Math.hypot(a.x-camera.position.x,a.z-camera.position.z)-Math.hypot(b.x-camera.position.x,b.z-camera.position.z)).slice(0,3);
    const turn=activeEnemies.filter(e=>e.hp>0&&Math.hypot(camera.position.x-e.x,camera.position.z-e.z)<27&&this.world.hasLineOfSight({x:e.x,y:this.elevation(e)+1.8,z:e.z},camera.position)).filter(e=>{const a=this.tactics.get(e.id);return !a||(a.t<0&&a.stun<=dt&&a.rest<=dt);}).sort((a,b)=>a.attack-b.attack||a.id.localeCompare(b.id))[0];
    for(const e of this.s.enemies){
      const bounds=ravineArena(e.id);if(bounds){e.x=THREE.MathUtils.clamp(e.x,bounds.minX,bounds.maxX);e.z=THREE.MathUtils.clamp(e.z,bounds.minZ,bounds.maxZ);}
      const root=this.visual(e),beam=root.userData.beam as THREE.Mesh;root.visible=e.hp>0;beam.visible=false;(beam.userData.twin as THREE.Mesh).visible=false;const skin=(root.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;skin.opacity=THREE.MathUtils.damp(skin.opacity,e.hp>0?1:0,3,dt);root.userData.hit=Math.max(0,(root.userData.hit??0)-dt);skin.color.set(root.userData.hit>0?'#bfe1d1':'#ffffff');root.visible=e.hp>0||skin.opacity>.02;for(const child of root.children.slice(1))child.visible=e.hp>0;
      if(e.hp<=0){for(const p of [...this.projectiles])if(p.owner===e)this.finish(p);this.director.release(e.id);const lift=this.lifting.get(e.id);if(lift){lift.mesh.position.copy(lift.origin);const aura=lift.mesh.getObjectByName('telekinetic-field');if(aura)aura.visible=false;this.lifting.delete(e.id);}continue;}
      root.position.set(e.x,this.elevation(e),e.z);root.rotation.y=Math.atan2(camera.position.x-e.x,camera.position.z-e.z);
      const dist=Math.hypot(camera.position.x-e.x,camera.position.z-e.z);
      const distracted=this.distraction&&Math.hypot(e.x-this.distraction.x,e.z-this.distraction.z)<30;
      const los=!distracted&&dist<FOG_CONFIG.awareness&&this.world.hasLineOfSight(new THREE.Vector3(e.x,this.elevation(e)+1.8,e.z),camera.position);
      let memory=this.memory.get(e.id);if(!memory){memory={home:new THREE.Vector3(e.x,this.elevation(e),e.z),last:new THREE.Vector3(e.x,this.elevation(e)+1.64,e.z),age:99,seen:false};this.memory.set(e.id,memory);}if(los){memory.last.copy(camera.position);memory.age=0;memory.seen=true;}else memory.age+=dt;
      let ai=this.tactics.get(e.id);if(!ai){ai={kind:'charged',t:-1,fired:0,hit:false,stun:0,rest:0};this.tactics.set(e.id,ai);}
      ai.stun=Math.max(0,ai.stun-dt);ai.rest=Math.max(0,ai.rest-dt);
      if(safe||dist>34||!activeEnemies.includes(e)||!this.s.crowbar){this.interrupt(e,0);continue;}
      if(!los&&ai.t>=0){this.interrupt(e,.3);}
      if(ai.stun>0)continue;
      if(ai.t<0){
        if(memory.seen){const target=memory.age<FOG_CONFIG.forgetAfter&&memory.home.distanceTo(new THREE.Vector3(e.x,this.elevation(e),e.z))<FOG_CONFIG.maxLeash?memory.last:memory.home.clone().setY(this.elevation(e)+1.64);this.pursuitCamera.position.copy(target);this.move(e,this.pursuitCamera,dt,los);}
        e.timer+=dt;
        if(ai.rest<=0&&dist<27&&los&&turn===e&&this.director.claim(e.id)){
          ai.kind=chooseFogAttack(e.id,e.attack,this.availableProps(e,camera).length>0,!los,e.id==='first');
          if(ai.kind==='throw'&&!this.availableProps(e,camera).length)ai.kind='charged';
          ai.t=0;ai.fired=0;ai.hit=false;e.aim=[camera.position.x,camera.position.y-.2,camera.position.z];
          if(ai.kind==='scan')this.message('Сканирующий луч · уходите за край сектора');
        }
      }
      if(ai.t<0)continue;
      const timing=ATTACK_TIMING[ai.kind];ai.t+=dt;e.timer=ai.t;
      const from=new THREE.Vector3(e.x,this.elevation(e)+2,e.z),aim=new THREE.Vector3(...e.aim);
      root.children.slice(1).forEach(o=>o.scale.setScalar(ai!.t<timing.warning?1.5+Math.sin(ai!.t*12)*.25:1));
      if(ai.kind==='throw'){
        const count=e.id==='first'?1:(profileFor(e.id)==='thrower'||e.id.startsWith('wave-')?2:1);
        if(ai.fired<count){const begin=ai.fired===0?0:timing.warning,fireAt=ai.fired===0?timing.warning:timing.warning+1.05;this.liftProp(e,camera,Math.min(1,(ai.t-begin)/(fireAt-begin)));if(ai.t>=fireAt){this.throwProp(e,camera);ai.fired++;}}
      }else{
        const time=ai.t-timing.warning;
        if(ai.kind==='scan'){
          const offset=THREE.MathUtils.lerp(-.48,.48,Math.max(0,Math.min(1,time/timing.active)));
          aim.copy(from).add(new THREE.Vector3(...e.aim).sub(from).applyAxisAngle(new THREE.Vector3(0,1,0),offset));
        }
        let firing=false;
        if(ai.kind==='burst'){
          const pulse=Math.min(2,Math.max(0,Math.floor(time/.55)));
          firing=time>=0&&time-pulse*.55<.14;
          if(firing&&ai.fired<=pulse){this.fireLaser(e,from,aim,camera,ai,false);ai.fired=pulse+1;}
        }else if(ai.kind==='charged'){
          firing=time>=0&&time<timing.active;
          if(time>=0&&ai.fired===0){this.fireLaser(e,from,aim,camera,ai,false);ai.fired=1;}
        }else{firing=time>=0&&time<timing.active;if(firing)this.fireLaser(e,from,aim,camera,ai,true);}
        this.line(beam,from,aim,firing?.075:.012);
        if(ai.kind==='scan'&&time<0){this.showSector(from,new THREE.Vector3(...e.aim));}
      }
      if(ai.t>timing.warning+timing.active){ai.t=-1;ai.rest=e.id==='first'?2:1.1;e.timer=0;e.attack++;if(!this.projectiles.some(p=>p.owner===e))this.director.release(e.id);}
    }
    for(const p of [...this.projectiles]){
      if(!p.reflected){this.marker.position.set(p.target.x,.04,p.target.z);this.marker.visible=true;}
      if(p.suspended){p.hold-=dt;p.mesh.rotation.y+=dt;if(p.hold<=0)this.finish(p);continue;}
      const before=p.mesh.position.clone();p.t+=dt/(p.reflected?.45:1.5);p.mesh.position.lerpVectors(p.origin,p.target,Math.min(1,p.t));p.mesh.position.y+=Math.sin(Math.min(1,p.t)*Math.PI)*(p.reflected?.4:1.8);p.mesh.rotation.x+=dt*4;
      const bodyHit=!p.reflected&&!safe?sweptPlayerHit(before,p.mesh.position,camera.position,.3):null;
      const obstruction=this.world.segmentHit(before,p.mesh.position,.3);const coverFirst=obstruction&&(bodyHit===null||before.distanceTo(new THREE.Vector3(obstruction.x,obstruction.y,obstruction.z))<=before.distanceTo(p.mesh.position)*bodyHit);if(coverFirst&&obstruction){p.mesh.position.set(obstruction.x,obstruction.y,obstruction.z);this.finish(p);continue;}
      if(!p.reflected&&!safe&&this.quest.s?.effect?.type==='universal'&&p.mesh.position.distanceTo(camera.position)<3){this.quest.suspendObject();p.suspended=true;p.hold=8;this.message('Предмет завис · ударьте монтировкой');continue;}
      if(!p.reflected&&!safe&&bodyHit!==null){this.hitPlayer(this.quest.damage(C.projectileDamage,'object'));this.finish(p);}
      else if(p.t>=1){if(p.reflected&&p.owner.hp>0&&Math.hypot(p.owner.x-p.mesh.position.x,p.owner.z-p.mesh.position.z)<1.4){p.owner.hp-=C.crowbarDamage;this.damageStagger(p.owner,this.s.secrets.includes('reward-grip')?1.05:.65);this.message('Отражённый предмет попал в Фога');}this.finish(p);}
      else if(!this.world.hasLineOfSight(before,p.mesh.position))this.finish(p);
    }
  }
  private interrupt(e:EnemySave,stun:number){
    const ai=this.tactics.get(e.id);if(ai){ai.t=-1;ai.stun=Math.max(ai.stun,stun);ai.rest=.6;}
    const lift=this.lifting.get(e.id);if(lift){lift.mesh.position.copy(lift.origin);const aura=lift.mesh.getObjectByName('telekinetic-field');if(aura)aura.visible=false;this.lifting.delete(e.id);}
    if(!this.projectiles.some(p=>p.owner===e))this.director.release(e.id);e.timer=0;
  }
  private move(e:EnemySave,camera:THREE.Camera,dt:number,los:boolean){
    const cfg=e.id==='first'?{range:3.5,speed:.85}:FOG_PROFILES[profileFor(e.id)],delta=new THREE.Vector3(camera.position.x-e.x,0,camera.position.z-e.z),dist=delta.length();if(dist<.01)return;delta.normalize();
    const forward=!los||dist>cfg.range+1?1:dist<cfg.range-2?-.55:0;
    const side=e.id==='first'?0:Math.sin(e.attack+e.id.length)>.0?1:-1;
    for(const turn of [0,.8,-.8,1.5,-1.5]){const d=delta.clone().multiplyScalar(forward).add(new THREE.Vector3(-delta.z,0,delta.x).multiplyScalar(side*(los?.4:1))).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),turn).multiplyScalar(cfg.speed*dt);const p={x:e.x+d.x,y:this.elevation(e),z:e.z+d.z};if(e.y!==undefined){p.y=this.world.surfaceHeight(p.x,p.z,p.y+.19);if(Math.abs(p.y-this.elevation(e))>.3)continue;}if(Math.abs(p.x)<10&&Math.abs(p.z)<11)continue;if(this.s.enemies.some(f=>f!==e&&f.hp>0&&Math.hypot(f.x-p.x,f.z-p.z)<1.5))continue;const arena=ravineArena(e.id);if(arena&&(p.x<arena.minX||p.x>arena.maxX||p.z<arena.minZ||p.z>arena.maxZ))continue;if(this.world.canStand(p,.55,2.5)){e.x=p.x;e.z=p.z;if(e.y!==undefined)e.y=p.y;break;}}
  }
  private availableProps(e:EnemySave,camera:THREE.Camera){
    return this.props.filter(m=>Math.hypot(m.position.x-e.x,m.position.z-e.z)<23&&!this.projectiles.some(p=>p.mesh===m)&&![...this.lifting.values()].some(p=>p.mesh===m)&&this.world.hasLineOfSight(m.position.clone().setY(2.65),camera.position)).sort((a,b)=>a.position.distanceTo(camera.position)-b.position.distanceTo(camera.position));
  }
  private liftProp(e:EnemySave,camera:THREE.Camera,progress:number){
    let lift=this.lifting.get(e.id);if(!lift){const choices=this.availableProps(e,camera),mesh=choices[e.attack%Math.min(3,choices.length)];if(mesh){lift={mesh,origin:mesh.position.clone()};this.lifting.set(e.id,lift);}}
    if(!lift)return;lift.mesh.position.copy(lift.origin);lift.mesh.position.y+=progress*2.4;lift.mesh.rotation.z=Math.sin(progress*12)*.12;
    let aura=lift.mesh.getObjectByName('telekinetic-field');if(!aura){aura=new THREE.Mesh(new THREE.TorusGeometry(.46,.009,5,22),new THREE.MeshBasicMaterial({color:'#a6c1bd',transparent:true,opacity:.4,depthWrite:false}));aura.name='telekinetic-field';lift.mesh.add(aura);}aura.visible=true;aura.rotation.x=progress*4;
    this.marker.position.set(e.aim[0],.04,e.aim[2]);this.marker.visible=true;this.showArc(lift.mesh.position,new THREE.Vector3(e.aim[0],.3,e.aim[2]));
  }
  private showArc(from:THREE.Vector3,to:THREE.Vector3){
    const positions=this.arc.geometry.attributes.position as THREE.BufferAttribute;let count=25,previous=from.clone();
    for(let i=0;i<25;i++){const t=i/24,p=new THREE.Vector3().lerpVectors(from,to,t);p.y+=Math.sin(t*Math.PI)*1.8;const hit=i>0?this.world.segmentHit(previous,p,.3):null;if(hit){positions.setXYZ(i,hit.x,hit.y,hit.z);count=i+1;break;}positions.setXYZ(i,p.x,p.y,p.z);previous=p;}
    positions.needsUpdate=true;this.arc.geometry.setDrawRange(0,count);this.arc.geometry.computeBoundingSphere();this.arc.computeLineDistances();this.arc.visible=true;
  }
  private showSector(from:THREE.Vector3,aim:THREE.Vector3){
    const start=new THREE.Vector3(from.x,.035,from.z),d=aim.clone().sub(from);d.y=0;const distance=Math.min(30,d.length());d.normalize().multiplyScalar(distance);
    const points=[start];for(let i=0;i<=16;i++)points.push(start.clone().add(d.clone().applyAxisAngle(new THREE.Vector3(0,1,0),-.48+i*.96/16)));points.push(start);
    const positions=this.sector.geometry.attributes.position as THREE.BufferAttribute;points.forEach((p,i)=>positions.setXYZ(i,p.x,p.y,p.z));positions.needsUpdate=true;this.sector.geometry.computeBoundingSphere();this.sector.visible=true;
  }
  private fireLaser(_e:EnemySave,from:THREE.Vector3,to:THREE.Vector3,camera:THREE.Camera,ai:{hit:boolean;kind?:FogAttack},once:boolean){
    const end=from.clone().add(to.clone().sub(from).normalize().multiplyScalar(Math.min(34,from.distanceTo(to)+12))),surface=this.world.segmentHit(from,end);if(surface)end.set(surface.x,surface.y,surface.z);
    if((!once||!ai.hit)&&sweptPlayerHit(from,end,camera.position,.055)!==null){this.hitPlayer(this.quest.damage(ai.kind==='burst'?C.laserDamage*.5:C.laserDamage,'laser'));ai.hit=true;}
    if(!once)this.vfx.burst(end,'laser');
  }
  private line(beam:THREE.Mesh,a:THREE.Vector3,b:THREE.Vector3,r:number){
    b=a.clone().add(b.clone().sub(a).normalize().multiplyScalar(Math.min(34,a.distanceTo(b)+12)));
    const hit=this.world.segmentHit(a,b);if(hit)b=new THREE.Vector3(hit.x,hit.y,hit.z);
    const d=b.clone().sub(a),side=new THREE.Vector3(d.z,0,-d.x).normalize().multiplyScalar(.23);
    for(const [mesh,sign] of [[beam,-1],[beam.userData.twin,1]] as [THREE.Mesh,number][]){const from=a.clone().addScaledVector(side,sign),delta=b.clone().sub(from);mesh.visible=true;mesh.position.copy(from).add(b).multiplyScalar(.5);mesh.scale.set(r/.055,delta.length(),r/.055);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());}
  }
  private throwProp(e:EnemySave,_camera:THREE.Camera){
    const lift=this.lifting.get(e.id);if(!lift)return;this.lifting.delete(e.id);const mesh=lift.mesh;
    const origin=mesh.position.clone();const target=new THREE.Vector3(e.aim[0],.3,e.aim[2]);
    this.projectiles.push({mesh,origin,target,t:0,owner:e,suspended:false,reflected:false,hold:0});
  }
  private finish(p:Projectile){this.vfx.burst(p.mesh.position,'dust');const aura=p.mesh.getObjectByName('telekinetic-field');if(aura)aura.visible=false;const floor=this.world.surfaceHeight(p.mesh.position.x,p.mesh.position.z,.3);if(Number.isFinite(floor))p.mesh.position.y=floor+.25;else p.mesh.position.copy(p.mesh.userData.home??p.origin);p.mesh.rotation.set(0,0,0);this.projectiles.splice(this.projectiles.indexOf(p),1);if(!this.projectiles.some(other=>other.owner===p.owner)&&(this.tactics.get(p.owner.id)?.t??-1)<0)this.director.release(p.owner.id);}
  resetTransient(){this.lastCamera=undefined;this.poise.clear();this.memory.clear();this.swingPending=false;this.swing=0;this.cooldown=.5;this.sector.visible=this.marker.visible=this.arc.visible=false;this.director.reset();this.tactics.clear();this.lifting.forEach(l=>{l.mesh.position.copy(l.origin);const aura=l.mesh.getObjectByName('telekinetic-field');if(aura)aura.visible=false;});this.lifting.clear();this.projectiles.forEach(p=>{const aura=p.mesh.getObjectByName('telekinetic-field');if(aura)aura.visible=false;p.mesh.position.copy(p.origin);p.mesh.position.y=.25;});this.projectiles.length=0;this.s.enemies.forEach(e=>e.timer=0);}
  dispose(){this.resetTransient();this.fogTexture.dispose();this.marker.geometry.dispose();(this.marker.material as THREE.Material).dispose();this.sector.geometry.dispose();(this.sector.material as THREE.Material).dispose();this.marker.removeFromParent();this.sector.removeFromParent();this.arc.geometry.dispose();(this.arc.material as THREE.Material).dispose();this.arc.removeFromParent();this.vfx.dispose();}
}
