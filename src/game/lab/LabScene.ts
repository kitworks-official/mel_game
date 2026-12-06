import { spiderBodyPoint } from "./LabSpiderVisuals";
import { polishLabRooms, labReflectionEnvironment } from "./LabVisualPolish";
import { LabGuidance, LAB_BRIEF, labInstruction } from "./LabGuidance";
import { LabPlasmaEffects, type PlasmaImpact } from "./LabPlasmaEffects";
import { cycleAvailableTool, availableLabTools } from "./LabWeaponCycle";
import {
  LabApparatus,
  DRAIN_POINTS,
  CAGE_STRIKE_POINT,
  drainSatisfied,
} from "./LabApparatus";
import { dressLab } from "./LabDressing";
import * as THREE from "three";
import { CollisionWorld } from "../collision";
import { FPSController } from "../FPSController";
import { Inventory } from "../Inventory";
import { PlayerStats } from "../PlayerStats";
import { AudioManager } from "../AudioManager";
import { VideoCharacter, ScriptedPath } from "../campaign/VideoCharacter";
import {
  CompanionAssist,
  CompanionLocomotion,
} from "../campaign/CompanionBehaviour";
import { CollisionNavigator } from "../campaign/CollisionNavigator";
import { DialogueSequence } from "../campaign/DialogueSequence";
import { InteractionTrigger } from "../campaign/InteractionTrigger";
import { Elevator } from "../campaign/Elevator";
import { ForestNavigation } from "../forest/ForestNavigation";
import { RabbitLocomotion } from "../forest/RabbitLocomotion";
import type { ForestSave, EnemySave } from "../forest/ForestState";
import { LabMaterials } from "./LabMaterials";
import { LabModels } from "./LabModels";
import { createLabLayout, LAB_ROOMS } from "./LabLayout";
import { LabSpiders } from "./LabSpiders";
import { PlasmaWeapon } from "./PlasmaWeapon";
import { LabFlight, beginFlightWave, clampTurret } from "./LabFlight";
import {
  advanceLabTracking,
  hasLab,
  labFlag,
  labTake,
  labDone,
  labQuests,
  readyShip,
  turnValve,
  type LabSave,
} from "./LabState";
import meetFile from "../../../assets/sounds/курьер_встреча_этаж3.wav";
import departFile from "../../../assets/sounds/курьер_вылет.wav";
import eyesFile from "../../../assets/sounds/курьер_фоги_в_иллюминаторе.wav";
import courierImage from "../../../assets/static/курьер.png";
import { FOREST_ASSETS, ASSETS } from "../assets";
const MEET = [
  "О, живые. А я уж думал, опять посылки с того света.",
  "Я отсюда выбраться давно хотел. Просто лететь было не на чём.",
  "Берите меня с собой. Я нетяжёлый. Ну, почти. С заказами тяжелее бывает.",
  "Пристёгиваться надо? А то я привык, что всё само довозится.",
];
export const LAB_NOTES = [
  "Журнал охраны. После смены пропуска остаются на посту. Шлюзы: I — сброс, подача, промывка. II — промывка, сброс, подача. III — подача, промывка, сброс.",
  "Лаборатория A. Перед извлечением криоядра открыть дренаж I и III, закрыть II. Не путать контур охлаждения со сливом.",
  "Лаборатория B. Резонатор продолжает работать автономно. Силовое поле снимается рубильником на дальней стороне. Обход — вдоль наружной стены.",
  "Лаборатория C. Клетку не открывать под напряжением. Механические скобы можно снять инструментом. За защитным экраном слышны удары.",
  "Ангар. Прототип не проходил сезонные испытания. Код технического люка: 7314. Навигационный модуль оставить на пульте; баллоны подключать по одному.",
];
interface Options {
  rabbit: THREE.Object3D;
  controller: FPSController;
  stats: PlayerStats;
  inventory: Inventory;
  audio: AudioManager;
  save: () => void;
  reducedMotion: boolean;
}
interface Prop {
  mesh: THREE.Object3D;
  id: string;
  pos: THREE.Vector3;
}
interface Anim {
  time: number;
  duration: number;
  update: (t: number) => void;
  done: () => void;
}
export class LabScene {
  readonly scene = new THREE.Scene();
  readonly world = new CollisionWorld();
  readonly materials = new LabMaterials();
  readonly models = new LabModels(this.materials);
  readonly layout;
  readonly arrival: Elevator;
  readonly navigation = new ForestNavigation(this.scene, this.world);
  readonly spiders: LabSpiders;
  readonly plasma: PlasmaWeapon;
  readonly flight: LabFlight;
  readonly plasmaEffects: LabPlasmaEffects;
  private switchDip = 0;
  private reloadMotion = 0;
  private lastCartridge = -1;
  readonly dialogue = new DialogueSequence();
  readonly ship: THREE.Group;
  readonly courier = new THREE.Group();
  readonly gun: THREE.Group;
  readonly displayGun: THREE.Group;
  readonly ready: Promise<void>;
  private triggers: InteractionTrigger[] = [];
  private props: Prop[] = [];
  private animations: Anim[] = [];
  private cores: THREE.Group[] = [];
  private cylinders: THREE.Group[] = [];
  private sockets: THREE.Group[] = [];
  private pumpLights: THREE.Mesh[] = [];
  private valveMeshes: THREE.Group[][] = [];
  private alarmLight: THREE.PointLight;
  private alarmSign: THREE.Mesh;
  private sparks: THREE.Points;
  private hatchDoor: THREE.Group;
  private hatchCollider: import("../collision").Collider;
  private cover: THREE.Group;
  readonly apparatus: LabApparatus;
  private field: THREE.Mesh;
  private stationCell: THREE.Group;
  private navModule: THREE.Group;
  private autoTarget: THREE.Group;
  private chargeTarget: THREE.Group;
  private ventHat: THREE.Mesh;
  private saw: THREE.Group;
  private crowbar: THREE.Group;
  private meeting = new Audio(meetFile);
  private departure = new Audio(departFile);
  private eyes = new Audio(eyesFile);
  private mediaConnected = false;
  private disconnects: (() => void)[] = [];
  private companionNav: CollisionNavigator;
  private petNav: CollisionNavigator;
  private petHop = new RabbitLocomotion();
  private courierPath?: ScriptedPath;
  private courierExitPath?: ScriptedPath;
  private roofDoors: {
    mesh: THREE.Mesh;
    collider: import("../collision").Collider;
    side: number;
  }[] = [];
  private druunBoarding?: ScriptedPath;
  private locomotion = new CompanionLocomotion();
  private assist = new CompanionAssist();
  private hop = new RabbitLocomotion();
  readonly guidance = new LabGuidance();
  private noticeText = "";
  private noticeTime = 0;
  private elapsed = 0;
  private held = false;
  private meleeCooldown = 0;
  private slowTime = 0;
  private initialized = false;
  private fireFlash = 0;
  private impactFlash = 0;
  private soundClock = 0;
  private weaponKick = 0;
  constructor(
    readonly s: LabSave,
    readonly forest: ForestSave,
    readonly companion: VideoCharacter,
    readonly o: Options,
  ) {
    const m = this.models,
      M = this.materials;
    this.plasmaEffects = new LabPlasmaEffects(this.scene);
    this.scene.name = "Этаж 03 / Научный комплекс";
    this.scene.background = new THREE.Color(0x03090d);
    this.scene.fog = new THREE.FogExp2(0x081317, 0.018);
    this.scene.environment = labReflectionEnvironment();
    this.scene.environmentIntensity = 0.65;
    this.scene.add(new THREE.HemisphereLight(0x93b4bc, 0x272c26, 0.65));
    this.layout = createLabLayout(this.scene, this.world, m);
    dressLab(this.scene, m, this.world);
    polishLabRooms(this.scene, m);
    for (const side of [-1, 1]) {
      const mesh = m.box(
          this.scene,
          side * 2.5,
          9.03,
          -179,
          5,
          0.18,
          22,
          M.steel,
        ),
        collider = this.world.addBox(
          side * 2.5,
          9.03,
          -179,
          5,
          0.18,
          22,
          "Затвор пусковой шахты",
        );
      this.roofDoors.push({ mesh, collider, side });
    }
    this.arrival = new Elevator(this.scene, this.world, 0, 0, 3.8, "03");
    // Nine bounded local non-shadowed light sources; fixtures elsewhere use emissive materials.
    for (const [x, y, z, color, power, range] of [
      [0, 2.5, -5, 0xff2415, 23, 17],
      [0, 3, -26, 0xe52b1a, 15, 15],
      [19, 3, -49, 0x8accb2, 30, 23],
      [-14, 3, -67, 0x57aca7, 25, 22],
      [0, 4, -149, 0x738ad3, 45, 32],
      [-18, 3, -93, 0x63b9d0, 35, 25],
      [18, 3, -104, 0x9280c9, 34, 24],
      [-18, 3, -118, 0xd3a665, 30, 24],
      [0, 6, -179, 0x80a9b4, 100, 46],
    ]) {
      const l = new THREE.PointLight(color, power * 1.25, range, 1.4);
      l.position.set(x, y, z);
      this.scene.add(l);
    }
    this.companionNav = new CollisionNavigator(this.world, 0.3, 1.8);
    this.petNav = new CollisionNavigator(this.world, 0.2, 0.6);
    if (forest.rabbitTamed) {
      this.scene.add(o.rabbit);
      o.rabbit.position.set(1, 0, 5.5);
    }
    this.ship = m.ship();
    this.ship.position.set(0, 0, -179);
    this.scene.add(this.ship);
    // Two authored hangar inspection lamps reveal the shuttle's panel curvature and engines.
    for (const [x, y, z, color, power] of [
      [8, 5.8, -171, 0xffd6aa, 150],
      [-8, 4.8, -184, 0x87c5e6, 110],
    ]) {
      const key = new THREE.SpotLight(color, power, 25, Math.PI / 5, 0.6, 1.4);
      key.position.set(x, y, z);
      key.target.position.set(0, 1.4, -179);
      this.scene.add(key, key.target);
      m.box(this.scene, x, y, z, 0.65, 0.3, 0.45, M.dark);
    }
    const cabinLight = new THREE.PointLight(0xb7d8d3, 3, 5, 2);
    cabinLight.position.set(0, 2.8, -0.7);
    this.ship.add(cabinLight);

    this.alarmLight = new THREE.PointLight(0xff3219, 0, 9, 1.4);
    this.alarmLight.position.set(0, 2.7, -1);
    this.ship.add(this.alarmLight);
    this.alarmSign = m.label(
      this.ship,
      "АВАРИЯ / ТЯГА ПОТЕРЯНА",
      0,
      2.9,
      -3.7,
      3.5,
      0.35,
      "#ff5a25",
    );
    (this.alarmSign.material as THREE.MeshStandardMaterial).transparent = true;
    (this.alarmSign.material as THREE.MeshStandardMaterial).opacity = 0;
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(new Float32Array(48 * 3), 3),
    );
    this.sparks = new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({
        color: 0xffb832,
        size: 0.035,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    this.sparks.position.set(1.1, 1.55, -2.8);
    this.sparks.visible = false;
    this.ship.add(this.sparks);
    this.hatchDoor = new THREE.Group();
    this.hatchDoor.position.set(-1.05, 0.25, 3.94);
    this.ship.add(this.hatchDoor);
    m.box(this.hatchDoor, 1.05, 1.3, 0, 2.1, 2.6, 0.1, M.steel);
    m.box(this.hatchDoor, 1.05, 1.9, 0.06, 1, 0.4, 0.02, M.glass);
    m.box(this.hatchDoor, 1.85, 1.2, 0.1, 0.06, 0.3, 0.08, M.brass);
    this.hatchCollider = this.world.addBox(
      0,
      1.55,
      -175.06,
      2.1,
      2.6,
      0.14,
      "Люк транспорта",
    );
    // Physical hull collision leaves a two-metre-wide ramp/cabin path, not an invisible trigger box.
    for (const side of [-1, 1])
      this.world.addBox(
        side * 2.48,
        1.7,
        -179,
        0.22,
        3.4,
        8,
        "Корпус транспорта",
      );
    for (const side of [-1, 1])
      this.world.addBox(
        side * 1.78,
        1.65,
        -175.07,
        1.35,
        3.3,
        0.15,
        "Кормовая переборка транспорта",
      );
    this.world.addBox(0, 1.7, -182.9, 4.9, 3.4, 0.2, "Нос транспорта");
    this.world.addBox(0, 0.12, -179, 4.9, 0.24, 8, "Пол кабины");
    this.world.addBox(0, 0.12, -174.3, 2.1, 0.24, 1.5, "Трап");
    m.box(this.scene, 0, 0.06, -173.25, 2.1, 0.12, 0.65, M.steel);
    this.world.addBox(
      0,
      0.06,
      -173.25,
      2.1,
      0.12,
      0.65,
      "Нижняя ступень трапа",
    );
    this.cover = new THREE.Group();
    this.cover.position.set(18, 1.6, -48);
    this.scene.add(this.cover);
    m.box(this.cover, 0, 0, 0, 3, 1.5, 1.2, M.glass);
    m.box(this.scene, 18, 0.55, -48, 3.2, 1.1, 1.4, M.dark);
    this.displayGun = m.fogoinator();
    this.displayGun.position.set(18, 1.6, -48);
    this.displayGun.scale.setScalar(0.72);
    this.scene.add(this.displayGun);
    this.gun = m.fogoinator();
    this.gun.scale.setScalar(0.3);
    this.gun.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === "Плазменное кольцо")
        o.material = (o.material as THREE.Material).clone();
    });
    this.scene.add(this.gun);
    this.saw = new THREE.Group();
    m.box(this.saw, 0, 0, 0, 0.3, 0.32, 0.5, M.plastic);
    m.box(this.saw, 0, 0, -0.58, 0.12, 0.17, 0.85, M.steel);
    for (let i = 0; i < 12; i++)
      m.box(
        this.saw,
        i % 2 ? 0.075 : -0.075,
        0,
        -0.3 - i * 0.06,
        0.04,
        0.2,
        0.025,
        M.dark,
      );
    this.scene.add(this.saw);
    this.crowbar = new THREE.Group();
    m.cyl(this.crowbar, 0, 0, 0, 0.025, 0.85, M.steel);
    m.box(this.crowbar, 0, 0.43, 0, 0.18, 0.05, 0.05, M.dark);
    this.scene.add(this.crowbar);
    this.autoTarget = new THREE.Group();
    this.autoTarget.position.set(24, 0, -55);
    this.scene.add(this.autoTarget);
    m.cyl(this.autoTarget, 0, 1.6, 0, 0.55, 0.1, M.cyan).rotation.x =
      Math.PI / 2;
    m.cyl(this.autoTarget, 0, 0.7, 0, 0.04, 1.4);
    m.label(this.autoTarget, "ЛКМ / АВТО", 0, 2.5, 0.1, 1.6, 0.3);
    this.chargeTarget = new THREE.Group();
    this.chargeTarget.position.set(28, 0, -55);
    this.scene.add(this.chargeTarget);
    m.box(this.chargeTarget, 0, 1.6, 0, 1.1, 1.1, 0.15, M.amber);
    m.cyl(this.chargeTarget, 0, 0.7, 0, 0.05, 1.4);
    m.label(this.chargeTarget, "ПКМ / ЗАРЯД", 0, 2.5, 0.1, 1.6, 0.3);
    // Charger with a physical slot and a cartridge that is inserted/removed, not a timer-only prop.
    m.box(this.scene, -14, 0.65, -68, 2, 1.3, 1.1, M.steel);
    m.box(this.scene, -14, 1.7, -68, 0.8, 0.7, 0.65, M.dark);
    this.stationCell = m.cartridge();
    this.stationCell.position.set(-14, 1.4, -67.6);
    this.scene.add(this.stationCell);
    for (let i = 0; i < 10; i++)
      this.pumpLights.push(
        m.box(
          this.scene,
          -14.7 + i * 0.15,
          1.07,
          -67.43,
          0.1,
          0.07,
          0.02,
          M.dark,
        ),
      );
    m.label(
      this.scene,
      "ЗАРЯД / 20 С\nПУСТОЙ КАРТРИДЖ → E",
      -14,
      2.4,
      -67.4,
      2.7,
      0.6,
    );
    for (let i = 0; i < 3; i++) {
      this.cores[i] = m.core(i);
      m.box(
        this.scene,
        ...([
          [-18, 0.5, -97],
          [20, 0.5, -106],
          [-18, 0.5, -125],
        ][i] as [number, number, number]),
        1.1,
        1,
        1.1,
        M.steel,
      );
      this.cores[i].position.set(
        ...([
          [-18, 1.1, -97],
          [20, 1.1, -106],
          [-18, 1.1, -125],
        ][i] as [number, number, number]),
      );
      this.scene.add(this.cores[i]);
      const socket = new THREE.Group();
      socket.position.set(-2.65, 1, -178 + i * 0.8);
      m.cyl(socket, 0, 0, 0, 0.36, 0.12, M.dark).rotation.z = Math.PI / 2;
      m.label(socket, "ЯДРО " + "ABC"[i], -0.1, 0.35, 0.25, 0.7, 0.18);
      this.scene.add(socket);
      this.sockets[i] = socket;
    }
    this.field = m.box(
      this.scene,
      20,
      1.65,
      -105,
      5,
      3.3,
      0.08,
      new THREE.MeshStandardMaterial({
        color: 0x54a9dc,
        emissive: 0x298bd4,
        emissiveIntensity: 1.5,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
    );
    this.world.addBox(20, 1.65, -105, 5, 3.3, 0.08, "Силовое поле B");
    for (const x of [17.5, 22.5]) {
      m.box(this.scene, x, 1.7, -105, 0.2, 3.4, 0.3, M.steel);
      this.world.addBox(x, 1.7, -105, 0.2, 3.4, 0.3, "Опора поля");
    }
    this.apparatus = new LabApparatus(m, this.world, s, this.scene);
    for (let i = 0; i < 2; i++) {
      this.cylinders[i] = m.coolant();
      this.cylinders[i].position.set(8 + i * 1.5, 0, -193);
      this.scene.add(this.cylinders[i]);
    }
    for (let i = 0; i < 2; i++) {
      const hose = m.tube(
        this.ship,
        new THREE.Vector3(2.6, 0.8, 2 - i * 0.6),
        new THREE.Vector3(2.9, 0.8, 2 - i * 0.6),
        0.045,
        M.rubber,
      );
      hose.name = "Шланг охлаждения " + i;
      m.box(this.ship, 2.6, 1.2, 2 - i * 0.6, 0.08, 0.4, 0.25, M.brass);
    }
    m.label(this.ship, "He / ОХЛАЖДЕНИЕ", 2.9, 1.6, 2, 1.4, 0.3);
    m.box(this.ship, 2.55, 1.7, -2, 0.07, 0.6, 0.8, M.dark);
    this.navModule = new THREE.Group();
    m.box(this.navModule, 0, 0, 0, 0.4, 0.12, 0.5, M.dark);
    m.box(this.navModule, 0, 0.065, 0, 0.3, 0.02, 0.3, M.cyan);
    this.navModule.position.set(-11.1, 1.1, -184);
    this.scene.add(this.navModule);
    for (let i = 0; i < 4; i++) {
      const led = m.box(
        this.ship,
        2.61,
        0.9 + i * 0.12,
        1.8,
        0.025,
        0.07,
        0.22,
        M.dark,
      );
      led.name = "coolant-level-" + i;
    }
    m.table(this.scene, -12, -184, "terminal");
    this.world.addBox(-12, 0.54, -184, 2.8, 1.08, 1.25, "Пульт ангара");
    this.ventHat = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 0.6),
      new THREE.MeshBasicMaterial({
        transparent: true,
        side: THREE.DoubleSide,
      }),
    );
    this.ventHat.position.set(-32, 0.4, -128);
    this.scene.add(this.ventHat);
    this.spiders = new LabSpiders(
      this.scene,
      this.world,
      m,
      s,
      (n) => {
        o.stats.damage(n);
        o.audio.playCombat("playerDamage");
        this.impactFlash = 0.2;
      },
      () => {
        this.slowTime = 3;
        this.message("Паутина: замедление на 3 секунды");
      },
      (type, x, z) => this.sound(type, x, z),
    );
    if (hasLab(s, "plasma") && !s.cartridges.length) s.cartridges.push(0);
    this.plasma = new PlasmaWeapon(
      s,
      (damage, charged) => this.fire(damage, charged),
      () =>
        this.message(
          "Недостаточно энергии · R — другой картридж; пустые заряжаются на станции",
        ),
    );
    this.flight = new LabFlight(this.scene, s, (type) => this.sound(type));
    const courierReady = new THREE.TextureLoader()
      .loadAsync(courierImage)
      .then((t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry((1.9 * t.image.width) / t.image.height, 1.9),
          new THREE.MeshBasicMaterial({
            map: t,
            transparent: true,
            alphaTest: 0.1,
            side: THREE.DoubleSide,
          }),
        );
        mesh.position.y = 0.95;
        this.courier.add(mesh);
      });
    this.scene.add(this.courier);
    this.courier.position.fromArray(s.courierPosition);
    this.courier.name = "Курьер / original PNG / continuous walk";
    const hatReady = new THREE.TextureLoader()
      .loadAsync(FOREST_ASSETS.universal)
      .then((t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        (this.ventHat.material as THREE.MeshBasicMaterial).map = t;
        (this.ventHat.material as THREE.MeshBasicMaterial).needsUpdate = true;
      });
    this.buildInteractions();
    this.ready = Promise.all([courierReady, hatReady, this.flight.ready]).then(
      () => {},
    );
    this.sync(0);
    this.restoreFollowers();
  }
  get cinematic() {
    return (
      this.s.arrival < 6 ||
      this.dialogue.active ||
      ![
        "ground",
        "turret",
        "epilogue",
        ...(this.s.said.includes("eyes") ? ["eyes"] : []),
      ].includes(this.s.stage)
    );
  }
  get notice() {
    return this.noticeTime > 0
      ? this.noticeText
      : this.dialogue.active || this.cinematic
        ? ""
        : this.guidance.text;
  }
  get quests() {
    return labQuests(this.s);
  }
  get objective() {
    if (this.s.completed)
      return "Мурино завершено · Ч, Друн и Курьер — Село Молочное";
    const qs = this.quests;
    const tracked =
      qs.find((q) => q.id === this.s.tracked && !q.done) ??
      qs.find((q) => !q.done);
    if (!tracked) return "Ч, Друн и Курьер — Село Молочное";
    const i = Number(tracked.id.slice(4)) - 1;
    return LAB_BRIEF[i] ?? tracked.title;
  }

  get status() {
    return this.s.stage === "epilogue"
      ? "МУРИНО ЗАВЕРШЕНО · СЕЛО МОЛОЧНОЕ"
      : this.s.stage === "turret"
        ? `БОРТОВОЕ ОРУДИЕ · волна ${this.s.flightWave + 1}/3 · корпус ${this.s.hull}/100`
        : `[3] Монтировка · [9] Бензопила · [0] Фогоинатор · [R] Картридж · Ctrl — ползти`;
  }
  get subtitle() {
    if (this.dialogue.active) {
      const id = this.s.voice,
        t = this.s.voiceTime;
      return {
        speaker: "Курьер",
        text:
          id === "meet"
            ? MEET[t >= 15.2 ? 3 : t >= 9.9 ? 2 : t >= 5.75 ? 1 : 0]
            : id === "depart"
              ? "Всё, поехали! Если спросят, это не угон, это доставка."
              : "Ребята, там за иллюминатором что-то светится. Глаза, кажется. Две штуки.",
      };
    }
    if (this.s.stage === "damage" || this.s.stage === "crash")
      return {
        speaker: "Курьер",
        text: "Падаем! Держите мой заказ, его доставить надо!",
      };
    if (
      this.s.stage === "turret" &&
      this.s.flightTime < 4 &&
      this.s.flightWave === 0
    )
      return {
        speaker: "Курьер",
        text: "Стреляйте! Я бы помог, но у меня только рюкзак.",
      };
    if (this.s.stage === "epilogue")
      return {
        speaker: "Село Молочное",
        text: "Ч, Друн и Курьер пришли в себя. Мурино позади. Меллы хотят добраться до Мореуполя — или хотя бы до Мытищ.",
      };
    return null;
  }
  get blackout() {
    return this.s.stage === "crash"
      ? THREE.MathUtils.smoothstep(this.s.stageTime, 4.8, 6.2)
      : this.s.stage === "epilogue"
        ? 1 - THREE.MathUtils.smoothstep(this.s.stageTime, 0, 3)
        : 0;
  }
  get flash() {
    return this.s.stage === "crash" &&
      this.s.stageTime > 4 &&
      this.s.stageTime < 4.8
      ? 1
      : 0;
  }
  get map(): import("../forest/ForestMap").ForestMapStatus {
    const p = this.o.controller.body.position,
      unlocked = hasLab(this.s, "pass");
    return {
      floor: "lab",
      unlocked,
      x: p.x,
      z: p.z,
      yaw: this.o.controller.yaw,
      cells: unlocked
        ? Array.from(
            { length: 9 * 24 },
            (_, i) => `${(i % 9) - 4}:${Math.floor(i / 9) - 23}`,
          )
        : [],
      landmarks: unlocked
        ? LAB_ROOMS.filter((r) => r.id !== "vent").map((r) => ({
            id: r.id,
            name: r.name.split(" / ")[0],
            x: r.x + r.w / 2,
            z: r.z + r.d / 2,
          }))
        : [],
      goal:
        this.quests.find((q) => q.id === this.s.tracked && !q.done)?.goal ??
        null,
      shortcuts: [],
      activities: [],
      pet: null,
    };
  }
  get journal() {
    return [
      "Комплекс: пауки — результаты экспериментов. Происхождение не установлено.",
      "Фогоинатор: ЛКМ 5/с, 1 энергия, 10 урона; ПКМ удержать 0,4–1,2 с, отпустить, 10 энергии, до 80 урона; взрыв 2 м.",
      "Полный картридж — 40. R — смена. Пустой ставится на станцию на 20 секунд. Зарядка доступна без расходных материалов.",
      "Страж: 400 HP, лапа — 25, паутина замедляет на 3 секунды. После прыжка открывает брюхо.",
      "С монтировкой и бензопилой можно победить всех наземных врагов; перед паутиной вернитесь на доступную зарядную станцию.",
      ...this.s.notes.map((i) => LAB_NOTES[i]),
    ];
  }
  get hud() {
    const s = this.s;
    return {
      tool: s.tool,
      energy: s.cartridges[s.current] ?? 0,
      current: s.current + 1,
      total: s.cartridges.length,
      heat: s.stage === "turret" ? s.turretHeat : s.heat,
      lock: s.stage === "turret" ? s.turretLock : s.lock,
      charge: s.charge / 1.2,
      station: s.stationSlot >= 0 ? s.station / 20 : null,
      warmup: s.warmup,
      flight: s.stage === "turret",
      hull: s.hull,
      wave: s.flightWave + 1,
      flash: this.flash,
      hit: this.flight.hitFlash > 0,
      guardian:
        this.spiders.active.find((e) => e.kind === "guardian")?.hp ?? null,
    };
  }
  message(text: string) {
    this.noticeText = text;
    this.noticeTime = 6;
  }
  private sound(type: string, x?: number, z?: number) {
    const p = this.o.controller.body.position;
    this.o.audio.playLabEffect(
      type,
      x === undefined ? 0 : Math.hypot(p.x - x, p.z - z!),
    );
  }
  trackQuest(id: string | null) {
    if (id === null || this.quests.some((q) => q.id === id)) {
      this.s.tracked = id;
      this.o.save();
    }
  }
  private add(
    p: number[],
    label: string,
    action: () => boolean,
    enabled = () => true,
    range = 2.7,
  ) {
    this.triggers.push(
      new InteractionTrigger(
        new THREE.Vector3(p[0], p[1], p[2]),
        label,
        () => {
          const result = action();
          if (result) {
            this.o.save();
            advanceLabTracking(this.s);
          }
          return result;
        },
        enabled,
        range,
        0.6,
      ),
    );
  }
  private pickup(
    id: string,
    p: number[],
    mesh: THREE.Object3D,
    label: string,
    action: () => void,
    enabled = () => true,
  ) {
    mesh.position.set(p[0], p[1], p[2]);
    this.scene.add(mesh);
    this.props.push({ id, mesh, pos: mesh.position.clone() });
    this.add(
      [p[0], p[1] + 0.12, p[2]],
      label,
      () => {
        if (!labTake(this.s, id)) return false;
        action();
        this.message(label);
        return true;
      },
      () => !this.s.collected.includes(id) && enabled(),
    );
  }
  private buildInteractions() {
    const s = this.s,
      m = this.models,
      M = this.materials,
      h = (id: string) => hasLab(s, id),
      set = (id: string) => labFlag(s, id);
    const pass = new THREE.Group();
    m.box(pass, 0, 0, 0, 0.18, 0.015, 0.28, M.white);
    m.box(pass, 0, 0.009, 0, 0.16, 0.004, 0.06, M.cyan);
    this.pickup("pass", [-6, 1.08, -5.65], pass, "Взять пропуск охраны", () =>
      set("pass"),
    );
    const locations = [
      [-5.3, 1.08, -6],
      [-25, 1.08, -84],
      [24, 1.08, -98],
      [-25, 1.08, -110],
      [-12, 1.08, -184],
    ];
    locations.forEach((p, i) => {
      const note = new THREE.Group();
      const sheet = m.label(
        note,
        "ЖУРНАЛ " + (i + 1) + " / ОБЪЕКТ 03\n" + LAB_NOTES[i],
        0,
        0.005,
        0,
        0.45,
        0.32,
      );
      sheet.rotation.x = -Math.PI / 2;
      this.pickup("note-" + i, p, note, "Прочитать записку " + (i + 1), () => {
        s.notes.push(i);
        this.message(LAB_NOTES[i]);
        if (s.notes.length === 5) {
          s.cartridges.push(40);
          set("notes-reward");
          this.message("Все записи собраны: код 7314 · +1 картридж");
        }
      });
    });
    this.add(
      [0, 1.4, -11.8],
      "Приложить пропуск",
      () => {
        if (!h("pass") || !s.notes.length) {
          this.message(
            "Нужен пропуск и журнал охраны: изучите пост слева от лифта",
          );
          return false;
        }
        set("entry-open");
        this.sound("valve");
        return true;
      },
      () => !h("entry-open"),
    );
    const names = ["ПОДАЧА", "СБРОС", "ПРОМЫВКА"],
      hints = [
        "СБРОС → ПОДАЧА → ПРОМЫВКА",
        "ПРОМЫВКА → СБРОС → ПОДАЧА",
        "ПОДАЧА → ПРОМЫВКА → СБРОС",
      ];
    for (let i = 0; i < 3; i++) {
      this.valveMeshes[i] = [];
      m.label(
        this.scene,
        "ЦИКЛ " + (i + 1) + "\n" + hints[i],
        0,
        2.65,
        -17 - i * 8,
        4.5,
        0.6,
      );
      for (let j = 0; j < 3; j++) {
        const x = -2 + j * 2,
          z = -17 - i * 8,
          v = new THREE.Group();
        v.position.set(x, 1.2, z);
        this.scene.add(v);
        m.cyl(v, 0, 0, 0, 0.13, 0.5, M.brass).rotation.x = Math.PI / 2;
        m.part(v, m.ring, M.red, [0, 0, 0.3], [0.25, 0.25, 0.25]);
        for (let k = 0; k < 4; k++) {
          const spoke = m.box(v, 0, 0, 0.3, 0.025, 0.48, 0.025, M.steel);
          spoke.rotation.z = (k * Math.PI) / 4;
        }
        m.cyl(v, 0, -0.6, -0.2, 0.045, 1.2, M.steel);
        m.box(v, 0, -1.15, -0.2, 0.35, 0.1, 0.35, M.dark);
        this.valveMeshes[i][j] = v;
        m.label(this.scene, names[j], x, 1.85, z + 0.32, 1.5, 0.25);
        this.add(
          [x, 1.2, z + 0.32],
          names[j] + " · шлюз " + (i + 1),
          () => {
            const ok = turnValve(s, i, j);
            this.companion.expressions?.wrongValve(ok);
            v.children[1].rotation.z += Math.PI / 2;
            for (let k = 2; k < 6; k++) v.children[k].rotation.z += Math.PI / 2;
            this.sound(ok ? "valve" : "alarm");
            this.message(
              ok
                ? s.valves[i] === 3
                  ? "Давление стабильно: затвор открывается"
                  : "Контур принят · следующий вентиль"
                : "Неверный контур: давление сброшено. Сверьтесь с последовательностью на щите",
            );
            return true;
          },
          () => s.airlocks === i,
        );
      }
    }
    this.add(
      [18, 1.6, -47.2],
      "Открыть витрину прототипа",
      () => {
        set("case-open");
        this.sound("valve");
        return true;
      },
      () => h("first-clear") && !h("case-open"),
    );
    this.add(
      [18, 1.6, -47.8],
      "Взять Фогоинатор-3000 · 3 картриджа",
      () => {
        set("plasma");
        s.cartridges.push(40, 40, 40);
        s.tool = "plasma";
        this.message(
          "Фогоинатор: [0], ЛКМ — автомат, удерживать ПКМ и отпустить — мощный заряд. Испытайте обе мишени.",
        );
        return true;
      },
      () => h("case-open") && !h("plasma"),
    );
    this.add(
      [-25.4, 1.4, -61.5],
      "Подать питание на зарядную станцию",
      () => {
        set("station-power");
        this.sound("charge");
        return true;
      },
      () => h("plasma") && !h("station-power"),
    );
    this.add(
      [-14, 1.5, -67.3],
      "Установить пустой картридж · 20 секунд",
      () => {
        const slot = s.cartridges.findIndex(
          (v, i) => v === 0 && i !== s.stationSlot,
        );
        if (slot < 0) {
          this.message(
            "Пустых картриджей нет. Рядом — учебная нагрузка: можно разрядить выбранный картридж.",
          );
          return false;
        }
        s.stationSlot = slot;
        s.station = 0;
        this.spiders.activate("station");
        this.sound("charge");
        this.message(
          "Картридж установлен. Зарядка 20 секунд; шорох в вентиляции!",
        );
        return true;
      },
      () => h("station-power") && s.stationSlot < 0,
    );
    this.add(
      [-16, 1.3, -68],
      "Учебная нагрузка · разрядить выбранный картридж",
      () => {
        if (s.current === s.stationSlot) return false;
        if (s.cartridges[s.current] > 0) {
          s.cartridges[s.current] = 0;
          this.sound("charge");
          this.message(
            "Картридж разряжен через нагрузочный резистор. Теперь установите его в станцию.",
          );
          return true;
        }
        return false;
      },
      () => h("station-power") && s.stationSlot < 0,
    );
    m.box(this.scene, -16, 1, -68, 0.7, 1.8, 0.8, M.dark);
    m.label(this.scene, "УЧЕБНАЯ НАГРУЗКА", -16, 2.1, -67.55, 2, 0.3);
    // Lab A has a manifold state, B a traversable bypass to a breaker, C an actual destructible cage.
    for (let j = 0; j < 3; j++) {
      this.add(
        [-22 + j * 2, 1.1, -86.9],
        "Повернуть вентиль " + ["I — слив", "II — обход", "III — слив"][j],
        () => {
          if (h("a-ready")) {
            this.message(
              "Криоконтур уже осушён. Извлеките ядро A на подставке в глубине лаборатории через E.",
            );
            return true;
          }
          const id = "drain-" + j;
          if (h(id)) s.flags = s.flags.filter((f) => f !== id);
          else set(id);

          this.sound("valve");
          if (h("drain-0") && !h("drain-1") && h("drain-2")) {
            set("a-ready");
            this.message("Криоконтур осушён. Ядро A разблокировано.");
          } else
            this.message(
              `Дренаж ${["I", "II", "III"][j]}: ${h(id) ? "открыт" : "закрыт"}. Нужны I и III открытые, II закрытый. Зелёный индикатор — верное положение.`,
            );
          return true;
        },
        () => !s.cores.includes("A"),
      );
    }
    this.add(
      [27, 1.3, -102.5],
      "Отключить резонатор B",
      () => {
        set("b-ready");
        this.companion.expressions?.request('look','lab-resonator',{x:20,y:1.8,z:-105.6});
        this.sound("charge");
        this.message("Поле затухает. Подойдите к ядру с дальней стороны.");
        return true;
      },
      () => !h("b-ready"),
    );
    for (let i = 0; i < 3; i++) {
      const letter = "ABC"[i],
        p = this.cores[i].position;
      this.add(
        [p.x, p.y + 0.3, p.z + 0.4],
        "Извлечь ядро " + letter,
        () => {
          s.cores.push(letter);
          this.sound("charge");
          return true;
        },
        () =>
          h(i === 0 ? "a-ready" : i === 1 ? "b-ready" : "c-ready") &&
          !s.cores.includes(letter),
      );
    }
    // Six placed cartridges total: two in arena, four spread through service rooms.
    [
      [-22, 0.2, -70],
      [26, 1.1, -46],
      [-12, 1.1, -98],
      [23, 1.1, -108],
      [-12, 0.2, -145],
      [12, 0.2, -145],
    ].forEach((p, i) =>
      this.pickup(
        "cartridge-" + i,
        p,
        m.cartridge(),
        "Взять энергетический картридж",
        () => s.cartridges.push(40),
      ),
    );
    const hat = this.ventHat;
    this.add(
      [-32, 0.4, -128],
      "Взять Вселенусную Шляпность",
      () => {
        if (!set("vent-secret")) return false;
        this.forest.mushrooms.universal++;
        hat.visible = false;
        return true;
      },
      () => !h("vent-secret") && this.o.controller.body.height < 1.1,
      2,
    );
    const food = new THREE.Group();
    m.cyl(food, 0, 0.1, 0, 0.1, 0.2, M.steel);
    this.pickup(
      "secret-food",
      [-18, 0.2, -123],
      food,
      "Взять консервы · секретный отсек",
      () => {
        set("web-secret");
        this.o.inventory.collect("vkusnost");
      },
      () => s.webs.includes("secret"),
    );
    // Four independently animated transport systems.
    for (let i = 0; i < 3; i++) {
      const letter = "ABC"[i],
        socket = this.sockets[i];
      this.add(
        [socket.position.x - 0.15, 1.2, socket.position.z],
        "Установить ядро " + letter,
        () => {
          if (this.animations.length) return false;
          const core = this.cores[i],
            start = socket.position
              .clone()
              .add(new THREE.Vector3(-0.8, 0.2, 0)),
            end = socket.position.clone();
          core.position.copy(start);
          core.visible = true;
          this.animations.push({
            time: 0,
            duration: 1.4,
            update: (t) => core.position.lerpVectors(start, end, t),
            done: () => {
              s.installed.push(letter);
              this.sound("charge");
              this.o.save();
            },
          });
          return true;
        },
        () =>
          h("guardian-dead") &&
          s.cores.includes(letter) &&
          !s.installed.includes(letter),
      );
    }
    this.add(
      [-11.1, 1.25, -183.7],
      "Взять навигационный модуль",
      () => {
        set("nav-picked");
        return true;
      },
      () => h("guardian-dead") && !h("nav-picked"),
    );
    this.add(
      [2.7, 1.4, -181],
      "Подключить навигацию",
      () => {
        if (this.animations.length) return false;
        const start = new THREE.Vector3(3.3, 1.6, -181),
          end = new THREE.Vector3(2.6, 1.3, -181);
        this.navModule.position.copy(start);
        this.navModule.visible = true;
        this.animations.push({
          time: 0,
          duration: 1.6,
          update: (t) => this.navModule.position.lerpVectors(start, end, t),
          done: () => {
            s.nav = true;
            this.sound("charge");
            this.o.save();
          },
        });
        return true;
      },
      () => h("nav-picked") && !s.nav,
    );
    for (let i = 0; i < 2; i++)
      this.add(
        [8 + i * 1.5, 1, -193],
        "Нести баллон хладагента " + (i + 1),
        () => {
          s.carrying = i;
          this.message(
            "Баллон в руках: бег недоступен. Отнесите к правому борту.",
          );
          return true;
        },
        () => h("guardian-dead") && s.carrying < 0 && !h("coolant-" + i),
      );
    this.add(
      [3.1, 1.1, -177],
      "Подключить баллон охлаждения",
      () => {
        if (s.carrying < 0 || this.animations.length) return false;
        const i = s.carrying,
          c = this.cylinders[i],
          start = c.position.clone(),
          end = new THREE.Vector3(2.85, 0, -177 + i * 0.6);
        s.carrying = -1;
        this.animations.push({
          time: 0,
          duration: 2.5,
          update: (t) => {
            c.position.lerpVectors(start, end, Math.min(1, t * 2));
            this.ship.userData.coolantFill = s.coolant + t;
          },
          done: () => {
            set("coolant-" + i);
            s.coolant++;
            delete this.ship.userData.coolantFill;
            this.sound("valve");
            this.o.save();
          },
        });
        return true;
      },
      () => s.carrying >= 0,
    );
    this.add(
      [0.8, 1.3, -174.8],
      "Ввести код 7314 · открыть люк",
      () => {
        s.hatch = true;
        this.sound("valve");
        return true;
      },
      () => s.notes.length === 5 && !s.hatch && h("guardian-dead"),
    );
    this.add(
      [0.8, 1.3, -174.8],
      "Люк заперт · код из пяти записок или удерживать ЛКМ бензопилой",
      () => {
        this.message(
          "Код в записях учёных. Альтернатива: [9], удерживать ЛКМ на замке 4 секунды. Аварийное топливо у пульта.",
        );
        return true;
      },
      () => s.notes.length < 5 && !s.hatch && h("guardian-dead"),
    );
    this.add(
      [-11, 1.1, -183.5],
      "Аварийная заправка пилы",
      () => {
        s.fuel = 100;
        this.message(
          "Пила заправлена. Аварийный запас обеспечивает открытие люка.",
        );
        return true;
      },
      () => h("guardian-dead") && s.fuel < 30,
    );
    this.add(
      [9, 1.2, -176],
      "Поговорить · Курьер",
      () => {
        this.startVoice("meet");
        return true;
      },
      () => readyShip(s) && s.courierWalk >= 1 && !s.said.includes("meet"),
    );
    this.add(
      [0, 1.3, -172.5],
      "Запустить двигатели · держать оборону 90 секунд",
      () => {
        s.wave = 1;
        s.waveCheckpoint = 0;
        s.waveEnergy = [...s.cartridges];
        this.spiders.activate("warm1");
        set("warm-start");
        this.sound("engine");
        this.message(
          "Двигатели запущены. Вентиляция ангара открывается: волна 1/3. Друн прикрывает трап.",
        );
        return true;
      },
      () => s.courierAboard && !h("warm-start"),
    );
    this.add(
      [0, 1.6, -181],
      "Занять бортовое орудие",
      () => {
        s.stage = "turret";
        s.stageTime = 0;
        beginFlightWave(s, 0);
        this.o.controller.yaw = this.o.controller.pitch = 0;
        this.o.save();
        return true;
      },
      () => s.stage === "eyes" && s.said.includes("eyes"),
    );
  }
  private cageAimed(camera: THREE.Camera) {
    if (
      hasLab(this.s, "c-ready") ||
      camera.position.distanceTo(CAGE_STRIKE_POINT) > 2.7
    )
      return false;
    const d = new THREE.Vector3();
    camera.getWorldDirection(d);
    return (
      new THREE.Ray(camera.position, d).distanceToPoint(CAGE_STRIKE_POINT) <
        0.85 &&
      d.dot(CAGE_STRIKE_POINT.clone().sub(camera.position)) > 0 &&
      this.world.hasLineOfSight(camera.position, CAGE_STRIKE_POINT)
    );
  }
  interaction(camera: THREE.Camera) {
    if (this.cageAimed(camera))
      return `Съёмная защита C · скобы ${Math.min(4, this.s.cageHits)}/4 · [3] монтировка → ЛКМ`;
    const drain = DRAIN_POINTS.findIndex(
      (p) =>
        camera.position.distanceTo(p) < 2.7 &&
        (() => {
          const d = new THREE.Vector3();
          camera.getWorldDirection(d);
          return (
            new THREE.Ray(camera.position, d).distanceToPoint(p) < 0.4 &&
            d.dot(p.clone().sub(camera.position)) > 0 &&
            this.world.hasLineOfSight(camera.position, p)
          );
        })(),
    );
    if (drain >= 0)
      return `Вентиль ${["I", "II", "III"][drain]} · ${hasLab(this.s, "drain-" + drain) ? "ОТКРЫТ" : "ЗАКРЫТ"} · ${drainSatisfied(this.s, drain) ? "верно" : "поверните через E"}`;
    if (this.s.stage === "eyes" && this.s.said.includes("eyes"))
      return "Занять бортовое орудие";
    return (
      this.triggers.find((t) => t.target(camera, this.world))?.label ?? null
    );
  }
  interact(camera: THREE.Camera) {
    if (this.s.stage === "eyes" && this.s.said.includes("eyes")) {
      this.s.stage = "turret";
      this.s.stageTime = 0;
      beginFlightWave(this.s, 0);
      this.o.controller.yaw = this.o.controller.pitch = 0;
      this.o.save();
      return true;
    }
    if (this.cageAimed(camera)) {
      this.message(labInstruction(this.s, this.o.controller.body.position));
      return true;
    }
    const target = this.triggers.find((t) => t.target(camera, this.world));
    if (!target) return false;
    return target.action();
  }
  equip(tool: "crowbar" | "saw" | "plasma") {
    if (tool === "plasma" && !hasLab(this.s, "plasma")) return;
    if (this.s.tool !== tool) this.switchDip = 0.22;
    this.s.tool = tool;
    this.plasma.reset();
    this.held = false;
    this.o.save();
  }
  cycleWeapon(delta: number) {
    if (this.cinematic || this.s.stage !== "ground") return;
    const tool = cycleAvailableTool(
      availableLabTools(this.s),
      this.s.tool,
      delta,
    );
    if (tool !== this.s.tool) this.equip(tool);
  }
  press(button: number, down: boolean) {
    if (this.s.stage === "turret") {
      if (button === 0) this.flight.held = down;
      return;
    }
    if (this.cinematic) return;
    if (button === 0) {
      this.held = down;
      this.plasma.left = down;
      if (down && this.s.tool === "crowbar") this.melee();
    }
    if (button === 2 && this.s.tool === "plasma") {
      if (down) this.plasma.right = true;
      else this.plasma.release();
    }
  }
  pause() {
    this.held = false;
    this.plasma.reset();
    this.flight.pause();
    this.dialogue.pause();
    this.companion.pause();
  }
  enter() {
    if (!this.mediaConnected) {
      for (const a of [this.meeting, this.departure, this.eyes])
        this.disconnects.push(this.o.audio.connectMedia(a, 0.65));
      this.mediaConnected = true;
    }
    if (this.s.voice && !this.dialogue.active) this.startVoice(this.s.voice);
    this.dialogue.resume();
  }
  private startVoice(id: string) {
    if (this.dialogue.active || this.s.said.includes(id)) return;
    const audio =
      id === "meet"
        ? this.meeting
        : id === "depart"
          ? this.departure
          : this.eyes;
    this.s.voice = id;
    this.o.audio.setNarrating(true);
    this.plasma.reset();
    this.held = false;
    this.dialogue.startRecorded(
      "Курьер",
      id === "meet"
        ? MEET
        : [
            id === "depart"
              ? "Всё, поехали! Если спросят, это не угон, это доставка."
              : "Ребята, там за иллюминатором что-то светится. Глаза, кажется. Две штуки.",
          ],
      audio,
      () => {
        this.s.said.push(id);
        this.s.voice = null;
        this.s.voiceTime = 0;
        this.o.audio.setNarrating(false);
        if (id === "depart") {
          this.s.stage = "eyes";
          this.s.stageTime = 0;
        }
        if (id === "eyes") {
          this.message(
            "В иллюминаторе Фоги! Бортовое орудие у переднего пульта: нажмите E.",
          );
        }
        this.o.save();
      },
      this.s.voiceTime,
    );
  }
  private melee() {
    if (this.meleeCooldown > 0 || this.cinematic) return;
    const s = this.s,
      charged = s.tool === "saw";
    if (charged && s.fuel <= 0) {
      this.message(
        "Нет топлива: [3] монтировка. Аварийная заправка у пульта ангара.",
      );
      return;
    }
    this.meleeCooldown = charged ? 0.28 : 0.55;
    this.weaponKick = 0.22;
    if (charged) s.fuel = Math.max(0, s.fuel - 0.8);
    else this.o.audio.playCombat("crowbar");
    const camera = this.o.controller.camera,
      dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const ray = new THREE.Ray(camera.position, dir);
    const e = this.spiders.active
      .filter(
        (e) =>
          ray.distanceToPoint(spiderBodyPoint(e)) <
            (e.kind === "guardian" ? 1.8 : 0.85) &&
          Math.hypot(e.x - camera.position.x, e.z - camera.position.z) <
            (e.kind === "guardian" ? 3.4 : 2.6) &&
          dir.dot(
            new THREE.Vector3(
              e.x - camera.position.x,
              0,
              e.z - camera.position.z,
            ),
          ) > 0 &&
          this.world.hasLineOfSight(camera.position, spiderBodyPoint(e)),
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - camera.position.x, a.z - camera.position.z) -
          Math.hypot(b.x - camera.position.x, b.z - camera.position.z),
      )[0];
    if (e) {
      this.spiders.hit(e, charged ? 18 : 20);
      this.plasmaEffects.burst(
        new THREE.Vector3(e.x, e.y + 0.4, e.z),
        e.kind === "guardian" ? "guardian" : "spider",
        false,
        8,
      );
    }
    const cageP = CAGE_STRIKE_POINT;
    if (
      !hasLab(s, "c-ready") &&
      camera.position.distanceTo(cageP) < 2.7 &&
      ray.distanceToPoint(cageP) < 0.85 &&
      this.world.hasLineOfSight(camera.position, cageP)
    ) {
      s.cageHits++;
      this.apparatus.strike();
      this.plasmaEffects.burst(cageP, "metal", false, 14);
      this.sound("hit");
      this.message(
        `Скоба сбита: ${Math.min(4, s.cageHits)}/4. Продолжайте бить защиту монтировкой [3] или пилой [9].`,
      );
      if (s.cageHits >= 4) {
        labFlag(s, "c-ready");
        this.message(
          "Все 4 скобы сбиты. Защита откидывается: подойдите к ядру C и нажмите E.",
        );
      }
    }
  }
  private fire(damage: number, charged: boolean) {
    const camera = this.o.controller.camera,
      dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    this.fireFlash = 0.12;
    this.weaponKick = 0.12;
    this.sound(charged ? "charged" : "plasma");
    this.noise();
    const end = camera.position.clone().addScaledVector(dir, 50),
      wall = this.world.segmentHit(camera.position, end),
      max = wall ? camera.position.distanceTo(wall) : 50,
      ray = new THREE.Ray(camera.position, dir);
    let closest = max,
      enemy: (typeof this.s.enemies)[number] | undefined;
    for (const e of this.spiders.active) {
      const hit = ray.intersectSphere(
        new THREE.Sphere(
          spiderBodyPoint(e),
          e.kind === "guardian" ? 1.4 : e.kind === "jumper" ? 0.65 : 0.45,
        ),
        new THREE.Vector3(),
      );
      if (hit && camera.position.distanceTo(hit) < closest) {
        closest = camera.position.distanceTo(hit);
        enemy = e;
      }
    }
    // Training plates are real surfaces too: stop the visual impulse on their mesh,
    // rather than drawing a hit floating at the wall behind the exercise.
    const plateHit = new THREE.Raycaster(
      camera.position,
      dir,
      0,
      closest,
    ).intersectObjects([this.autoTarget, this.chargeTarget], true)[0];
    if (plateHit) {
      closest = plateHit.distance;
      enemy = undefined;
    }
    const point = camera.position.clone().addScaledVector(dir, closest);
    let impactKind: PlasmaImpact = enemy
      ? enemy.kind === "guardian"
        ? "guardian"
        : "spider"
      : "surface";
    if (enemy) this.spiders.hit(enemy, damage, charged);
    if (charged) {
      for (const e of this.spiders.active)
        if (
          e !== enemy &&
          Math.hypot(e.x - point.x, e.z - point.z) < 2 &&
          this.world.hasLineOfSight(point, spiderBodyPoint(e))
        )
          this.spiders.hit(e, damage * 0.65, true);
      for (const web of this.layout.webs) {
        if (this.s.webs.includes(web.id)) continue;
        if (
          point.x >= web.collider.min.x - 0.03 &&
          point.x <= web.collider.max.x + 0.03 &&
          point.y >= web.collider.min.y &&
          point.y <= web.collider.max.y &&
          Math.abs(point.z - web.point.z) < 0.12
        ) {
          impactKind = "web";
          this.s.webs.push(web.id);
          web.burn = 0.001;
          // Sort strand segments by distance from the real impact, so combustion spreads outward.
          const lines = web.mesh.children.find(
            (o) => o instanceof THREE.LineSegments,
          ) as THREE.LineSegments;
          if (lines) {
            const attr = lines.geometry.getAttribute("position"),
              local = web.mesh.worldToLocal(point.clone()),
              pairs = [];
            for (let i = 0; i < attr.count; i += 2) {
              const a = new THREE.Vector3().fromBufferAttribute(attr, i),
                b = new THREE.Vector3().fromBufferAttribute(attr, i + 1);
              pairs.push({
                a,
                b,
                d: a.clone().add(b).multiplyScalar(0.5).distanceTo(local),
              });
            }
            pairs.sort((a, b) => a.d - b.d);
            pairs.forEach((p, i) => {
              attr.setXYZ(i * 2, p.a.x, p.a.y, p.a.z);
              attr.setXYZ(i * 2 + 1, p.b.x, p.b.y, p.b.z);
            });
            attr.needsUpdate = true;
          }
          this.sound("charged", point.x, point.z);
          this.message("Паутина сгорает: проход освобождается.");
        }
      }
    }
    for (const [target, id] of [
      [this.autoTarget, "target-auto"],
      [this.chargeTarget, "target-charge"],
    ] as const) {
      const p = target.position.clone().add(new THREE.Vector3(0, 1.6, 0));
      const t = p.clone().sub(camera.position).dot(dir);
      if (
        t > 0 &&
        t < max &&
        ray.distanceToPoint(p) < 0.7 &&
        (id === "target-charge" ? charged : !charged)
      ) {
        labFlag(this.s, id);
        this.message(
          id === "target-charge"
            ? "Мощный заряд принят. Обучение завершено: открывается служебный коридор."
            : "Автоматический огонь принят. Теперь удерживайте ПКМ и отпустите на силовой мишени.",
        );
      }
    }
    // Place the instrument at this frame's camera pose before reading its real emitter socket.
    this.gun.position
      .copy(camera.position)
      .add(
        new THREE.Vector3(0.32, -0.23, -1.05 + this.weaponKick).applyQuaternion(
          camera.quaternion,
        ),
      );
    this.gun.quaternion.copy(camera.quaternion);
    this.gun.rotateY(0.68);
    this.gun.updateMatrixWorld(true);
    const muzzle = this.gun
      .getObjectByName("Plasma muzzle")!
      .getWorldPosition(new THREE.Vector3());
    this.plasmaEffects.shot(
      muzzle,
      point,
      charged,
      impactKind,
      closest < 49.99,
    );
  }

  private noise() {
    const p = this.o.controller.body.position;
    if (this.s.quiet === "active" && p.x > 5 && p.z < -70 && p.z > -90) {
      this.s.quiet = "failed";
      this.message(
        "Тихий виварий: провалено — использовано шумное оружие. Основной путь остаётся доступен.",
      );
    }
  }
  restoreFollowers() {
    if (this.s.stage === "ground") {
      this.companion.root.position.set(0.9, 0, 5.4);
      if (this.s.arrival >= 6) {
        const p = this.o.controller.body.position;
        if (this.world.canStand({ x: p.x + 0.9, y: 0, z: p.z + 0.7 }))
          this.companion.root.position.set(p.x + 0.9, 0, p.z + 0.7);
      }
    }
    if (this.forest.rabbitTamed && this.s.stage === "ground") {
      const p = this.o.controller.body.position;
      const saved = this.forest.rabbitPosition,
        candidate = { x: saved[0], y: saved[1], z: saved[2] };
      if (
        Math.hypot(candidate.x - p.x, candidate.z - p.z) < 15 &&
        this.world.canStand(candidate, 0.2, 0.6)
      )
        this.o.rabbit.position.fromArray(saved);
      else
        for (const [dx, dz] of [
          [-0.9, 0.6],
          [0.9, 0.6],
          [0, 1.2],
        ]) {
          const q = { x: p.x + dx, y: p.y, z: p.z + dz };
          if (this.world.canStand(q, 0.2, 0.6)) {
            this.o.rabbit.position.set(q.x, q.y, q.z);
            break;
          }
        }
    }
    this.sync(0);
  }
  private sync(dt: number) {
    const s = this.s,
      h = (id: string) => hasLab(s, id);
    for (const prop of this.props)
      prop.mesh.visible = !s.collected.includes(prop.id);
    this.ventHat.visible = !h("vent-secret");
    for (const door of this.layout.doors) {
      const open =
        door.key === "ПРОПУСК"
          ? h("entry-open")
          : door.key.startsWith("ШЛЮЗ")
            ? s.airlocks >= Number(door.key.slice(-1))
            : door.key === "ОБУЧЕНИЕ"
              ? labDone(s)[3] || h("service-recovery")
              : door.key === "ТРИ ЯДРА"
                ? s.cores.length === 3
                : door.key === "СТРАЖ"
                  ? h("guardian-dead")
                  : false;
      door.openness = THREE.MathUtils.damp(door.openness, open ? 1 : 0, 3, dt);
      if (!this.initialized) door.openness = open ? 1 : 0;
      door.mesh.position.y = door.openness * 3.5;
      door.collider.enabled = door.openness < 0.94;
    }
    for (const web of this.layout.webs) {
      if (s.webs.includes(web.id)) {
        web.burn = Math.min(1, web.burn + (dt || 1) * 1.3);
        for (const child of web.mesh.children)
          if (child instanceof THREE.LineSegments) {
            const n = child.geometry.getAttribute("position").count,
              start = Math.floor((web.burn * n) / 2) * 2;
            child.geometry.setDrawRange(start, Math.max(0, n - start));
            const mat = child.material as THREE.LineBasicMaterial;
            mat.color.setRGB(1, 0.8 - web.burn * 0.6, 0.3 - web.burn * 0.25);
            mat.opacity = 1 - web.burn * 0.6;
            if (dt > 0 && web.burn < 0.96 && start < n) {
              const p = new THREE.Vector3()
                .fromBufferAttribute(
                  child.geometry.getAttribute("position"),
                  start,
                )
                .applyMatrix4(web.mesh.matrixWorld);
              this.plasmaEffects.burst(p, "web", false, 3, 0.6);
            }
          }
        web.mesh.visible = web.burn < 1;
        web.collider.enabled = false;
      }
    }
    this.cover.position.y = THREE.MathUtils.damp(
      this.cover.position.y,
      h("case-open") ? 3.5 : 1.6,
      3,
      dt || 1,
    );
    this.displayGun.visible = !h("plasma");
    (this.autoTarget.children[0] as THREE.Mesh).material = h("target-auto")
      ? this.materials.green
      : this.materials.cyan;
    (this.chargeTarget.children[0] as THREE.Mesh).material = h("target-charge")
      ? this.materials.green
      : this.materials.amber;
    this.stationCell.visible = s.stationSlot >= 0;
    this.pumpLights.forEach(
      (l, i) =>
        (l.material =
          s.station / 20 > i / 10
            ? this.materials.green
            : h("station-power")
              ? this.materials.amber
              : this.materials.dark),
    );
    this.field.visible = !h("b-ready");
    const fc = this.world.colliders.find((c) => c.name === "Силовое поле B")!;
    fc.enabled = !h("b-ready");
    this.apparatus.update(dt);
    for (let i = 0; i < 4; i++) {
      const led = this.ship.getObjectByName("coolant-level-" + i) as THREE.Mesh;
      if (led)
        led.material =
          (this.ship.userData.coolantFill ?? s.coolant) * 2 > i
            ? this.materials.cyan
            : this.materials.dark;
    }
    this.hatchDoor.rotation.y = THREE.MathUtils.damp(
      this.hatchDoor.rotation.y,
      s.hatch ? Math.PI * 0.52 : 0,
      2,
      dt || (!this.initialized ? 1 : 0),
    );
    this.hatchCollider.enabled = !s.hatch || this.hatchDoor.rotation.y < 1.4;
    this.initialized = true;
    if (this.ship.userData.partsAttached) return;
    const installing = this.animations.length > 0;
    this.cores.forEach((c, i) => {
      const letter = "ABC"[i];
      if (s.installed.includes(letter)) {
        c.visible = true;
        c.position.copy(this.sockets[i].position);
      } else if (!installing) c.visible = !s.cores.includes(letter);
    });
    if (s.nav) {
      this.navModule.visible = true;
      this.navModule.position.set(2.6, 1.3, -181);
    } else if (!installing) this.navModule.visible = !h("nav-picked");
    for (let i = 0; i < 2; i++)
      if (h("coolant-" + i))
        this.cylinders[i].position.set(2.85, 0, -177 + i * 0.6);
  }
  update(dt: number, active: boolean, camera: THREE.PerspectiveCamera) {
    dt = Math.min(0.1, Math.max(0, dt));
    const s = this.s,
      o = this.o,
      p = o.controller.body.position,
      player = new THREE.Vector3(p.x, p.y, p.z);
    this.guidance.update(
      s,
      dt,
      p,
      active &&
        !this.cinematic &&
        !this.dialogue.active &&
        !this.spiders.active.some((e) => Math.hypot(e.x - p.x, e.z - p.z) < 8),
    );
    if (active) {
      this.elapsed += dt;
      this.noticeTime = Math.max(0, this.noticeTime - dt);
      this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
      this.slowTime = Math.max(0, this.slowTime - dt);
      this.weaponKick = Math.max(0, this.weaponKick - dt);
      this.switchDip = Math.max(0, this.switchDip - dt);
      if (this.lastCartridge !== s.current) {
        if (this.lastCartridge >= 0) this.reloadMotion = 0.65;
        this.lastCartridge = s.current;
      }
      this.reloadMotion = Math.max(0, this.reloadMotion - dt);
      this.impactFlash = Math.max(0, this.impactFlash - dt);
      this.fireFlash = Math.max(0, this.fireFlash - dt);
      s.stageTime += dt;
      if (s.arrival < 6) s.arrival = Math.min(6, s.arrival + dt);
      this.soundClock += dt;
      if (this.soundClock > 1.5) {
        this.soundClock = 0;
        this.sound(
          s.stage === "ground"
            ? "hum"
            : s.stage === "epilogue"
              ? "hum"
              : "engine",
        );
      }
      this.dialogue.resume();
      this.dialogue.update(dt);
      if (this.dialogue.active) s.voiceTime = this.dialogue.elapsed;
      for (const a of [...this.animations]) {
        a.time += dt;
        a.update(THREE.MathUtils.smoothstep(a.time / a.duration, 0, 1));
        if (a.time >= a.duration) {
          this.animations.splice(this.animations.indexOf(a), 1);
          a.done();
        }
      }
    }
    this.arrival.setOpen(Math.max(0, Math.min(1, (s.arrival - 2) / 3)));
    if (s.arrival < 6) {
      Object.assign(p, { x: 0, y: 0, z: 6.1 });
      camera.position.set(0, 1.64, 6.1);
    }
    const play = active && !this.cinematic && s.stage === "ground";
    o.stats.actionCostsEnabled = play;
    o.controller.crouchEnabled = s.stage === "ground";
    o.controller.speedMultiplier =
      s.carrying >= 0
        ? 0.65
        : this.slowTime > 0
          ? 0.45
          : this.plasma.right
            ? 0.5
            : 1;
    o.controller.sprintAllowed =
      s.carrying < 0 && !this.plasma.right && this.slowTime <= 0;
    if (play) {
      if (
        hasLab(s, "plasma") &&
        !labDone(s)[3] &&
        s.cartridges.every((e) => e < 10) &&
        !hasLab(s, "service-recovery")
      ) {
        labFlag(s, "service-recovery");
        this.message(
          "Энергия на исходе. Аварийный служебный доступ к станции открыт: зарядите картридж и вернитесь к мишеням.",
        );
      }
      if (p.z < -39 && !hasLab(s, "spawn-first")) {
        this.spiders.activate("first");
        this.message(
          "Что-то шуршит. Вентиляционная решётка дрожит — держите монтировку наготове.",
        );
      }
      if (hasLab(s, "spawn-first") && !this.spiders.groupAlive("first"))
        labFlag(s, "first-clear");
      if (p.x > 5 && p.z < -58 && p.z > -90) {
        this.spiders.activate("insect");
        if (p.z < -77) this.spiders.activate("insect2");
        if (p.z < -71 && s.quiet === "unseen") {
          s.quiet = "active";
          this.message(
            "Тихий виварий: пройдите до дальнего выхода без выстрелов и бензопилы.",
          );
        }
        if (
          p.z < -84 &&
          s.webs.includes("insect-1") &&
          s.webs.includes("insect-2")
        )
          labFlag(s, "insect-clear");
      }
      if (s.quiet === "active" && p.x < 5 && p.z < -83 && p.z > -90) {
        s.quiet = "done";
        s.cartridges.push(40, 40);
        this.message("Тихий виварий пройден · +2 картриджа");
      }
      if (p.x < -6 && p.z < -80 && p.z > -103) this.spiders.activate("a");
      if (p.x < -6 && p.z < -106 && p.z > -130) this.spiders.activate("c");
      const boss = s.enemies.find((e) => e.id === "guardian")!;
      if (
        s.cores.length === 3 &&
        labDone(s)[3] &&
        labDone(s)[4] &&
        labDone(s)[5] &&
        p.z < -140 &&
        boss.mode === "sleep"
      ) {
        this.companion.expressions?.request('fear','guardian-awake',{x:boss.x,y:1.3,z:boss.z});
        boss.mode = "chase";
        boss.time = 2;
        this.sound("roar", boss.x, boss.z);
        this.message(
          "Страж ангара. Лапа и прыжок заранее предупреждаются. После прыжка цельтесь в брюхо.",
        );
      }
      if (this.held && s.tool === "saw") {
        this.noise();
        this.melee();
        const lock = new THREE.Vector3(0.8, 1.3, -174.8),
          dir = new THREE.Vector3();
        camera.getWorldDirection(dir);
        if (
          !s.hatch &&
          hasLab(s, "guardian-dead") &&
          s.fuel > 0 &&
          camera.position.distanceTo(lock) < 2.6 &&
          new THREE.Ray(camera.position, dir).distanceToPoint(lock) < 0.65
        ) {
          s.fuel = Math.max(0, s.fuel - dt * 3);
          this.ship.userData.cut = (this.ship.userData.cut ?? 0) + dt;
          if (this.ship.userData.cut >= 4) {
            s.hatch = true;
            this.message("Замок пропилен. Люк открывается.");
          }
        }
      }
      if (s.stationSlot >= 0) {
        s.station = Math.min(20, s.station + dt);
        if (s.station >= 20) {
          s.cartridges[s.stationSlot] = 40;
          s.stationSlot = -1;
          labFlag(s, "charged");
          this.sound("charge");
          this.message(
            "Зарядка завершена · 40 энергии. Пустые картриджи можно заряжать снова.",
          );
          o.save();
        }
      }
      if (s.carrying >= 0) {
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir);
        this.cylinders[s.carrying].position
          .copy(camera.position)
          .addScaledVector(dir, 0.65)
          .add(new THREE.Vector3(0.4, -1.1, 0));
      }
      if (readyShip(s) && s.courierWalk < 1 && !s.said.includes("meet")) {
        if (!this.courierExitPath) {
          this.courierExitPath = new ScriptedPath(
            [
              [19.7, 0, -190.5],
              [19.7, 0, -183.5],
              [19.7, 0, -175],
              [9, 0, -175],
              [9, 0, -176],
            ],
            this.world,
            0.28,
            1.8,
          );
          this.courierExitPath.index = s.courierExitIndex;
        }
        const before = this.courier.position.clone();
        const done = this.courierExitPath.update(
          this.courier.position,
          2.6,
          dt,
        );
        s.courierExitIndex = this.courierExitPath.index;
        s.courierWalk = done ? 1 : Math.max(0.001, s.courierExitIndex / 5);
        s.courierPosition = this.courier.position.toArray() as [
          number,
          number,
          number,
        ];
        this.hop.update(before.distanceTo(this.courier.position), dt);
        if (done) {
          this.message(
            "Попутчик вышел из служебного отсека. Поговорите с ним у трапа через E.",
          );
          o.save();
        }
      }
      if (s.said.includes("meet") && !s.courierAboard) {
        if (!this.courierPath) {
          this.courierPath = new ScriptedPath(
            [
              [9, 0, -173],
              [4, 0, -172],
              [0, 0, -172],
              [0, 0.24, -175],
              [1.3, 0.24, -177.5],
            ],
            this.world,
            0.28,
            1.8,
          );
          this.courierPath.index = s.courierPathIndex;
        }
        const before = this.courier.position.clone();
        if (this.courierPath.update(this.courier.position, 2.2, dt)) {
          s.courierAboard = true;
          o.save();
        }
        s.courierPathIndex = this.courierPath.index;
        s.courierPosition = this.courier.position.toArray() as [
          number,
          number,
          number,
        ];
        this.hop.update(before.distanceTo(this.courier.position), dt);
      }
      if (hasLab(s, "warm-start")) {
        const group = "warm" + s.wave;
        if (s.warmup < s.wave * 30)
          s.warmup = Math.min(s.wave * 30, s.warmup + dt);
        if (s.warmup >= s.wave * 30 && !this.spiders.groupAlive(group)) {
          if (s.wave < 3) {
            s.wave++;
            s.waveCheckpoint = (s.wave - 1) * 30;
            s.waveEnergy = [...s.cartridges];
            this.spiders.activate("warm" + s.wave);
            this.message("Вентиляция с другой стороны: волна " + s.wave + "/3");
            o.save();
          } else {
            s.stage = "boarding";
            s.stageTime = 0;
            this.message("Прогрев завершён. Поднимаемся на борт.");
            this.plasma.reset();
            this.held = false;
            o.save();
          }
        }
      }
    }
    this.plasma.update(active ? dt : 0, play && s.tool === "plasma");
    this.spiders.update(active ? dt : 0, player, play);
    if (active && o.stats.health <= 0) {
      o.stats.heal(100);
      if (hasLab(s, "warm-start") && s.stage === "ground") {
        s.warmup = s.waveCheckpoint;
        s.cartridges = [...s.waveEnergy];
        this.spiders.resetWave("warm" + s.wave);
        Object.assign(p, { x: 0, y: 0, z: -170 });
        this.message(
          "Оборона: начало текущей волны. Энергия восстановлена к контрольной точке.",
        );
      } else {
        Object.assign(p, { x: 0, y: 0, z: hasLab(s, "plasma") ? -63 : -40 });
        for (const e of this.spiders.active) {
          e.x = e.origin[0];
          e.z = e.origin[1] + 1.5;
          e.y = 0;
          e.mode = "rest";
          e.time = 3;
        }
        this.message(
          "Вы пришли в себя у служебного прохода. Уже найденные предметы сохранены.",
        );
      }
      o.save();
    }
    if(s.stage==='boarding')this.companion.expressions?.prepareBoarding(dt,active,this.world,camera);
    this.updateFollowers(active ? dt : 0, camera, play);
    this.updateFlight(active ? dt : 0, active, camera);
    this.sync(active ? dt : 0);
    advanceLabTracking(s);
    const q = this.quests.find((q) => q.id === s.tracked && !q.done);
    this.navigation.update(
      dt,
      player,
      q?.goal ?? null,
      s.tracked ?? "",
      s.stage === "ground" && !this.cinematic,
    );
    // View model follows camera without disabling depth or drawing hands. Near-wall clip is local to weapon visibility.
    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    const nearWall = this.world.segmentHit(
      camera.position,
      camera.position.clone().addScaledVector(direction, 0.7),
    );
    for (const [mesh, tool] of [
      [this.gun, "plasma"],
      [this.saw, "saw"],
      [this.crowbar, "crowbar"],
    ] as const) {
      mesh.visible =
        s.stage === "ground" && !this.cinematic && s.tool === tool && !nearWall;
      mesh.position
        .copy(camera.position)
        .add(
          new THREE.Vector3(
            tool === "plasma" ? 0.32 : 0.38,
            (tool === "plasma" ? -0.23 : -0.32) -
              Math.sin((Math.min(1, this.switchDip / 0.22) * Math.PI) / 2) *
                0.24,
            (tool === "plasma" ? -1.05 : -0.75) + this.weaponKick,
          ).applyQuaternion(camera.quaternion),
        );
      mesh.quaternion.copy(camera.quaternion);
      if (tool === "plasma") mesh.rotateY(0.68);
      if (tool === "crowbar") mesh.rotateZ(-0.4 - this.weaponKick * 2);
    }
    const sled = this.gun.getObjectByName("Cartridge sled");
    if (sled)
      sled.position.y =
        -0.19 - Math.sin((this.reloadMotion / 0.65) * Math.PI) * 0.12;
    const shutter = this.gun.getObjectByName("Heat shutter");
    if (shutter) shutter.position.y = 0.3 + s.heat * 0.045;
    const muzzle = this.gun
      .getObjectByName("Plasma muzzle")!
      .getWorldPosition(new THREE.Vector3());
    this.plasmaEffects.update(
      active ? dt : 0,
      muzzle,
      s.tool === "plasma" && s.stage === "ground" ? s.charge : 0,
      active && !this.cinematic,
    );
    for (const door of this.roofDoors) {
      const open = THREE.MathUtils.smoothstep(s.warmup, 78, 90);
      door.mesh.position.x = door.side * (2.5 + open * 5.3);
      door.collider.min.x = door.mesh.position.x - 2.5;
      door.collider.max.x = door.mesh.position.x + 2.5;
    }
    const damaged = s.stage === "damage" || s.stage === "crash";
    this.alarmLight.intensity = damaged
      ? 18 + Math.sin(this.elapsed * 11) * 12
      : 0;
    (this.alarmSign.material as THREE.MeshStandardMaterial).opacity = damaged
      ? Math.sin(this.elapsed * 8) > -0.4
        ? 1
        : 0.25
      : 0;
    this.sparks.visible = damaged;
    if (damaged) {
      const a = this.sparks.geometry.getAttribute(
        "position",
      ) as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        const t = (this.elapsed * 1.5 + i * 0.173) % 1;
        a.setXYZ(
          i,
          Math.sin(i * 9.1) * t * 0.7,
          t * 0.8 - t * t * 1.8,
          Math.cos(i * 7.3) * t * 0.7,
        );
      }
      a.needsUpdate = true;
    }
    this.ship.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === "Двигатель")
        (o.material as THREE.MeshStandardMaterial).emissiveIntensity =
          0.25 + (s.stage === "ground" ? s.warmup / 90 : 1) * 5;
    });
    this.gun.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === "Плазменное кольцо") {
        const mat = o.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity =
          s.lock > 0
            ? 0.2 + Math.sin(this.elapsed * 20) * 0.15
            : 1.5 + s.charge * 3 + this.fireFlash * 12;
      }
    });
    this.ventHat.rotation.y = Math.atan2(
      camera.position.x + 32,
      camera.position.z + 128,
    );
    for (const pool of this.scene.children)
      if (pool instanceof THREE.PointLight && pool.color.r > pool.color.g * 2)
        pool.intensity = 20 + (Math.sin(this.elapsed * 13) > 0.95 ? -9 : 0);
  }
  private updateFollowers(dt: number, camera: THREE.Camera, play: boolean) {
    const s = this.s,
      c = this.companion,
      player = this.o.controller.body.position;
    let walking = 0;
    if (this.forest.rabbitTamed) {
      const pet = this.o.rabbit;
      if (s.stage === "ground") {
        const before = pet.position.clone();
        pet.position.y = Math.max(0, pet.position.y - this.petHop.lift);
        if (
          play &&
          pet.position.distanceTo(new THREE.Vector3(player.x, 0, player.z)) > 2
        )
          this.petNav.move(
            pet.position,
            { x: player.x - 0.7, y: player.y, z: player.z + 0.7 },
            4,
            dt,
          );
        this.petHop.update(before.distanceTo(pet.position), dt);
        pet.position.y += this.petHop.lift;
        this.forest.rabbitPosition = pet.position.toArray() as [
          number,
          number,
          number,
        ];
      } else if (s.stage === "epilogue") {
        this.scene.add(pet);
        pet.position.set(120, 0, -228.5);
      } else {
        this.ship.add(pet);
        pet.position.set(0, 0.24, 2.3);
      }
      pet.rotation.y = Math.atan2(
        camera.position.x - pet.getWorldPosition(new THREE.Vector3()).x,
        camera.position.z - pet.getWorldPosition(new THREE.Vector3()).z,
      );
    }
    if (s.stage === "epilogue") {
      this.scene.add(c.root, this.courier);
      c.root.position.set(118.5, 0, -228);
      this.courier.position.set(121.5, 0, -228);
      c.update(camera, 0, dt > 0);
    } else if (s.stage === "ground") {
      const before = c.root.position.clone();
      if (play) {
        const target = hasLab(s, "warm-start")
          ? new THREE.Vector3(1.5, 0, -171)
          : new THREE.Vector3(player.x + 0.8, 0, player.z + 0.7);
        if (this.locomotion.follow(c.root.position.distanceTo(target)))
          this.companionNav.move(c.root.position, target, 3.8, dt);
      }
      walking = this.locomotion.clip(before.distanceTo(c.root.position), dt);
      const enemies: EnemySave[] = this.spiders.active.map((e) => ({
        id: e.id,
        x: e.x,
        y: e.y,
        z: e.z,
        hp: e.hp,
        timer: 0,
        attack: 0,
        aim: [e.x, 0.4, e.z],
      }));
      const attack = this.assist.update(
        dt,
        play,
        c.root.position,
        player,
        enemies,
        this.world,
        c.videos[3],
        (id) => {
          const e = s.enemies.find((e) => e.id === id);
          return !!e && this.spiders.hit(e, 12);
        },
      );
      c.update(camera, attack ? 3 : walking, play || this.dialogue.active);
      if (s.courierAboard) this.courier.position.set(1.3, 0.24, -177.5);
      if (s.courierWalk >= 1 && !s.said.includes("meet"))
        this.hop.update(0, dt);
    } else if (s.stage === "boarding") {
      if (!this.druunBoarding)
        this.druunBoarding = new ScriptedPath(
          [
            [0, 0, -172],
            [0, 0.24, -175],
            [-1.3, 0.24, -177.5],
          ],
          this.world,
          0.3,
          1.8,
        );
      const done = this.druunBoarding.update(c.root.position, 3.8, dt);
      if(done&&s.stageTime>=4&&!hasLab(s,'druun-ship-cheer')){
        c.expressions?.request('cheer','ship-boarding');
        if(c.expressions?.hasCompleted('ship-boarding')){labFlag(s,'druun-ship-cheer');this.o.save();}
      }
      c.update(camera, done ? 0 : 1, dt > 0);
      this.ship.add(this.courier);
      this.courier.position.set(1.3, 0.24, 1.5);
    } else {
      this.ship.add(c.root);
      c.root.position.set(-1.3, 0.24, 1.5);
      c.update(camera, 0, dt > 0);
      this.ship.add(this.courier);
      this.courier.position.set(1.3, 0.24, 1.5);
    }
    if (s.stage === "ground" || s.stage === "boarding")
      this.forest.companionPosition = c.root.position.toArray() as [
        number,
        number,
        number,
      ];
    this.courier.rotation.y = Math.atan2(
      camera.position.x - this.courier.getWorldPosition(new THREE.Vector3()).x,
      camera.position.z - this.courier.getWorldPosition(new THREE.Vector3()).z,
    );
    for (const mesh of this.courier.children)
      mesh.position.y = 0.95 + this.hop.lift;
  }
  private updateFlight(
    dt: number,
    active: boolean,
    camera: THREE.PerspectiveCamera,
  ) {
    const s = this.s,
      c = this.o.controller;
    if (s.stage === "ground") return;
    if (!this.ship.userData.partsAttached) {
      for (const part of [
        ...this.cores,
        ...this.cylinders,
        ...this.sockets,
        this.navModule,
      ])
        this.ship.attach(part);
      this.ship.userData.partsAttached = true;
    }
    if (s.stage === "boarding") {
      const t = THREE.MathUtils.smoothstep(s.stageTime / 4, 0, 1);
      camera.position.lerpVectors(
        new THREE.Vector3(c.body.position.x, 1.64, c.body.position.z),
        new THREE.Vector3(0, 1.88, -180),
        t,
      );
      camera.rotation.set(0, 0, 0);
      if (
        s.stageTime >= 4 &&
        (!this.companion.expressions||hasLab(s,'druun-ship-cheer'))&&
        this.companion.root.position.distanceTo(
          new THREE.Vector3(-1.3, 0.24, -177.5),
        ) < 0.4
      ) {
        s.stage = "ascent";
        s.stageTime = 0;
        this.sound("engine");
      }
    }
    if (s.stage === "ascent") {
      const t = THREE.MathUtils.smoothstep(s.stageTime / 9, 0, 1);
      this.ship.position.y = t * 70;
      this.ship.position.z = -179 - Math.max(0, (t - 0.85) / 0.15) * 12;
      camera.position
        .copy(this.ship.position)
        .add(new THREE.Vector3(0, 1.85, -1));
      camera.rotation.set(0.1 * Math.sin(t * Math.PI), 0, 0);
      if (s.stageTime >= 9) {
        s.stage = "departure";
        s.stageTime = 0;
        this.startVoice("depart");
        this.o.save();
      }
    }
    if (["departure", "eyes", "turret", "damage", "crash"].includes(s.stage)) {
      if (s.stage !== "crash") {
        this.ship.position.set(0, 70, -191);
        camera.position
          .copy(this.ship.position)
          .add(new THREE.Vector3(0, 1.85, -2));
      }
      if (s.stage === "departure" && s.said.includes("depart")) {
        s.stage = "eyes";
        s.stageTime = 0;
      }
      if (
        s.stage === "eyes" &&
        !s.said.includes("eyes") &&
        s.stageTime > 2 &&
        !this.dialogue.active
      )
        this.startVoice("eyes");
      if (s.stage === "eyes" && s.said.includes("eyes")) {
        c.lookEnabled = true;
        c.inputEnabled = true;
        c.setMovementEnabled(false);
        camera.rotation.set(c.pitch, c.yaw, 0);
      }
      if (s.stage === "turret") {
        // The roof-mounted gun's fixed optical station clears the physical cabin hull.
        camera.position
          .copy(this.ship.position)
          .add(new THREE.Vector3(0, 4.15, -3.6));
        const a = clampTurret(c.yaw, c.pitch);
        c.yaw = a.yaw;
        c.pitch = a.pitch;
        c.lookEnabled = true;
        c.inputEnabled = true;
        c.setMovementEnabled(false);
        camera.rotation.set(a.pitch, a.yaw, 0);
      }
      if (s.stage === "damage") {
        this.flight.held = false;
        this.soundClock = 0;
        this.ship.rotation.z = Math.sin(s.stageTime * 4) * 0.05;
        camera.rotation.z = this.o.reducedMotion
          ? 0
          : Math.sin(s.stageTime * 23) * 0.035;
        if (s.stageTime >= 5) {
          s.stage = "crash";
          s.stageTime = 0;
          this.sound("alarm");
          this.o.save();
        }
      }
      if (s.stage === "crash") {
        const t = Math.min(1, s.stageTime / 5);
        this.ship.position.set(t * 16, 70 - t * t * 65, -191 - t * 40);
        this.ship.rotation.z = Math.sin(t * 9) * 0.3;
        camera.position
          .copy(this.ship.position)
          .add(new THREE.Vector3(0, 1.85, -2));
        camera.rotation.set(
          this.o.reducedMotion ? 0 : t * 0.4,
          0,
          this.o.reducedMotion ? 0 : Math.sin(t * 20) * 0.15,
        );
        if (s.stageTime >= 4 && s.stageTime - dt < 4) this.sound("impact");
        if (s.stageTime >= 7) {
          s.stage = "epilogue";
          s.stageTime = 0;
          s.completed = true;
          this.createEpilogue();
          this.o.save();
        }
      }
    }
    if (s.stage === "epilogue") {
      this.createEpilogue();
      camera.position.set(120, 1.2, -225);
      camera.rotation.set(-0.06, 0, 0);
      this.companion.root.position.set(118.5, 0, -228);
      this.courier.position.set(121.5, 0, -228);
    }
    this.flight.update(dt, active, camera, this.ship);
  }
  private createEpilogue() {
    if (this.scene.userData.epilogue) return;
    this.scene.userData.epilogue = true;
    this.scene.fog = new THREE.FogExp2(0xa4b5af, 0.035);
    this.scene.background = new THREE.Color(0x879c99);
    this.scene.add(this.companion.root, this.courier);
    const m = this.models,
      M = this.materials,
      g = new THREE.Group();
    g.name = "Село Молочное / arrival only — not next season";
    this.scene.add(g);
    m.box(g, 120, -0.12, -235, 60, 0.24, 60, M.floor);
    for (const x of [105, 135]) {
      m.box(g, x, 1.5, -242, 8, 3, 7, M.wall);
      const roof = m.box(g, x, 3.4, -242, 9, 0.3, 8, M.dark);
      roof.rotation.z = x < 120 ? 0.12 : -0.12;
      m.label(g, "СЕЛО МОЛОЧНОЕ", x, 2, -238.4, 5, 0.6);
    }
    m.label(g, "МУРИНО ПОЗАДИ\nДАЛЬШЕ — НОВЫЙ СЕЗОН", 120, 2.5, -232, 5, 1);
    const light = new THREE.HemisphereLight(0xc1d2c4, 0x56635a, 2);
    g.add(light);
    this.ship.position.set(129, 0.2, -232);
    this.ship.rotation.set(0.2, 0.6, -0.35);
  }
  dispose() {
    this.scene.environment?.dispose();
    this.plasmaEffects.dispose();
    this.pause();
    this.dialogue.cancel();
    this.o.audio.setNarrating(false);
    this.disconnects.forEach((d) => d());
    for (const a of [this.meeting, this.departure, this.eyes]) {
      a.removeAttribute("src");
      a.load();
    }
    this.o.controller.speedMultiplier = 1;
    this.o.controller.sprintAllowed = true;
    this.o.controller.body.height = 1.78;
    this.o.controller.crouchEnabled = false;
    this.navigation.dispose();
  }
}
