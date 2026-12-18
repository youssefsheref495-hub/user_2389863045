import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GameAudioEngine } from './audio';
import {
  buildCoinModel,
  buildGangEnemyModel,
  buildMedkitModel,
  buildMissionBeacon,
  buildNpcPedestrian,
  buildPoliceChopper,
  buildPoliceModel,
  buildTommyVercettiModel,
  buildVehicleModel,
  type GangEnemy,
  type HumanRig,
  type NpcPedestrian,
  type PoliceChopper,
} from './models';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import type {
  BuildingCollider,
  CameraMode,
  CollectibleItem,
  DrivableVehicle,
  GamePhase,
  GraphicsPreset,
  HudSnapshot,
  MinimapBlip,
  MissionHudState,
  PoliceUnit,
  RadioStationId,
  ShopPromptState,
  TimeOfDay,
  WeaponId,
} from './types';
import { buildAbnubCity, getDistrictName, type CityWorldResult } from './world';

const HIGH_SCORE_KEY = 'gta_mini_abnub_highscore_v2';
const OWNED_PROPS_KEY = 'gta_vice_abnub_props_v1';
const VICE_PAINT_COLORS = [0xf43f8e, 0x06b6d4, 0xfbbf24, 0x8b5cf6, 0x10b981, 0xf8fafc];

const RADIO_LABELS: Record<RadioStationId, string> = {
  flash_fm: 'Flash FM 88.3',
  v_rock: 'V-Rock 101.7',
  fever_105: 'Fever 105.5',
  off: 'الراديو مغلق',
};

// Module-scope reusable scratch math objects (zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3(0, 1.5, 0);

interface VirtualInputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  brake: boolean;
  sprint: boolean;
}

interface VehiclePhysicsState {
  velY: number;
  grounded: boolean;
  wasOnRamp: boolean;
  stuntAwarded: boolean;
  prevSpeed: number;
}

interface ProjectilePooled {
  mesh: THREE.Mesh;
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  fromPlayer: boolean;
}

interface SparkPooled {
  mesh: THREE.Mesh;
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

interface CarTransitionState {
  mode: 'enter' | 'exit';
  car: DrivableVehicle;
  timer: number;
  duration: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
}

interface MissionDef {
  title: string;
  reward: number;
  timeLimit: number | null;
  waypoints: [number, number][];
  objectivePrefix: string;
  triggerWanted?: number;
  requireEscapePolice?: boolean;
}

const MISSIONS: MissionDef[] = [
  {
    title: 'توصيلة كورنيش النيل',
    reward: 800,
    timeLimit: 60,
    waypoints: [[100, -30]],
    objectivePrefix: 'توجه سريعاً إلى كافيه كورنيش النيل المضيء قبل انتهاء الوقت',
  },
  {
    title: 'عبور الكوبري الأوسط إلى النخيل',
    reward: 1300,
    timeLimit: 75,
    waypoints: [
      [106, 0],
      [168, 0],
      [200, 0],
    ],
    objectivePrefix: 'اعبر كوبري النيل الأوسط وصولاً إلى قلب المدينة الشرقية',
  },
  {
    title: 'سباق الجسور الثلاثة الكبرى',
    reward: 1900,
    timeLimit: 120,
    waypoints: [
      [168, -60],
      [200, 0],
      [168, 60],
      [0, 12],
    ],
    objectivePrefix: 'انطلق عبر الجسر الشمالي والجنوبي وعد بالسرعة القصوى إلى ميدان أبنوب',
  },
  {
    title: 'استرداد الحقيبة السرية',
    reward: 1800,
    timeLimit: 100,
    waypoints: [
      [-45, -90],
      [0, 12],
    ],
    objectivePrefix: 'اجمع الشحنة من السوق القديم ثم عد إلى ميدان أبنوب',
    triggerWanted: 2,
  },
  {
    title: 'مطاردة الكوبري العلوي الشرقي',
    reward: 2200,
    timeLimit: 95,
    waypoints: [
      [200, -76],
      [200, 0],
      [200, 76],
      [230, -15],
    ],
    objectivePrefix: 'اصعد الكوبري العلوي السريع في مدينة النخيل حتى فندق النخيل',
    triggerWanted: 2,
  },
  {
    title: 'تطهير نادي ماليبو والمارينا',
    reward: 2500,
    timeLimit: 115,
    waypoints: [
      [185, -45],
      [215, -45],
    ],
    objectivePrefix: 'تسلل إلى نادي ماليبو والمارينا الشرقية لتصفية نفوذ العصابة',
    triggerWanted: 2,
  },
  {
    title: 'تأمين مول ومستشفى النخيل',
    reward: 2700,
    timeLimit: 110,
    waypoints: [
      [215, 15],
      [185, 15],
      [104, 0],
    ],
    objectivePrefix: 'تجهّز بالدرع من مول فايس وتوجه للمستشفى ثم عد عبر الكوبري الرئيسي',
  },
  {
    title: 'الهروب الكبير من الشرطة',
    reward: 3200,
    timeLimit: null,
    waypoints: [[260, 90]],
    objectivePrefix: 'اهرب عبر الجسور إلى أقصى شرق مدينة النخيل وتخلص من مطاردة 3 نجوم',
    triggerWanted: 3,
    requireEscapePolice: true,
  },
  {
    title: 'عملية الزعيم في المدينتين',
    reward: 5000,
    timeLimit: null,
    waypoints: [
      [-60, 0],
      [130, 0],
      [230, -60],
      [-75, 52],
    ],
    objectivePrefix: 'اقتحم بنك الغرب واعبر الكوبري إلى الشرق ثم عد للقصر وتخلص من المروحية',
    triggerWanted: 4,
    requireEscapePolice: true,
  },
];

export class AbnubGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private audio = new GameAudioEngine();
  private world: CityWorldResult;
  private isSoftwareGl: boolean;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  // Tommy Vercetti (200-bone skeleton)
  private playerRig: HumanRig;
  private playerPos = new THREE.Vector3(0, 0, 14);
  private playerVelY = 0;
  private playerGrounded = true;
  private playerAngle = Math.PI;
  private walkAnimTime = 0;

  // Weapons, ADS Aiming & Combat State
  private weapon: WeaponId = 'pistol';
  private unlockedWeapons: WeaponId[] = ['fists', 'bat', 'pistol'];
  private ammo: Record<WeaponId, number> = {
    fists: 999,
    bat: 999,
    pistol: 42,
    smg: 0,
  };
  private attackCooldown = 0;
  private attackAnimTimer = 0;
  private muzzleFlashTimer = 0;
  private attackHeld = false;
  private aiming = false;
  private recoilOffset = 0;
  private ammuBuyTier = 0;

  // Pooled Projectiles, Sparks & Brass Shell Casings (Zero GC)
  private projectiles: ProjectilePooled[] = [];
  private sparks: SparkPooled[] = [];
  private shells: SparkPooled[] = [];

  private vehicles: DrivableVehicle[] = [];
  private vehicleInitialSpots: [number, number, number, boolean][] = [];
  private vehiclePhys = new Map<DrivableVehicle, VehiclePhysicsState>();
  private paintCycleIndex = 0;
  private activeVehicle: DrivableVehicle | null = null;
  private carTransition: CarTransitionState | null = null;
  private carDoorTimers = new Map<DrivableVehicle, number>();
  private bumpCooldown = 0;
  private headlightsOn = true;
  private policeUnits: PoliceUnit[] = [];
  private policeChopper: PoliceChopper;
  private gangEnemies: GangEnemy[] = [];
  private npcs: NpcPedestrian[] = [];
  private collectibles: CollectibleItem[] = [];
  private colliders: BuildingCollider[] = [];

  // Properties & Economy
  private ownedPropertyIds = new Set<string>();
  private passiveIncomeTimer = 0;
  private nearShopPrompt: ShopPromptState | null = null;
  private gangsDefeated = 0;
  private policeDisabled = 0;
  private stuntJumpsCompleted = 0;

  // Radio
  private radioStation: RadioStationId = 'flash_fm';

  // Mission Beacons & State
  private missionStartPos = new THREE.Vector3(-12, 0, 12);
  private missionStartBeacon: THREE.Group;
  private missionTargetBeacon: THREE.Group;
  private missionActive = false;
  private missionIndex = 0;
  private missionStep = 0;
  private missionTimeLeft: number | null = null;
  private missionReachedSafeSpot = false;
  private missionsCompletedCount = 0;
  private completedFlashTitle: string | null = null;
  private completedReward = 0;
  private completedFlashTimer = 0;
  private missionReTriggerCooldown = 0;

  // Interactive Landmark Cooldowns, Interiors & Toast
  private sprayCooldown = 0;
  private cafeCooldown = 0;
  private interiorCooldown = 0;
  private activeInteriorName: string | null = null;
  private fountainNotified = false;
  private interactionToast: string | null = null;
  private interactionToastTimer = 0;

  private keys: Record<string, boolean> = {};
  private virtualInput: VirtualInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    brake: false,
    sprint: false,
  };
  private analogX = 0;
  private analogY = 0;

  private camOrbitAngle = 0;
  private camPitch = 0.28;
  private camZoomOffset = 0;
  private activeCameraPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;

  private phase: GamePhase = 'intro';
  private introTimer = 0;
  private readonly introDuration = 16.5;
  private wastedTimer = 0;
  private readonly wastedDuration = 3.6;
  private timeOfDay: TimeOfDay = 'sunset';
  private cameraMode: CameraMode = 'chase';
  private graphicsPreset: GraphicsPreset = 'ultra';

  private money = 600;
  private highScore = 0;
  private wanted = 0;
  private peakWanted = 0;
  private wantedCooldown = 0;
  private health = 100;
  private armor = 50;
  private coinsCollected = 0;
  private runElapsed = 0;
  private lastRunStats: HudSnapshot['lastRunStats'] = null;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hudEmitAccum = 0;
  private sirenTimer = 0;
  private damageCooldown = 0;
  private speedWantedAccum = 0;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    try {
      const saved = localStorage.getItem(HIGH_SCORE_KEY);
      if (saved) this.highScore = Math.max(0, parseInt(saved, 10) || 0);
      const savedProps = localStorage.getItem(OWNED_PROPS_KEY);
      if (savedProps) {
        const parsed = JSON.parse(savedProps) as string[];
        if (Array.isArray(parsed)) parsed.forEach((id) => this.ownedPropertyIds.add(id));
      }
    } catch {
      this.highScore = 0;
    }

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.70;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      65,
      (container.clientWidth || window.innerWidth) /
        (container.clientHeight || window.innerHeight),
      0.2,
      780
    );

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.hemiLight = new THREE.HemisphereLight(0xf9a8d4, 0x3b1d5a, 0.36);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffb478, 0.88);
    this.sunLight.position.set(-75, 32, 55);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -52;
    this.sunLight.shadow.camera.right = 52;
    this.sunLight.shadow.camera.top = 52;
    this.sunLight.shadow.camera.bottom = -52;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x22d3ee, 0.38);
    this.rimLight.position.set(60, 30, -60);
    this.scene.add(this.rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.world = buildAbnubCity(this.scene, this.textures, !this.isSoftwareGl);
    this.colliders = this.world.colliders;

    // Color owned property pads emerald
    this.syncPropertyPadColors();

    // Tommy Vercetti (200-bone hierarchical skeleton + high-res face & skin texture)
    this.playerRig = buildTommyVercettiModel(
      this.textures.contactShadow,
      this.textures.hawaiianShirt,
      this.textures.skinDetail
    );
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerAngle;
    this.scene.add(this.playerRig.group);
    this.syncHeldWeaponMesh();

    // Mission Beacons
    this.missionStartBeacon = buildMissionBeacon(0xf43f8e);
    this.missionStartBeacon.position.copy(this.missionStartPos);
    this.scene.add(this.missionStartBeacon);

    this.missionTargetBeacon = buildMissionBeacon(0x22d3ee);
    this.missionTargetBeacon.visible = false;
    this.scene.add(this.missionTargetBeacon);

    // Police Chopper
    this.policeChopper = buildPoliceChopper();
    this.scene.add(this.policeChopper.group);

    this.initParticlePools();
    this.spawnVehicles();
    this.spawnPoliceFleet();
    this.spawnGangEnemies();
    this.spawnNpcs();
    this.spawnCollectibles();
    this.applyTimeOfDay('sunset');

    if (!this.isSoftwareGl) {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.35, 0.92);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    this.audio.setIntroMusic(true);
    this.audio.setRadioStation(this.radioStation);

    this.camera.position.set(82, 18, 45);
    this.camera.lookAt(110, 4, -10);
    _camCurrentLook.set(110, 4, -10);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.clock.start();
    this.tick();
  }

  private initParticlePools(): void {
    const bulletGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(bulletGeo, bulletMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        damage: 25,
        fromPlayer: true,
      });
    }

    const sparkGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    for (let i = 0; i < 24; i++) {
      const sparkMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf97316 : 0xfef08a });
      const mesh = new THREE.Mesh(sparkGeo, sparkMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
      });
    }

    // Brass Bullet Shell Casings
    const shellGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.1, 6);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 });
    for (let i = 0; i < 20; i++) {
      const mesh = new THREE.Mesh(shellGeo, shellMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shells.push({
        mesh,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
      });
    }
  }

  private syncPropertyPadColors(): void {
    for (const p of this.world.properties) {
      p.padMat.color.setHex(this.ownedPropertyIds.has(p.id) ? 0x10b981 : 0xec4899);
    }
  }

  private syncHeldWeaponMesh(): void {
    if (this.playerRig.weaponBat) this.playerRig.weaponBat.visible = this.weapon === 'bat';
    if (this.playerRig.weaponPistol) this.playerRig.weaponPistol.visible = this.weapon === 'pistol';
    if (this.playerRig.weaponSmg) this.playerRig.weaponSmg.visible = this.weapon === 'smg';
  }

  private spawnVehicles(): void {
    const configs = [
      {
        id: 'vice_coupe',
        nameAr: 'إنفرنوس وردية رياضية',
        color: 0xf43f8e,
        x: 0,
        z: 18.5,
        angle: Math.PI / 2,
        maxSpeed: 37,
        accel: 26,
        handling: 2.75,
      },
      {
        id: 'abnub_taxi',
        nameAr: 'تاكسي فايس أبنوب',
        color: 0xfbbf24,
        x: 30,
        z: -12,
        angle: 0,
        maxSpeed: 30,
        accel: 21,
        handling: 2.5,
        isTaxi: true,
      },
      {
        id: 'teal_comet',
        nameAr: 'كوميت تركواز كلاسيك',
        color: 0x06b6d4,
        x: -30,
        z: 15,
        angle: Math.PI,
        maxSpeed: 34,
        accel: 24,
        handling: 2.6,
      },
      {
        id: 'sunset_pickup',
        nameAr: 'دفع رباعي بنفسجية',
        color: 0x8b5cf6,
        x: 60,
        z: 30,
        angle: -Math.PI / 2,
        maxSpeed: 29,
        accel: 20,
        handling: 2.3,
        isPickup: true,
      },
      // Autonomous City Traffic Vehicles (Hijackable!)
      {
        id: 'traffic_1',
        nameAr: 'شيتا توربو مدنية',
        color: 0xef4444,
        x: 30,
        z: 45,
        angle: 0,
        maxSpeed: 33,
        accel: 23,
        handling: 2.6,
        isTraffic: true,
      },
      {
        id: 'traffic_2',
        nameAr: 'تاكسي كوفمان متحرك',
        color: 0xfacc15,
        x: -60,
        z: -45,
        angle: Math.PI,
        maxSpeed: 30,
        accel: 21,
        handling: 2.5,
        isTaxi: true,
        isTraffic: true,
      },
      {
        id: 'traffic_3',
        nameAr: 'ستينجر بيضاء',
        color: 0xf8fafc,
        x: -45,
        z: 60,
        angle: Math.PI / 2,
        maxSpeed: 34,
        accel: 24,
        handling: 2.6,
        isTraffic: true,
      },
      {
        id: 'traffic_4',
        nameAr: 'بانشي خضراء استوائية',
        color: 0x10b981,
        x: 60,
        z: -30,
        angle: -Math.PI / 2,
        maxSpeed: 35,
        accel: 25,
        handling: 2.7,
        isTraffic: true,
      },
      // East Palm City Vehicles & Traffic
      {
        id: 'east_infernus',
        nameAr: 'إنفرنوس ذهبية (المدينة الشرقية)',
        color: 0xf59e0b,
        x: 170,
        z: -30,
        angle: Math.PI / 2,
        maxSpeed: 38,
        accel: 27,
        handling: 2.8,
      },
      {
        id: 'east_malibu_spider',
        nameAr: 'سيارة ماليبو مكشوفة',
        color: 0xec4899,
        x: 200,
        z: -60,
        angle: 0,
        maxSpeed: 35,
        accel: 24,
        handling: 2.65,
      },
      {
        id: 'east_traffic_1',
        nameAr: 'كوبيه المدينة الشرقية',
        color: 0x38bdf8,
        x: 230,
        z: 30,
        angle: Math.PI,
        maxSpeed: 33,
        accel: 23,
        handling: 2.6,
        isTraffic: true,
      },
      {
        id: 'east_traffic_2',
        nameAr: 'تاكسي النخيل الشرقي',
        color: 0xfacc15,
        x: 170,
        z: 60,
        angle: -Math.PI / 2,
        maxSpeed: 31,
        accel: 22,
        handling: 2.5,
        isTaxi: true,
        isTraffic: true,
      },
    ];

    this.vehicleInitialSpots = configs.map((c) => [c.x, c.z, c.angle, Boolean(c.isTraffic)]);
    configs.forEach((cfg) => {
      const v = buildVehicleModel(cfg, this.textures.contactShadow);
      v.isTraffic = Boolean(cfg.isTraffic);
      if (v.isTraffic) v.speed = 11.5;
      this.scene.add(v.group);
      this.vehicles.push(v);
      this.carDoorTimers.set(v, 0);
      this.vehiclePhys.set(v, {
        velY: 0,
        grounded: true,
        wasOnRamp: false,
        stuntAwarded: false,
        prevSpeed: v.speed,
      });
    });
  }

  private spawnPoliceFleet(): void {
    for (let i = 0; i < 3; i++) {
      const unit = buildPoliceModel(this.textures.contactShadow, i === 0 && !this.isSoftwareGl);
      unit.group.visible = false;
      this.scene.add(unit.group);
      this.policeUnits.push(unit);
    }
  }

  private spawnGangEnemies(): void {
    const spots: [number, number][] = [
      [-60, -86],
      [-55, -94],
      [25, -88],
      [34, -92],
      [-86, 30],
      [82, 58],
      [-26, 78],
      [56, -62],
      [188, -50],
      [212, -52],
      [234, 42],
      [172, 72],
    ];
    spots.forEach(([gx, gz], idx) => {
      const gang = buildGangEnemyModel(idx, this.textures.contactShadow, gx, gz);
      this.scene.add(gang.rig.group);
      this.gangEnemies.push(gang);
    });
  }

  private spawnNpcs(): void {
    const spots: [number, number][] = [
      [101.5, -45],
      [101.5, -5],
      [101.5, 35],
      [101.5, 75],
      [7, 25],
      [-7, -25],
      [25, 7],
      [-25, -7],
      [37, 45],
      [-37, -45],
      [67, -20],
      [-67, 20],
      [7, -75],
      [-7, 75],
      [162, -20],
      [162, 22],
      [178, -38],
      [208, -35],
      [224, 24],
      [194, 40],
      [238, -22],
      [252, 18],
    ];
    spots.forEach(([nx, nz], idx) => {
      const npc = buildNpcPedestrian(
        idx,
        this.textures.contactShadow,
        nx,
        nz,
        this.textures.skinDetail
      );
      this.scene.add(npc.rig.group);
      this.npcs.push(npc);
    });
  }

  private spawnCollectibles(): void {
    const roadOffsets = [-90, -60, -30, 0, 30, 60, 90, 170, 200, 230, 260];
    let id = 1;

    for (let i = 0; i < 34; i++) {
      const onRoadX = i % 2 === 0;
      const rx = onRoadX
        ? roadOffsets[(i * 3) % roadOffsets.length]
        : i % 3 === 0
          ? 162 + ((i * 29) % 95)
          : -85 + ((i * 37) % 175);
      const rz = onRoadX
        ? -85 + ((i * 41) % 175)
        : [-90, -60, -30, 0, 30, 60, 90][(i * 5) % 7];

      const pos = this.findSafeSpot(rx, rz);
      const group = buildCoinModel(this.textures.contactShadow);
      group.position.copy(pos);
      this.scene.add(group);
      this.collectibles.push({
        id: id++,
        kind: 'coin',
        value: 150,
        group,
        position: pos,
        collected: false,
        respawnTimer: 0,
      });
    }

    const medLocations: [number, number][] = [
      [0, -30],
      [60, 0],
      [-60, 0],
      [90, 60],
      [170, 0],
      [230, 30],
      [200, -90],
    ];
    medLocations.forEach(([mx, mz]) => {
      const pos = this.findSafeSpot(mx, mz);
      const group = buildMedkitModel(this.textures.contactShadow);
      group.position.copy(pos);
      this.scene.add(group);
      this.collectibles.push({
        id: id++,
        kind: 'medkit',
        value: 35,
        group,
        position: pos,
        collected: false,
        respawnTimer: 0,
      });
    });
  }

  private findSafeSpot(x: number, z: number): THREE.Vector3 {
    let sx = THREE.MathUtils.clamp(x, -104, 264);
    let sz = THREE.MathUtils.clamp(z, -104, 104);
    if (sx > 102 && sx < 158) {
      sx = sx < 130 ? 96 : 164;
    }
    for (const c of this.colliders) {
      if (sx > c.minX - 2 && sx < c.maxX + 2 && sz > c.minZ - 2 && sz < c.maxZ + 2) {
        sx = c.maxX + 3.5 <= 102 || c.maxX >= 158 ? c.maxX + 3.5 : c.minX - 3.5;
      }
    }
    return new THREE.Vector3(sx, 0, sz);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked && this.attackHeld) {
      this.setAttackHeld(false);
    }
    this.emitHud();
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    e.preventDefault();
    this.camZoomOffset = THREE.MathUtils.clamp(this.camZoomOffset + e.deltaY * 0.004, -2.2, 4.5);
  };

  private handleContextMenu = (e: Event): void => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private handleContextRestored = (): void => {
    this.clock.start();
    this.tick();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : this.graphicsPreset === 'ultra' ? Math.min(window.devicePixelRatio, 2) : 1
    );
    this.composer?.setSize(width, height);
    this.bloomPass?.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    this.keys[k] = true;

    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }

    if (this.phase === 'intro' && (k === ' ' || k === 'enter' || k === 'escape')) {
      this.skipIntroToMenu();
      return;
    }

    if (this.phase === 'playing') {
      if (k === 'e' || k === 'enter') {
        this.toggleVehicle();
      } else if (k === 'c') {
        this.cycleCameraMode();
      } else if (k === 'm') {
        if (!this.missionActive) this.startMission();
      } else if (k === 'q') {
        this.cycleWeapon();
      } else if (k === '1') {
        this.selectWeapon('fists');
      } else if (k === '2') {
        this.selectWeapon('bat');
      } else if (k === '3') {
        this.selectWeapon('pistol');
      } else if (k === '4') {
        this.selectWeapon('smg');
      } else if (k === 'r') {
        this.cycleRadio();
      } else if (k === 'b') {
        this.triggerShopAction();
      } else if (k === 'l') {
        this.toggleHeadlights();
      } else if (k === 'z') {
        this.setAiming(true);
      } else if (k === 'f') {
        this.triggerAttack();
      } else if (k === ' ' && !this.activeVehicle && this.playerGrounded) {
        this.playerVelY = 7.6;
        this.playerGrounded = false;
        this.audio.playJump();
      } else if (k === 'escape' || k === 'p') {
        this.setPaused(true);
      }
    } else if (this.phase === 'paused' && (k === 'escape' || k === 'p')) {
      this.setPaused(false);
    } else if (this.phase === 'wasted' && (k === ' ' || k === 'enter') && this.wastedTimer >= 2.2) {
      this.respawnFromHospital();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    this.keys[k] = false;
    if (k === 'z') {
      this.setAiming(false);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.ensureStarted();
    if (this.phase === 'playing') {
      if (e.pointerType === 'mouse' && !this.pointerLocked) {
        try {
          const promise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
          if (promise && typeof promise.catch === 'function') {
            promise.catch(() => {});
          }
        } catch {
          // Pointer lock blocked in nested iframe; drag-look remains active
        }
      }
      if (e.button === 2) {
        this.setAiming(true);
        return;
      }
      if (e.button === 0) {
        this.setAttackHeld(true);
        if (!this.pointerLocked && this.activeCameraPointerId === null) {
          this.activeCameraPointerId = e.pointerId;
          this.lastPointerX = e.clientX;
          this.lastPointerY = e.clientY;
        }
        return;
      }
    }
    if (this.activeCameraPointerId !== null) return;
    this.activeCameraPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (this.pointerLocked) {
      this.camOrbitAngle -= e.movementX * 0.0028;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0022, -0.12, 0.72);
      return;
    }
    if (this.activeCameraPointerId !== e.pointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camOrbitAngle -= dx * 0.0065;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, -0.12, 0.72);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.button === 2) {
      this.setAiming(false);
    }
    if (e.button === 0 && this.attackHeld) {
      this.setAttackHeld(false);
    }
    if (this.activeCameraPointerId === e.pointerId) {
      this.activeCameraPointerId = null;
    }
  };

  // --- Public UI Controls ---

  public unlockAudio(): void {
    this.audio.ensureStarted();
  }

  public skipIntroToMenu(): void {
    this.audio.ensureStarted();
    this.audio.setIntroC64Mode(false);
    this.phase = 'menu';
    this.introTimer = this.introDuration;
    this.emitHud();
  }

  public replayIntro(): void {
    this.audio.ensureStarted();
    this.audio.setIntroMusic(true);
    this.audio.setIntroC64Mode(true);
    this.introTimer = 0;
    this.phase = 'intro';
    this.emitHud();
  }

  public startGame(): void {
    this.audio.ensureStarted();
    this.audio.setIntroMusic(false);
    this.audio.setIntroC64Mode(false);
    this.resetWorldState();
    this.phase = 'playing';
    this.showToast('أهلاً تومي فيرسيتي! قاتل العصابة، زر الشاطئ والميناء والمنارة، واستمع للراديو');
    this.emitHud();
  }

  public respawnFromHospital(): void {
    if (this.phase !== 'wasted') return;
    this.audio.ensureStarted();
    const fee = Math.min(this.money, 100);
    this.money -= fee;
    this.health = 100;
    this.armor = 25;
    this.wanted = 0;
    this.wantedCooldown = 0;
    this.wastedTimer = 0;
    this.activeVehicle = null;
    this.carTransition = null;
    this.aiming = false;
    this.attackHeld = false;

    const hosp = this.world.enterableBuildings.find((b) => b.kind === 'hospital');
    if (hosp) {
      this.playerPos.set(hosp.doorCenter.x - 4.5, 0, hosp.doorCenter.z);
    } else {
      this.playerPos.set(170, 0, 15);
    }
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.playerAngle = Math.PI;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.set(0, this.playerAngle, 0);
    this.camera.rotation.z = 0;

    this.phase = 'playing';
    this.showToast(
      fee > 0
        ? `خرجت من مستشفى فايس الشرقي (-$${fee} مصاريف علاج)`
        : 'خرجت من مستشفى فايس الشرقي بصحة كاملة!'
    );
    this.emitHud();
  }

  public startMission(): void {
    if (this.phase !== 'playing' || this.missionActive) return;
    this.audio.ensureStarted();
    const def = MISSIONS[this.missionIndex % MISSIONS.length];
    this.missionActive = true;
    this.missionStep = 0;
    this.missionTimeLeft = def.timeLimit;
    this.missionReachedSafeSpot = false;
    this.missionStartBeacon.visible = false;

    const [tx, tz] = def.waypoints[0];
    const beaconY = this.getSurfaceHeightAt(tx, tz, 4.5).height;
    this.missionTargetBeacon.position.set(tx, beaconY, tz);
    this.missionTargetBeacon.visible = true;

    if (def.triggerWanted) {
      this.raiseWanted(def.triggerWanted);
    }
    this.audio.playCoin();
    this.emitHud();
  }

  public cancelMission(): void {
    if (!this.missionActive) return;
    this.missionActive = false;
    this.missionTimeLeft = null;
    this.missionTargetBeacon.visible = false;
    this.missionStartBeacon.visible = true;
    this.missionReTriggerCooldown = 2.8;
    this.emitHud();
  }

  public triggerJump(): void {
    if (this.phase === 'playing' && !this.activeVehicle && this.playerGrounded) {
      this.playerVelY = 7.6;
      this.playerGrounded = false;
      this.audio.playJump();
    }
  }

  public cycleWeapon(): void {
    if (this.phase !== 'playing') return;
    const idx = this.unlockedWeapons.indexOf(this.weapon);
    this.weapon = this.unlockedWeapons[(idx + 1) % this.unlockedWeapons.length];
    this.syncHeldWeaponMesh();
    this.audio.playDoor();
    this.emitHud();
  }

  public selectWeapon(id: WeaponId): void {
    if (!this.unlockedWeapons.includes(id)) return;
    this.weapon = id;
    this.syncHeldWeaponMesh();
    this.audio.playDoor();
    this.emitHud();
  }

  public cycleRadio(): void {
    const stations: RadioStationId[] = ['flash_fm', 'v_rock', 'fever_105', 'off'];
    const next = stations[(stations.indexOf(this.radioStation) + 1) % stations.length];
    this.radioStation = next;
    this.audio.setRadioStation(next);
    this.showToast(`الراديو: ${RADIO_LABELS[next]}`, 2.2);
    this.emitHud();
  }

  public setAiming(active: boolean): void {
    const canAim = !this.activeVehicle && (this.weapon === 'pistol' || this.weapon === 'smg');
    const next = active && canAim;
    if (this.aiming === next) return;
    this.aiming = next;
    this.emitHud();
  }

  public toggleHeadlights(): void {
    this.headlightsOn = !this.headlightsOn;
    this.syncVehicleLights();
    this.audio.playDoor();
    this.showToast(
      this.headlightsOn ? 'كشافات السيارة: شغالة (عالي)' : 'كشافات السيارة: مطفأة',
      2.0
    );
    this.emitHud();
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    this.graphicsPreset = preset;
    if (!this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        preset === 'ultra' ? Math.min(window.devicePixelRatio, 2) : 1
      );
      this.renderer.shadowMap.enabled = preset === 'ultra';
      this.sunLight.castShadow = preset === 'ultra';
    }
    this.showToast(
      preset === 'ultra' ? 'وضع الجرافيك: Ultra الواقعي (Bloom + Shadows)' : 'وضع الجرافيك: High السريع',
      2.6
    );
    this.emitHud();
  }

  public setAttackHeld(held: boolean): void {
    this.attackHeld = held;
    if (held) this.triggerAttack();
  }

  private spawnShellCasing(x: number, y: number, z: number, angle: number): void {
    const sh = this.shells.find((s) => !s.active);
    if (!sh) return;
    sh.active = true;
    sh.life = 1.6;
    sh.pos.set(x, y, z);
    const sideX = Math.cos(angle);
    const sideZ = -Math.sin(angle);
    sh.vel.set(
      sideX * (2.6 + Math.random() * 1.6),
      2.4 + Math.random() * 1.4,
      sideZ * (2.6 + Math.random() * 1.6)
    );
    sh.mesh.position.copy(sh.pos);
    sh.mesh.visible = true;
  }

  public triggerAttack(): void {
    if (this.phase !== 'playing' || this.attackCooldown > 0) return;
    this.audio.ensureStarted();

    if (this.activeVehicle && (this.weapon === 'fists' || this.weapon === 'bat')) {
      return;
    }

    if (this.weapon === 'fists' || this.weapon === 'bat') {
      const isBat = this.weapon === 'bat';
      this.attackCooldown = isBat ? 0.42 : 0.32;
      this.attackAnimTimer = 0.28;
      this.audio.playPunch(isBat);

      const hitRange = isBat ? 3.5 : 2.5;
      const dmg = isBat ? 42 : 24;
      const fwdX = Math.sin(this.playerAngle);
      const fwdZ = Math.cos(this.playerAngle);

      for (const gang of this.gangEnemies) {
        if (!gang.alive) continue;
        const dx = gang.position.x - this.playerPos.x;
        const dz = gang.position.z - this.playerPos.z;
        if (Math.hypot(dx, dz) <= hitRange) {
          this.damageGangEnemy(gang, dmg, fwdX, fwdZ);
        }
      }

      for (const npc of this.npcs) {
        if (!npc.alive) continue;
        const dx = npc.position.x - this.playerPos.x;
        const dz = npc.position.z - this.playerPos.z;
        if (Math.hypot(dx, dz) <= hitRange) {
          this.damageNpc(npc, dmg, fwdX, fwdZ);
        }
      }

      for (const prop of this.world.dynamicProps) {
        const dx = prop.position.x - this.playerPos.x;
        const dz = prop.position.z - this.playerPos.z;
        if (Math.hypot(dx, dz) <= hitRange) {
          prop.velocity.x += fwdX * 11;
          prop.velocity.z += fwdZ * 11;
          prop.velocity.y = 3.8;
        }
      }
      return;
    }

    // Firearms: Pistol or SMG with realistic recoil, ADS accuracy spread, and shell casings
    const isSmg = this.weapon === 'smg';
    if (this.ammo[this.weapon] <= 0) {
      this.showToast('نفدت الذخيرة! زر متجر Ammu-Nation لإعادة التزود', 2.4);
      this.weapon = 'bat';
      this.aiming = false;
      this.syncHeldWeaponMesh();
      this.emitHud();
      return;
    }

    this.ammo[this.weapon] -= 1;
    this.attackCooldown = isSmg ? 0.12 : 0.28;
    this.attackAnimTimer = 0.22;
    this.muzzleFlashTimer = 0.06;
    this.recoilOffset = Math.min(0.8, this.recoilOffset + (isSmg ? 0.14 : 0.28));
    this.audio.playGunshot(this.weapon);

    const originPos = this.activeVehicle ? this.activeVehicle.position : this.playerPos;
    const baseAngle = this.activeVehicle
      ? this.activeVehicle.angle
      : this.aiming
        ? this.camOrbitAngle + Math.PI
        : this.playerAngle;

    const spread = this.aiming ? 0.008 : 0.045;
    const shootAngle = baseAngle + (Math.random() - 0.5) * spread;
    const originY = (this.activeVehicle ? this.activeVehicle.position.y : this.playerPos.y) + 1.38;

    this.spawnShellCasing(
      originPos.x + Math.sin(shootAngle) * 0.4,
      originY + 0.05,
      originPos.z + Math.cos(shootAngle) * 0.4,
      shootAngle
    );

    const proj = this.projectiles.find((p) => !p.active);
    if (proj) {
      proj.active = true;
      proj.fromPlayer = true;
      proj.life = 0.9;
      proj.damage = isSmg ? 24 : 36;
      proj.pos.set(
        originPos.x + Math.sin(shootAngle) * 1.15,
        originY,
        originPos.z + Math.cos(shootAngle) * 1.15
      );
      proj.vel.set(Math.sin(shootAngle) * 68, 0, Math.cos(shootAngle) * 68);
      proj.mesh.position.copy(proj.pos);
      proj.mesh.visible = true;
    }

    // Panic nearby civilians on gunfire
    for (const npc of this.npcs) {
      if (!npc.alive) continue;
      const dx = npc.position.x - originPos.x;
      const dz = npc.position.z - originPos.z;
      if (dx * dx + dz * dz < 225) {
        npc.scaredTimer = 4.2;
        npc.angle = Math.atan2(dx, dz);
      }
    }

    if (this.wanted === 0 && Math.random() < 0.35) {
      this.raiseWanted(1);
    }
    this.emitHud();
  }

  public triggerShopAction(): void {
    if (this.phase !== 'playing' || !this.nearShopPrompt) return;
    const prompt = this.nearShopPrompt;
    if (this.money < prompt.cost) {
      this.audio.playImpact(0.4);
      this.showToast(`رصيدك غير كافٍ! تحتاج $${prompt.cost}`, 2.6);
      return;
    }

    this.money -= prompt.cost;
    this.audio.playPurchase();

    if (prompt.kind === 'ammu') {
      if (!this.unlockedWeapons.includes('smg')) {
        this.unlockedWeapons.push('smg');
        this.ammo.smg = 120;
        this.ammo.pistol += 36;
        this.armor = 100;
        this.weapon = 'smg';
        this.syncHeldWeaponMesh();
        this.ammuBuyTier = 1;
        this.showToast('متجر Ammu-Nation: حصلت على رشاش SMG + درع كامل!', 3.8);
      } else {
        this.ammo.pistol += 48;
        this.ammo.smg += 120;
        this.armor = 100;
        this.showToast('متجر Ammu-Nation: تم تعبئة الذخيرة والدرع الواقي 100%', 3.5);
      }
    } else {
      this.ownedPropertyIds.add(prompt.id);
      this.syncPropertyPadColors();
      try {
        localStorage.setItem(OWNED_PROPS_KEY, JSON.stringify([...this.ownedPropertyIds]));
      } catch {
        // ignore storage errors
      }
      this.showToast(`مبروك! اشتريت ${prompt.title} — ستدر لك دخلاً مستمراً`, 4.2);
    }

    this.emitHud();
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  public setPaused(paused: boolean): void {
    if (this.phase === 'intro' || this.phase === 'menu' || this.phase === 'busted') return;
    this.phase = paused ? 'paused' : 'playing';
    if (paused) {
      this.exitPointerLock();
    } else {
      this.audio.ensureStarted();
    }
    this.emitHud();
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.applyTimeOfDay(tod);
    this.emitHud();
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['chase', 'cinematic', 'top'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    this.emitHud();
  }

  public toggleSound(): void {
    const next = !this.audio.isEnabled();
    this.audio.setEnabled(next);
    if (next) this.audio.ensureStarted();
    this.emitHud();
  }

  public setVirtualInput(patch: Partial<VirtualInputState>): void {
    Object.assign(this.virtualInput, patch);
    if (this.phase === 'playing') this.audio.ensureStarted();
  }

  public setAnalogInput(x: number, y: number): void {
    this.analogX = THREE.MathUtils.clamp(x, -1, 1);
    this.analogY = THREE.MathUtils.clamp(y, -1, 1);
    if (this.phase === 'playing' && (Math.abs(x) > 0.05 || Math.abs(y) > 0.05)) {
      this.audio.ensureStarted();
    }
  }

  public toggleVehicle(): void {
    if (this.phase !== 'playing' || this.carTransition) return;
    this.audio.ensureStarted();

    if (this.activeVehicle) {
      const car = this.activeVehicle;
      const sideX = Math.cos(car.angle);
      const sideZ = -Math.sin(car.angle);
      const doorBaseY = car.position.y;
      const startPos = new THREE.Vector3(
        car.position.x + sideX * 0.95,
        doorBaseY,
        car.position.z + sideZ * 0.95
      );
      const endPos = new THREE.Vector3(
        car.position.x + sideX * 2.45,
        doorBaseY,
        car.position.z + sideZ * 2.45
      );
      this.resolveActorCollisions(endPos, 0.55);

      this.activeVehicle = null;
      this.playerPos.copy(startPos);
      this.playerVelY = 0;
      this.playerGrounded = true;
      this.playerAngle = car.angle;
      this.playerRig.group.visible = true;
      this.playerRig.group.position.copy(startPos);
      this.carDoorTimers.set(car, 0.72);
      this.carTransition = {
        mode: 'exit',
        car,
        timer: 0,
        duration: 0.36,
        startPos,
        endPos,
      };
      this.syncVehicleLights();
      this.audio.playDoor();
      this.emitHud();
      return;
    }

    const nearest = this.findNearestVehicle(5.2);
    if (nearest) {
      nearest.isTraffic = false; // Player commandeered traffic or hero car!
      this.aiming = false;
      const sideX = Math.cos(nearest.angle);
      const sideZ = -Math.sin(nearest.angle);
      const endPos = new THREE.Vector3(
        nearest.position.x + sideX * 1.45,
        nearest.position.y,
        nearest.position.z + sideZ * 1.45
      );
      this.carDoorTimers.set(nearest, 0.65);
      this.carTransition = {
        mode: 'enter',
        car: nearest,
        timer: 0,
        duration: 0.38,
        startPos: this.playerPos.clone(),
        endPos,
      };
      this.audio.playDoor();
      this.emitHud();
    }
  }

  private showToast(text: string, duration = 3.8): void {
    this.interactionToast = text;
    this.interactionToastTimer = duration;
  }

  private spawnExplosionAt(x: number, y: number, z: number): void {
    this.audio.playExplosion();
    let count = 0;
    for (const s of this.sparks) {
      if (s.active) continue;
      s.active = true;
      s.life = 0.75;
      s.pos.set(x, y + 0.6, z);
      const a = (count / 12) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 6 + Math.random() * 10;
      s.vel.set(Math.cos(a) * spd, 6 + Math.random() * 9, Math.sin(a) * spd);
      s.mesh.position.copy(s.pos);
      s.mesh.visible = true;
      count++;
      if (count >= 12) break;
    }
  }

  private damagePlayer(amount: number): void {
    if (this.damageCooldown > 0 || this.phase !== 'playing') return;
    this.damageCooldown = 0.42;
    this.audio.playImpact(0.85);

    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, amount);
      this.armor -= absorbed;
      const rem = amount - absorbed;
      if (rem > 0) this.health = Math.max(0, this.health - rem);
    } else {
      this.health = Math.max(0, this.health - amount);
    }

    if (this.health <= 0) {
      this.triggerWasted();
    }
  }

  private damageGangEnemy(gang: GangEnemy, dmg: number, dirX: number, dirZ: number): void {
    gang.health -= dmg;
    gang.position.x += dirX * 1.1;
    gang.position.z += dirZ * 1.1;
    this.resolveActorCollisions(gang.position, 0.55);

    if (gang.health <= 0 && gang.alive) {
      gang.alive = false;
      gang.respawnTimer = 24;
      gang.rig.group.visible = false;
      this.gangsDefeated += 1;
      const cashDrop = 180;
      this.money += cashDrop;
      this.updateHighScore();
      this.audio.playCoin();
      this.showToast(`تم إسقاط عضو عصابة! +$${cashDrop}`, 2.6);
      if (this.wanted < 2) this.raiseWanted(1);
    }
  }

  private damageNpc(npc: NpcPedestrian, dmg: number, dirX: number, dirZ: number): void {
    if (!npc.alive) return;
    npc.health -= dmg;
    npc.scaredTimer = 4.5;
    npc.position.x += dirX * 0.9;
    npc.position.z += dirZ * 0.9;
    this.resolveActorCollisions(npc.position, 0.55);

    if (npc.health <= 0) {
      npc.alive = false;
      npc.knockedTimer = 14;
      npc.respawnTimer = 14;
      const drop = 35;
      this.money += drop;
      this.updateHighScore();
      this.audio.playCoin();
      if (this.wanted === 0) this.raiseWanted(1);
    }
  }

  private syncVehicleLights(): void {
    const headlightGlow =
      !this.headlightsOn ? 0.12 : this.timeOfDay === 'night' ? 2.1 : this.timeOfDay === 'sunset' ? 1.15 : 0.4;
    const showCones = this.headlightsOn && this.timeOfDay !== 'day';

    this.vehicles.forEach((v) => {
      v.headlights.forEach((hl) => {
        (hl.material as THREE.MeshStandardMaterial).emissiveIntensity = headlightGlow;
      });
      const isPlayerCar = v === this.activeVehicle;
      v.headlightCones.forEach((c) => {
        c.visible = isPlayerCar ? this.headlightsOn && this.timeOfDay !== 'day' : showCones;
      });
      if (v.spotLight) {
        v.spotLight.intensity =
          !this.isSoftwareGl && isPlayerCar && this.headlightsOn
            ? this.timeOfDay === 'day'
              ? 0.9
              : 2.8
            : 0;
      }
    });
  }

  private applyTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    if (tod === 'day') {
      const sky = 0x165a82;
      this.scene.background = new THREE.Color(sky);
      this.scene.fog = new THREE.FogExp2(0x3b8ab5, 0.0044);
      this.world.skyMat.map = this.textures.skyDay;
      this.world.skyMat.needsUpdate = true;
      this.sunLight.color.setHex(0xffeacc);
      this.sunLight.intensity = 0.92;
      this.sunLight.position.set(55, 85, 45);
      this.hemiLight.color.setHex(0x7dd3fc);
      this.hemiLight.groundColor.setHex(0x9a7d5c);
      this.hemiLight.intensity = 0.40;
      this.rimLight.color.setHex(0x60a5fa);
      this.rimLight.intensity = 0.28;
      this.world.lampEmissiveMat.emissiveIntensity = 0.14;
      this.world.lampHaloMat.opacity = 0.03;
      this.world.buildingMaterials.forEach((m) => (m.emissiveIntensity = 0.08));
      this.world.neonTrimMaterials.forEach((m) => (m.emissiveIntensity = 0.35));
      this.world.streetLights.forEach((l) => (l.intensity = 0));
    } else if (tod === 'sunset') {
      const sky = 0x340d34;
      this.scene.background = new THREE.Color(sky);
      this.scene.fog = new THREE.FogExp2(0x451240, 0.0052);
      this.world.skyMat.map = this.textures.skySunset;
      this.world.skyMat.needsUpdate = true;
      this.sunLight.color.setHex(0xfda96e);
      this.sunLight.intensity = 0.88;
      this.sunLight.position.set(-75, 30, 55);
      this.hemiLight.color.setHex(0xc084fc);
      this.hemiLight.groundColor.setHex(0x28133e);
      this.hemiLight.intensity = 0.36;
      this.rimLight.color.setHex(0x22d3ee);
      this.rimLight.intensity = 0.32;
      this.world.lampEmissiveMat.emissiveIntensity = 1.15;
      this.world.lampHaloMat.opacity = 0.13;
      this.world.buildingMaterials.forEach((m) => (m.emissiveIntensity = 0.52));
      this.world.neonTrimMaterials.forEach((m) => (m.emissiveIntensity = 1.12));
      this.world.streetLights.forEach((l) => (l.intensity = 0.82));
    } else {
      const sky = 0x070314;
      this.scene.background = new THREE.Color(sky);
      this.scene.fog = new THREE.FogExp2(0x0c0620, 0.0068);
      this.world.skyMat.map = this.textures.skyNight;
      this.world.skyMat.needsUpdate = true;
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.42;
      this.sunLight.position.set(-40, 75, -35);
      this.hemiLight.color.setHex(0x3b1d70);
      this.hemiLight.groundColor.setHex(0x090d1a);
      this.hemiLight.intensity = 0.32;
      this.rimLight.color.setHex(0xf43f8e);
      this.rimLight.intensity = 0.30;
      this.world.lampEmissiveMat.emissiveIntensity = 1.7;
      this.world.lampHaloMat.opacity = 0.18;
      this.world.buildingMaterials.forEach((m) => (m.emissiveIntensity = 0.92));
      this.world.neonTrimMaterials.forEach((m) => (m.emissiveIntensity = 1.65));
      this.world.streetLights.forEach((l) => (l.intensity = 1.5));
    }

    this.syncVehicleLights();
  }

  private resetWorldState(): void {
    this.money = 600;
    this.wanted = 0;
    this.peakWanted = 0;
    this.wantedCooldown = 0;
    this.health = 100;
    this.armor = 50;
    this.coinsCollected = 0;
    this.runElapsed = 0;
    this.lastRunStats = null;
    this.speedWantedAccum = 0;
    this.sprayCooldown = 0;
    this.cafeCooldown = 0;
    this.fountainNotified = false;
    this.interactionToast = null;
    this.interactionToastTimer = 0;
    this.passiveIncomeTimer = 0;
    this.gangsDefeated = 0;
    this.policeDisabled = 0;
    this.stuntJumpsCompleted = 0;
    this.carTransition = null;
    this.bumpCooldown = 0;

    this.weapon = 'pistol';
    this.unlockedWeapons = ['fists', 'bat', 'pistol'];
    this.ammo = { fists: 999, bat: 999, pistol: 42, smg: 0 };
    this.ammuBuyTier = 0;
    this.syncHeldWeaponMesh();

    this.missionActive = false;
    this.missionIndex = 0;
    this.missionStep = 0;
    this.missionTimeLeft = null;
    this.missionReachedSafeSpot = false;
    this.missionsCompletedCount = 0;
    this.completedFlashTitle = null;
    this.completedFlashTimer = 0;
    this.missionReTriggerCooldown = 0;
    this.missionStartBeacon.visible = true;
    this.missionTargetBeacon.visible = false;

    this.wastedTimer = 0;
    this.camera.rotation.z = 0;
    this.activeVehicle = null;
    this.playerPos.set(0, 0, 14);
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.playerAngle = Math.PI;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.set(0, this.playerAngle, 0);

    this.vehicles.forEach((v, idx) => {
      const spot = this.vehicleInitialSpots[idx] ?? [0, 18.5, Math.PI / 2, false];
      const [vx, vz, va, isTraf] = spot;
      v.position.set(vx, 0, vz);
      v.angle = va;
      v.isTraffic = isTraf;
      v.speed = isTraf ? 11.5 : 0;
      v.steerAngle = 0;
      v.doorLeftAngle = 0;
      v.doorRightAngle = 0;
      v.doorLeftPivot.rotation.y = 0;
      v.doorRightPivot.rotation.y = 0;
      this.carDoorTimers.set(v, 0);
      v.group.position.copy(v.position);
      v.group.rotation.y = va;
      v.bodyPivot.rotation.set(0, 0, 0);
      v.bodyPivot.position.y = 0;
      const phys = this.vehiclePhys.get(v);
      if (phys) {
        phys.velY = 0;
        phys.grounded = true;
        phys.wasOnRamp = false;
        phys.stuntAwarded = false;
        phys.prevSpeed = v.speed;
      }
    });

    this.policeUnits.forEach((p) => {
      p.active = false;
      p.group.visible = false;
      p.speed = 0;
      p.health = p.maxHealth;
      p.respawnCooldown = 0;
      p.bodyPivot.rotation.set(0, 0, 0);
      if (p.sirenLight) p.sirenLight.intensity = 0;
    });

    this.policeChopper.active = false;
    this.policeChopper.group.visible = false;

    this.gangEnemies.forEach((g) => {
      g.alive = true;
      g.health = g.maxHealth;
      g.position.set(g.homeX, 0, g.homeZ);
      g.rig.group.position.copy(g.position);
      g.rig.group.visible = true;
    });

    this.projectiles.forEach((p) => {
      p.active = false;
      p.mesh.visible = false;
    });

    this.collectibles.forEach((item) => {
      item.collected = false;
      item.respawnTimer = 0;
      item.group.visible = true;
    });

    for (const prop of this.world.dynamicProps) {
      prop.position.set(prop.homeX, 0, prop.homeZ);
      prop.velocity.set(0, 0, 0);
      prop.angVelX = 0;
      prop.angVelZ = 0;
      prop.mesh.position.copy(prop.position);
      prop.mesh.rotation.set(0, 0, 0);
    }
  }

  private findNearestVehicle(maxDist: number): DrivableVehicle | null {
    let best: DrivableVehicle | null = null;
    let bestDist = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(this.playerPos.x - v.position.x, this.playerPos.z - v.position.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  private isInsideBridgeCorridor(z: number): { inCorridor: boolean; centerZ: number; halfWidth: number } {
    if (Math.abs(z + 60) <= 4.5) return { inCorridor: true, centerZ: -60, halfWidth: 4.5 };
    if (Math.abs(z) <= 4.8) return { inCorridor: true, centerZ: 0, halfWidth: 4.8 };
    if (Math.abs(z - 60) <= 4.5) return { inCorridor: true, centerZ: 60, halfWidth: 4.5 };
    return { inCorridor: false, centerZ: 0, halfWidth: 0 };
  }

  private resolveActorCollisions(pos: THREE.Vector3, radius: number): boolean {
    let hit = false;
    const lim = this.world.playableLimit;
    const maxX = this.world.playableMaxX;
    if (pos.x < -lim) {
      pos.x = -lim;
      hit = true;
    } else if (pos.x > maxX) {
      pos.x = maxX;
      hit = true;
    }
    if (pos.z < -lim) {
      pos.z = -lim;
      hit = true;
    } else if (pos.z > lim) {
      pos.z = lim;
      hit = true;
    }

    // Water Channel Seawall & 3-Bridge Guardrail Containment (x: 105.5 .. 154.5)
    if (pos.x > 105.2 - radius && pos.x < 154.8 + radius && pos.y < 10) {
      const corridor = this.isInsideBridgeCorridor(pos.z);
      if (corridor.inCorridor) {
        if (pos.x > 106.5 && pos.x < 153.5) {
          const maxZ = corridor.centerZ + corridor.halfWidth - radius - 0.35;
          const minZ = corridor.centerZ - corridor.halfWidth + radius + 0.35;
          if (pos.z > maxZ) {
            pos.z = maxZ;
            hit = true;
          } else if (pos.z < minZ) {
            pos.z = minZ;
            hit = true;
          }
        }
      } else {
        hit = true;
        if (pos.x <= 130) {
          pos.x = 104.7 - radius;
        } else {
          pos.x = 155.3 + radius;
        }
      }
    }

    // Eastern Ocean Waterline, Harbor Timber Piers & Lighthouse Island Containment
    if (pos.x > 316.5 - radius) {
      const onPier1 = Math.abs(pos.z - 56) <= 3.7 && pos.x <= 344;
      const onPier2 = Math.abs(pos.z - 92) <= 3.7 && pos.x <= 344;
      const onCauseway = Math.abs(pos.z + 82) <= 3.9 && pos.x <= 338;
      const onIsland = Math.hypot(pos.x - 336, pos.z + 82) <= 8.8;
      if (onPier1 || onPier2) {
        const pierCenter = onPier1 ? 56 : 92;
        const pMaxZ = pierCenter + 3.4 - radius;
        const pMinZ = pierCenter - 3.4 + radius;
        if (pos.z > pMaxZ) {
          pos.z = pMaxZ;
          hit = true;
        } else if (pos.z < pMinZ) {
          pos.z = pMinZ;
          hit = true;
        }
      } else if (onCauseway || onIsland) {
        if (onCauseway && !onIsland) {
          const cMaxZ = -82 + 3.6 - radius;
          const cMinZ = -82 - 3.6 + radius;
          if (pos.z > cMaxZ) {
            pos.z = cMaxZ;
            hit = true;
          } else if (pos.z < cMinZ) {
            pos.z = cMinZ;
            hit = true;
          }
        }
      } else {
        pos.x = 316.5 - radius;
        hit = true;
      }
    }

    for (const b of this.colliders) {
      const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(pos.x - b.minX);
          const penRight = Math.abs(b.maxX - pos.x);
          const penTop = Math.abs(pos.z - b.minZ);
          const penBot = Math.abs(b.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penTop, penBot);
          if (minPen === penLeft) pos.x = b.minX - radius;
          else if (minPen === penRight) pos.x = b.maxX + radius;
          else if (minPen === penTop) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
    return hit;
  }

  private getInputAxes(): { forward: number; turn: number; brake: boolean; sprint: boolean } {
    const up = Boolean(this.keys['w'] || this.keys['arrowup'] || this.virtualInput.up);
    const down = Boolean(this.keys['s'] || this.keys['arrowdown'] || this.virtualInput.down);
    const left = Boolean(this.keys['a'] || this.keys['arrowleft'] || this.virtualInput.left);
    const right = Boolean(this.keys['d'] || this.keys['arrowright'] || this.virtualInput.right);
    const brake = Boolean(this.keys[' '] || this.virtualInput.brake);
    const sprint = Boolean(this.keys['shift'] || this.virtualInput.sprint);

    return {
      forward: (up ? 1 : 0) - (down ? 1 : 0),
      turn: (left ? 1 : 0) - (right ? 1 : 0),
      brake,
      sprint,
    };
  }

  // 200-BONE ANATOMICAL HUMAN SKELETON ANIMATION
  private animate200BoneHuman(
    rig: HumanRig,
    moveIntensity: number,
    isSprinting: boolean,
    grounded: boolean,
    elapsed: number,
    walkPhase: number,
    delta: number,
    isAimingOrAttacking = false,
    isMeleeSwing = false
  ): void {
    const isMoving = moveIntensity > 0.08;
    const breath = Math.sin(elapsed * 2.4);

    for (let i = 0; i < rig.ribBones.length; i++) {
      const sign = i % 2 === 0 ? -1 : 1;
      rig.ribBones[i].rotation.z = sign * breath * 0.025;
    }

    if (!grounded) {
      rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, -0.52, 14, delta);
      rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, 0.36, 14, delta);
      rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.92, 14, delta);
      rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.45, 14, delta);
      rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, -1.45, 14, delta);
      rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, -1.45, 14, delta);
      return;
    }

    if (isMoving) {
      const amp = (isSprinting ? 0.82 : 0.56) * Math.min(1, moveIntensity);
      const swing = Math.sin(walkPhase) * amp;

      rig.pelvisBone.rotation.y = -swing * 0.14;
      rig.pelvisBone.rotation.z = Math.cos(walkPhase) * 0.035;

      const leanPerVertebra = (isSprinting ? 0.2 : 0.065) / 24;
      const twistPerVertebra = (swing * 0.22) / 24;
      for (let v = 0; v < rig.spineBones.length; v++) {
        rig.spineBones[v].rotation.x = leanPerVertebra;
        rig.spineBones[v].rotation.y = twistPerVertebra;
      }

      rig.leftHip.rotation.x = swing;
      rig.rightHip.rotation.x = -swing;
      rig.leftKnee.rotation.x = Math.max(0, -swing * 0.95);
      rig.rightKnee.rotation.x = Math.max(0, swing * 0.95);
      rig.leftAnkle.rotation.x = -swing * 0.28;
      rig.rightAnkle.rotation.x = swing * 0.28;

      rig.leftShoulder.rotation.x = -swing * 0.85;
      rig.leftElbow.rotation.x = -0.38 - Math.max(0, swing) * 0.5;
      if (!isAimingOrAttacking) {
        rig.rightShoulder.rotation.x = swing * 0.85;
        rig.rightElbow.rotation.x = -0.38 - Math.max(0, -swing) * 0.5;
      }
      rig.headBone.rotation.y = THREE.MathUtils.damp(rig.headBone.rotation.y, 0, 8, delta);
    } else {
      rig.pelvisBone.rotation.y = THREE.MathUtils.damp(rig.pelvisBone.rotation.y, 0, 10, delta);
      rig.pelvisBone.rotation.z = THREE.MathUtils.damp(rig.pelvisBone.rotation.z, 0, 10, delta);

      const idleVertebraLean = (breath * 0.03) / 24;
      for (let v = 0; v < rig.spineBones.length; v++) {
        rig.spineBones[v].rotation.x = THREE.MathUtils.damp(
          rig.spineBones[v].rotation.x,
          idleVertebraLean,
          8,
          delta
        );
        rig.spineBones[v].rotation.y = THREE.MathUtils.damp(rig.spineBones[v].rotation.y, 0, 8, delta);
      }

      rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, 0, 10, delta);
      rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, 0, 10, delta);
      rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0, 10, delta);
      rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0, 10, delta);
      rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, 0.02, 10, delta);
      rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.18, 10, delta);
      if (!isAimingOrAttacking) {
        rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, -0.02, 10, delta);
        rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.18, 10, delta);
      }
      rig.headBone.rotation.y = Math.sin(elapsed * 0.85) * 0.24;
    }

    if (isAimingOrAttacking) {
      if (isMeleeSwing) {
        rig.rightShoulder.rotation.x = -1.65;
        rig.rightElbow.rotation.x = -0.25;
      } else {
        // Point 9mm Pistol or SMG forward accurately
        rig.rightShoulder.rotation.x = -1.48;
        rig.rightElbow.rotation.x = -0.08;
      }
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDelta = this.clock.getDelta();
    const delta = Math.min(rawDelta, 0.08);
    const elapsed = this.clock.elapsedTime;
    const simDelta = this.phase === 'wasted' ? delta * 0.22 : delta;

    // Animated Ocean Waves, Coastal Surf Foam, Lighthouse Beacon, Harbor Boats & Airplanes
    this.textures.water.offset.y = (this.textures.water.offset.y + simDelta * 0.04) % 1;
    for (let i = 0; i < this.world.waterMaterials.length; i++) {
      const shader = this.world.waterMaterials[i].userData?.shader;
      if (shader?.uniforms?.uTime) {
        shader.uniforms.uTime.value += simDelta;
      }
    }
    this.world.foamMesh.position.x = 317.5 + Math.sin(elapsed * 1.45) * 1.35;
    this.world.lighthouseBeamPivot.rotation.y += simDelta * 0.72;

    for (let i = 0; i < this.world.harborBoats.length; i++) {
      const b = this.world.harborBoats[i];
      b.group.position.y = b.baseY + Math.sin(elapsed * 1.3 + b.phase) * 0.16;
      b.group.rotation.z = Math.sin(elapsed * 1.05 + b.phase) * 0.038;
      b.group.rotation.x = Math.cos(elapsed * 0.9 + b.phase) * 0.025;
    }

    for (let i = 0; i < this.world.skyAirplanes.length; i++) {
      const p = this.world.skyAirplanes[i];
      p.phase += simDelta * p.speed;
      const nx = p.centerX + Math.cos(p.phase) * p.orbitRadiusX;
      const nz = p.centerZ + Math.sin(p.phase) * p.orbitRadiusZ;
      const dx = -Math.sin(p.phase) * p.orbitRadiusX * p.speed;
      const dz = Math.cos(p.phase) * p.orbitRadiusZ * p.speed;
      const ny = p.altitude + Math.sin(elapsed * 0.8 + i) * 1.8;
      p.group.position.set(nx, ny, nz);
      p.group.rotation.y = Math.atan2(dx, dz);
      p.group.rotation.z = p.speed >= 0 ? -0.18 : 0.18;
      if (p.propeller) {
        p.propeller.rotation.z += simDelta * 36;
      }
      const strobeOn = Math.sin(elapsed * 7 + i * 2.1) > 0.65;
      if (p.strobeLeft) p.strobeLeft.visible = strobeOn;
      if (p.strobeRight) p.strobeRight.visible = strobeOn;
      if (p.strobeTail) p.strobeTail.visible = strobeOn;
    }

    this.world.felucca.position.y = -0.15 + Math.sin(elapsed * 1.4) * 0.14;
    this.world.felucca.rotation.z = Math.sin(elapsed * 1.1) * 0.04;
    this.world.felucca.rotation.x = Math.cos(elapsed * 0.9) * 0.025;
    this.world.skyDome.position.copy(this.camera.position);

    this.missionStartBeacon.rotation.y = elapsed * 1.6;
    this.missionTargetBeacon.rotation.y = -elapsed * 2.2;

    if (this.completedFlashTimer > 0) {
      this.completedFlashTimer = Math.max(0, this.completedFlashTimer - delta);
      if (this.completedFlashTimer === 0) this.completedFlashTitle = null;
    }
    if (this.interactionToastTimer > 0) {
      this.interactionToastTimer = Math.max(0, this.interactionToastTimer - delta);
      if (this.interactionToastTimer === 0) this.interactionToast = null;
    }

    this.updateNpcs(simDelta, elapsed);

    if (this.phase === 'intro') {
      this.introTimer += delta;
      const p = THREE.MathUtils.clamp(this.introTimer / this.introDuration, 0, 1);
      this.audio.setIntroC64Mode(p < 0.32);
      this.updateIntroCamera(delta);
      this.animate200BoneHuman(this.playerRig, 0, false, true, elapsed, 0, delta);
      this.animateCollectibles(delta, elapsed);
      if (this.introTimer >= this.introDuration) {
        this.audio.setIntroC64Mode(false);
        this.phase = 'menu';
        this.emitHud();
      }
    } else if (this.phase === 'menu') {
      const orbit = elapsed * 0.16;
      this.camera.position.set(Math.sin(orbit) * 34, 15.5, Math.cos(orbit) * 34);
      this.camera.lookAt(0, 4, 0);
      this.animate200BoneHuman(this.playerRig, 0, false, true, elapsed, 0, delta);
      this.animateCollectibles(delta, elapsed);
    } else if (this.phase === 'wasted') {
      this.wastedTimer += delta;
      const wp = THREE.MathUtils.clamp(this.wastedTimer / this.wastedDuration, 0, 1);
      if (!this.activeVehicle) {
        const surf = this.getSurfaceHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
        this.playerRig.group.rotation.x = THREE.MathUtils.damp(
          this.playerRig.group.rotation.x,
          -Math.PI / 2,
          5.5,
          delta
        );
        this.playerRig.group.position.y = THREE.MathUtils.damp(
          this.playerRig.group.position.y,
          surf.height + 0.24,
          5.5,
          delta
        );
      }
      const focusPos = this.activeVehicle ? this.activeVehicle.position : this.playerPos;
      _camGoal.set(
        focusPos.x + Math.sin(this.camOrbitAngle + wp * 0.45) * (6.5 + wp * 8.5),
        focusPos.y + 3.2 + wp * 8.5,
        focusPos.z + Math.cos(this.camOrbitAngle + wp * 0.45) * (6.5 + wp * 8.5)
      );
      this.camera.position.lerp(_camGoal, Math.min(1, delta * 2.2));
      _camCurrentLook.set(focusPos.x, focusPos.y + 0.7, focusPos.z);
      this.camera.lookAt(_camCurrentLook);
      this.camera.rotation.z = -0.16 * Math.min(1, wp * 1.4);
    } else if (this.phase === 'playing') {
      this.camera.rotation.z = THREE.MathUtils.damp(this.camera.rotation.z, 0, 12, delta);
      this.runElapsed += delta;
      this.damageCooldown = Math.max(0, this.damageCooldown - delta);
      this.attackCooldown = Math.max(0, this.attackCooldown - delta);
      this.attackAnimTimer = Math.max(0, this.attackAnimTimer - delta);
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - delta);
      if (this.playerRig.muzzleFlash) {
        this.playerRig.muzzleFlash.visible = this.muzzleFlashTimer > 0;
      }
      if (this.attackHeld && this.attackCooldown <= 0) {
        this.triggerAttack();
      }

      this.missionReTriggerCooldown = Math.max(0, this.missionReTriggerCooldown - delta);
      this.sprayCooldown = Math.max(0, this.sprayCooldown - delta);
      this.cafeCooldown = Math.max(0, this.cafeCooldown - delta);
      this.interiorCooldown = Math.max(0, this.interiorCooldown - delta);
      this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 12, delta);

      this.updatePassivePropertyIncome(delta);
      this.updateDoorsAndSignals(delta, elapsed);
      this.updateSimulation(delta, elapsed);
    }

    const activeSpeedRatio = this.activeVehicle
      ? this.activeVehicle.speed / this.activeVehicle.maxSpeed
      : 0;
    this.audio.updateContinuous(
      delta,
      Boolean(this.activeVehicle),
      activeSpeedRatio,
      this.wanted,
      this.phase === 'playing'
    );

    if (this.composer && !this.isSoftwareGl && this.graphicsPreset === 'ultra') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += delta;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateDoorsAndSignals(delta: number, elapsed: number): void {
    // Barber pole spin
    if (this.world.barberPole) {
      this.world.barberPole.rotation.y += delta * 2.5;
    }

    // Cycle Traffic Signals (10s cycle: 4.5s green, 1.5s amber, 4s red)
    const sigPhase = elapsed % 10;
    const isGreen = sigPhase < 4.5;
    const isAmber = sigPhase >= 4.5 && sigPhase < 6.0;
    const isRed = sigPhase >= 6.0;
    for (let i = 0; i < this.world.trafficSignals.length; i++) {
      const sig = this.world.trafficSignals[i];
      sig.greenMat.emissiveIntensity = isGreen ? 1.8 : 0.1;
      sig.amberMat.emissiveIntensity = isAmber ? 1.8 : 0.1;
      sig.redMat.emissiveIntensity = isRed ? 1.8 : 0.1;
    }

    // Opening Swinging Doors + Walk-in Interior Interactions
    const actorPos = this.activeVehicle ? this.activeVehicle.position : this.playerPos;
    let foundInterior: string | null = null;

    for (const b of this.world.enterableBuildings) {
      const distDoor = Math.hypot(actorPos.x - b.doorCenter.x, actorPos.z - b.doorCenter.z);
      b.isOpen = distDoor < 5.5;
      const targetAngle = b.isOpen ? b.openSign * 1.45 : 0;
      b.doorPivot.rotation.y = THREE.MathUtils.damp(b.doorPivot.rotation.y, targetAngle, 9, delta);

      if (
        !this.activeVehicle &&
        this.playerPos.x >= b.bounds.minX &&
        this.playerPos.x <= b.bounds.maxX &&
        this.playerPos.z >= b.bounds.minZ &&
        this.playerPos.z <= b.bounds.maxZ
      ) {
        foundInterior = b.nameAr;

        const dInt = Math.hypot(
          this.playerPos.x - b.interactPos.x,
          this.playerPos.z - b.interactPos.z
        );
        if (dInt < 2.1 && this.interiorCooldown <= 0) {
          this.interiorCooldown = 8.0;
          if (b.kind === 'house') {
            this.health = 100;
            this.updateHighScore();
            this.audio.playMedkit();
            this.showToast('منزل تومي: تم شفاء صحتك 100% وحفظ تقدمك!', 3.6);
          } else if (b.kind === 'diner') {
            this.health = Math.min(100, this.health + 60);
            if (this.money >= 25) this.money -= 25;
            this.audio.playMedkit();
            this.showToast('مطعم فايس: وجبة ساخنة ممتازة! (+60 صحة)', 3.6);
          } else if (b.kind === 'barber') {
            this.armor = Math.min(100, this.armor + 35);
            if (this.money >= 40) this.money -= 40;
            this.audio.playPurchase();
            this.showToast('صالون الحلاقة: تسريحة فايس الأسطورية! (+35 درع)', 3.6);
          } else if (b.kind === 'bank') {
            this.interiorCooldown = 18.0;
            this.money += 600;
            this.updateHighScore();
            this.audio.playCoin();
            this.raiseWanted(4 - this.wanted > 0 ? 4 - this.wanted : 1);
            this.showToast('بنك فايس أبنوب: سرقت $600 ذهب من الخزينة! اهرب من الشرطة!', 4.2);
          } else if (b.kind === 'club') {
            this.health = Math.min(100, this.health + 30);
            this.money += 150;
            this.updateHighScore();
            this.audio.playCoin();
            this.showToast('نادي ماليبو الشرقي: تحصيل حصة VIP +$150 و +30 صحة!', 3.6);
          } else if (b.kind === 'hospital') {
            this.health = 100;
            this.armor = Math.min(100, this.armor + 25);
            this.audio.playMedkit();
            this.showToast('مستشفى فايس الشرقي: علاج شامل 100% صحة و +25 درع!', 3.6);
          } else if (b.kind === 'mall') {
            this.armor = Math.min(100, this.armor + 60);
            if (this.money >= 60) this.money -= 60;
            this.audio.playPurchase();
            this.showToast('مول فايس الكبرى: سترة واقية جديدة (+60 درع)!', 3.6);
          } else if (b.kind === 'lounge') {
            this.wanted = Math.max(0, this.wanted - 1);
            this.health = Math.min(100, this.health + 25);
            this.audio.playSprayRepair();
            this.showToast('لاونج المارينا الفاخر: تم تهدئة الأوضاع (-1 نجمة مطاردة و +25 صحة)', 3.8);
          }
          this.emitHud();
        }
      }
    }
    this.activeInteriorName = foundInterior;
  }

  private updatePassivePropertyIncome(delta: number): void {
    if (this.ownedPropertyIds.size === 0) return;
    this.passiveIncomeTimer += delta;
    if (this.passiveIncomeTimer >= 12) {
      this.passiveIncomeTimer = 0;
      let total = 0;
      for (const prop of this.world.properties) {
        if (this.ownedPropertyIds.has(prop.id)) total += prop.income;
      }
      if (total > 0) {
        this.money += total;
        this.updateHighScore();
        this.audio.playCoin();
        this.showToast(`أرباح عقاراتك في فايس أبنوب: +$${total}`, 2.8);
      }
    }
  }

  private updateIntroCamera(delta: number): void {
    const p = THREE.MathUtils.clamp(this.introTimer / this.introDuration, 0, 1);
    if (p < 0.45) {
      // Backdrop slow sunset coastline glide behind the C64 & Vice City title splashes
      const t = p / 0.45;
      _camGoal.set(96 + Math.sin(t * 1.4) * 10, 22 - t * 3, -55 + t * 70);
      _lookGoal.set(118, 4.0, -5 + t * 18);
    } else if (p < 0.59) {
      // Scene 1: Marco's Bistro · Liberty City 1986 (high angled dusk skyline pass)
      const t = (p - 0.45) / 0.14;
      _camGoal.set(-54 + t * 24, 16 - t * 3.5, -52 + t * 16);
      _lookGoal.set(-18, 7.5, -24);
    } else if (p < 0.73) {
      // Scene 2: Escobar International & Viceport Palm Boulevard tracking glide
      const t = (p - 0.59) / 0.14;
      _camGoal.set(29 - t * 6, 3.6, -42 + t * 56);
      _lookGoal.set(12, 2.5, -18 + t * 44);
    } else if (p < 0.87) {
      // Scene 3: Viceport Ambush — kinetic wide sweep across neon streets & cars
      const t = (p - 0.73) / 0.14;
      _camGoal.set(-28 + t * 44, 7.2 - t * 2.2, 28 - t * 26);
      _lookGoal.set(0, 2.2, 4);
    } else {
      // Scene 4: Ocean View Hotel — heroic orbit directly around Tommy Vercetti
      const t = (p - 0.87) / 0.13;
      const a = -0.75 + t * 1.55;
      _camGoal.set(Math.sin(a) * 6.4, 2.7 - t * 0.45, 14 + Math.cos(a) * 6.4);
      _lookGoal.set(0, 1.55, 14);
    }
    this.camera.position.lerp(_camGoal, Math.min(1, delta * 3.6));
    _camCurrentLook.lerp(_lookGoal, Math.min(1, delta * 4.4));
    this.camera.lookAt(_camCurrentLook);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private isBlockedForAi(x: number, z: number, pad = 0.85): boolean {
    const lim = this.world.playableLimit;
    if (x < -lim + 1.5 || x > 312 || Math.abs(z) > lim - 1.5) {
      return true;
    }
    if (x > 103.5 && x < 156.5 && !this.isInsideBridgeCorridor(z).inCorridor) {
      return true;
    }
    for (const c of this.colliders) {
      if (x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad) {
        return true;
      }
    }
    return false;
  }

  private updateNpcs(delta: number, elapsed: number): void {
    const threatPos = this.activeVehicle ? this.activeVehicle.position : this.playerPos;
    const threatSpeed = this.activeVehicle ? Math.abs(this.activeVehicle.speed) : 0;

    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.alive) {
        npc.respawnTimer -= delta;
        npc.rig.group.rotation.x = THREE.MathUtils.damp(npc.rig.group.rotation.x, -Math.PI / 2, 10, delta);
        npc.rig.group.position.y = THREE.MathUtils.damp(npc.rig.group.position.y, 0.22, 10, delta);
        if (npc.respawnTimer <= 0) {
          npc.alive = true;
          npc.health = 40;
          npc.intent = 'walk';
          npc.rig.group.rotation.x = 0;
          npc.rig.group.position.y = 0;
        }
        continue;
      }

      npc.turnTimer -= delta;
      npc.intentTimer = Math.max(0, npc.intentTimer - delta);
      if (npc.scaredTimer > 0) npc.scaredTimer -= delta;

      const dxThreat = npc.position.x - threatPos.x;
      const dzThreat = npc.position.z - threatPos.z;
      const distSq = dxThreat * dxThreat + dzThreat * dzThreat;

      // Vehicle hit check
      if (this.activeVehicle && threatSpeed > 9 && distSq < 4.4) {
        this.damageNpc(npc, 40, Math.sin(this.activeVehicle.angle), Math.cos(this.activeVehicle.angle));
        continue;
      }

      // Smart Traffic/Vehicle Dodge
      let dodgingCar = false;
      for (const v of this.vehicles) {
        const vx = npc.position.x - v.position.x;
        const vz = npc.position.z - v.position.z;
        const vDistSq = vx * vx + vz * vz;
        if (vDistSq < 72 && Math.abs(v.speed) > 4.5 && Math.abs(npc.position.y - v.position.y) < 1.5) {
          const carDirX = Math.sin(v.angle);
          const carDirZ = Math.cos(v.angle);
          // Dodge sideways away from the approaching lane!
          const cross = carDirX * vz - carDirZ * vx;
          const sideSign = cross >= 0 ? 1 : -1;
          npc.angle = Math.atan2(-carDirZ * sideSign + vx * 0.15, carDirX * sideSign + vz * 0.15);
          npc.scaredTimer = Math.max(npc.scaredTimer, 1.4);
          npc.intent = 'flee';
          dodgingCar = true;
          break;
        }
      }

      if (!dodgingCar) {
        if ((threatSpeed > 8 && distSq < 81) || (this.wanted > 0 && distSq < 144)) {
          npc.scaredTimer = 2.8;
          npc.intent = 'flee';
          npc.angle = Math.atan2(dxThreat, dzThreat);
        } else if (npc.scaredTimer > 0) {
          npc.intent = 'flee';
        } else if (npc.intent === 'chat' || npc.intent === 'look') {
          if (npc.intentTimer <= 0) {
            npc.intent = 'walk';
            npc.turnTimer = 3.0 + Math.random() * 4;
          }
        } else {
          npc.intent = 'walk';
          // Proactive 2-ray feeler steering around walls, curbs & water bank
          const leftAngle = npc.angle + 0.45;
          const rightAngle = npc.angle - 0.45;
          const hitLeft = this.isBlockedForAi(
            npc.position.x + Math.sin(leftAngle) * 2.6,
            npc.position.z + Math.cos(leftAngle) * 2.6,
            0.75
          );
          const hitRight = this.isBlockedForAi(
            npc.position.x + Math.sin(rightAngle) * 2.6,
            npc.position.z + Math.cos(rightAngle) * 2.6,
            0.75
          );
          if (hitLeft && !hitRight) {
            npc.angle -= 2.4 * delta;
          } else if (hitRight && !hitLeft) {
            npc.angle += 2.4 * delta;
          } else if (hitLeft && hitRight) {
            npc.angle += (i % 2 === 0 ? 1 : -1) * 3.8 * delta;
          } else if (npc.turnTimer <= 0) {
            npc.turnTimer = 3.5 + Math.random() * 4.5;
            if (Math.random() < 0.24) {
              npc.intent = 'look';
              npc.intentTimer = 1.8 + Math.random() * 1.8;
            } else {
              npc.angle += (Math.random() > 0.5 ? 1 : -1) * (Math.PI * (0.25 + Math.random() * 0.5));
            }
          }

          // Social chat pause if meeting another peaceful pedestrian on sidewalk
          if (npc.intent === 'walk' && distSq > 16) {
            for (let j = i + 1; j < this.npcs.length; j++) {
              const other = this.npcs[j];
              if (!other.alive || other.scaredTimer > 0 || other.intent === 'chat') continue;
              const cdx = other.position.x - npc.position.x;
              const cdz = other.position.z - npc.position.z;
              if (cdx * cdx + cdz * cdz < 5.2 && Math.random() < 0.012) {
                npc.intent = 'chat';
                npc.intentTimer = 2.4 + Math.random() * 1.8;
                npc.angle = Math.atan2(cdx, cdz);
                other.intent = 'chat';
                other.intentTimer = npc.intentTimer;
                other.angle = Math.atan2(-cdx, -cdz);
                break;
              }
            }
          }
        }
      }

      const isMoving = npc.intent === 'walk' || npc.intent === 'flee';
      const speed = isMoving ? (npc.scaredTimer > 0 ? npc.baseSpeed * 2.3 : npc.baseSpeed) : 0;

      if (isMoving) {
        npc.position.x += Math.sin(npc.angle) * speed * delta;
        npc.position.z += Math.cos(npc.angle) * speed * delta;
        const hit = this.resolveActorCollisions(npc.position, 0.55);
        if (hit) npc.angle += (i % 2 === 0 ? 1 : -1) * Math.PI * 0.65;
        npc.walkPhase += delta * (npc.scaredTimer > 0 ? 14 : 7.5);
      }

      const surf = this.getSurfaceHeightAt(npc.position.x, npc.position.z, npc.position.y);
      npc.position.y = surf.height;

      this.animate200BoneHuman(
        npc.rig,
        isMoving ? 1.0 : 0,
        npc.scaredTimer > 0,
        true,
        elapsed,
        npc.walkPhase,
        delta
      );

      // Curious head-turning toward Tommy when nearby
      if (!isMoving && distSq < 64) {
        const angleToTommy = Math.atan2(-dxThreat, -dzThreat);
        let headDiff = angleToTommy - npc.angle;
        while (headDiff > Math.PI) headDiff -= Math.PI * 2;
        while (headDiff < -Math.PI) headDiff += Math.PI * 2;
        npc.lookAngle = THREE.MathUtils.damp(
          npc.lookAngle,
          THREE.MathUtils.clamp(headDiff, -0.85, 0.85),
          6,
          delta
        );
        npc.rig.headBone.rotation.y = npc.lookAngle;
      }

      npc.rig.group.position.set(
        npc.position.x,
        npc.position.y + (isMoving ? Math.abs(Math.sin(npc.walkPhase)) * 0.055 : 0),
        npc.position.z
      );
      npc.rig.group.rotation.y = npc.angle;
    }
  }

  private getSurfaceHeightAt(
    x: number,
    z: number,
    curY = 0
  ): { height: number; slopePitch: number; isRamp: boolean } {
    // 1. Stunt Jump Ramps
    for (const r of this.world.ramps) {
      if (Math.abs(x - r.x) <= r.width * 0.54 && Math.abs(z - r.z) <= r.length * 0.52) {
        const localAlong = (z - r.z) * r.dirZ + r.length * 0.5;
        const t = THREE.MathUtils.clamp(localAlong / r.length, 0, 1);
        return {
          height: t * r.height,
          slopePitch: Math.atan2(r.height, r.length),
          isRamp: true,
        };
      }
    }

    // 2. Waterfront Bridges & East City Elevated Flyover Overpass
    for (const br of this.world.bridges) {
      if (br.axis === 'X') {
        if (Math.abs(z - br.centerCoord) <= br.halfWidth + 0.35 && x >= br.rampStart && x <= br.rampEnd) {
          if (x < br.spanStart) {
            const t = (x - br.rampStart) / (br.spanStart - br.rampStart);
            return { height: t * br.deckY, slopePitch: 0.09, isRamp: false };
          }
          if (x <= br.spanEnd) {
            return { height: br.deckY, slopePitch: 0, isRamp: false };
          }
          const t = (br.rampEnd - x) / (br.rampEnd - br.spanEnd);
          return { height: t * br.deckY, slopePitch: 0.09, isRamp: false };
        }
      } else {
        // Elevated Overpass along Z at x = 200: only snap if entering from ramp feet OR already elevated above street
        if (Math.abs(x - br.centerCoord) <= br.halfWidth + 0.35 && z >= br.rampStart && z <= br.rampEnd) {
          let h = br.deckY;
          let slope = 0;
          if (z < br.spanStart) {
            const t = (z - br.rampStart) / (br.spanStart - br.rampStart);
            h = t * br.deckY;
            slope = 0.09;
          } else if (z > br.spanEnd) {
            const t = (br.rampEnd - z) / (br.rampEnd - br.spanEnd);
            h = t * br.deckY;
            slope = 0.09;
          }
          if (curY >= 1.5 || h <= 2.15) {
            return { height: h, slopePitch: slope, isRamp: false };
          }
        }
      }
    }

    // 3. Harbor Quay, Piers & Lighthouse Headland Platforms
    for (let i = 0; i < this.world.platforms.length; i++) {
      const plat = this.world.platforms[i];
      if (x >= plat.minX && x <= plat.maxX && z >= plat.minZ && z <= plat.maxZ) {
        return { height: plat.height, slopePitch: 0, isRamp: false };
      }
    }

    // 4. Gently Sloped Golden Eastern Beach
    if (x > 278) {
      const slopeY = -THREE.MathUtils.clamp((x - 278) / 48, 0, 1) * 0.42;
      return { height: slopeY, slopePitch: 0, isRamp: false };
    }

    return { height: 0, slopePitch: 0, isRamp: false };
  }

  private updateSimulation(delta: number, elapsed: number): void {
    const input = this.getInputAxes();
    this.bumpCooldown = Math.max(0, this.bumpCooldown - delta);

    // Animate hinged driver doors smoothly for all vehicles
    for (const v of this.vehicles) {
      const t = this.carDoorTimers.get(v) ?? 0;
      if (t > 0) {
        this.carDoorTimers.set(v, Math.max(0, t - delta));
      }
      const targetDoor = t > 0 ? -1.16 : 0;
      v.doorLeftAngle = THREE.MathUtils.damp(v.doorLeftAngle, targetDoor, 12, delta);
      v.doorLeftPivot.rotation.y = v.doorLeftAngle;
    }

    if (this.carTransition) {
      this.carTransition.timer += delta;
      const p = THREE.MathUtils.clamp(this.carTransition.timer / this.carTransition.duration, 0, 1);
      this.playerPos.lerpVectors(this.carTransition.startPos, this.carTransition.endPos, p);
      const dx = this.carTransition.endPos.x - this.carTransition.startPos.x;
      const dz = this.carTransition.endPos.z - this.carTransition.startPos.z;
      if (dx * dx + dz * dz > 0.001) {
        this.playerAngle = Math.atan2(dx, dz);
      }
      this.walkAnimTime += delta * 14;
      this.animate200BoneHuman(this.playerRig, 0.85, false, true, elapsed, this.walkAnimTime, delta);
      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.y = this.playerAngle;

      if (p >= 1) {
        const finished = this.carTransition;
        this.carTransition = null;
        if (finished.mode === 'enter') {
          this.activeVehicle = finished.car;
          this.playerRig.group.visible = false;
          this.camOrbitAngle = 0;
          this.carDoorTimers.set(finished.car, 0.14);
          this.syncVehicleLights();
          this.audio.playDoor();
        }
        this.emitHud();
      }
    } else if (!this.activeVehicle) {
      const surf = this.getSurfaceHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      if (!this.playerGrounded) {
        this.playerVelY -= 19.5 * delta;
        this.playerPos.y += this.playerVelY * delta;
        if (this.playerPos.y <= surf.height) {
          this.playerPos.y = surf.height;
          this.playerVelY = 0;
          this.playerGrounded = true;
        }
      } else {
        this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, surf.height, 18, delta);
      }

      const rawMoveX = THREE.MathUtils.clamp(-input.turn + this.analogX, -1, 1);
      const rawMoveZ = THREE.MathUtils.clamp(-input.forward + this.analogY, -1, 1);
      const mag = Math.min(1, Math.hypot(rawMoveX, rawMoveZ));
      const isSprint = input.sprint || mag > 0.9;
      const moveSpeed = (isSprint ? 13.0 : 7.6) * mag;

      if (mag > 0.08) {
        const inputAngle = Math.atan2(rawMoveX, rawMoveZ) + this.camOrbitAngle;
        this.playerPos.x += Math.sin(inputAngle) * moveSpeed * delta;
        this.playerPos.z += Math.cos(inputAngle) * moveSpeed * delta;
        this.resolveActorCollisions(this.playerPos, 0.55);

        for (const v of this.vehicles) {
          const dx = this.playerPos.x - v.position.x;
          const dz = this.playerPos.z - v.position.z;
          const minDist = 1.75;
          const dSq = dx * dx + dz * dz;
          if (dSq < minDist * minDist && Math.abs(this.playerPos.y - v.position.y) < 1.6) {
            const d = Math.max(0.01, Math.sqrt(dSq));
            this.playerPos.x = v.position.x + (dx / d) * minDist;
            this.playerPos.z = v.position.z + (dz / d) * minDist;
          }
        }

        let diff = inputAngle - this.playerAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerAngle += diff * Math.min(1, delta * 13);

        this.walkAnimTime += delta * (isSprint ? 15.5 : 10.5) * mag;
      } else if (this.aiming) {
        const aimAngle = this.camOrbitAngle + Math.PI;
        let diff = aimAngle - this.playerAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerAngle += diff * Math.min(1, delta * 16);
      }

      const isGun = this.weapon === 'pistol' || this.weapon === 'smg';
      const isCombatPose = this.attackAnimTimer > 0 || (isGun && (this.attackHeld || this.aiming));
      this.animate200BoneHuman(
        this.playerRig,
        mag,
        isSprint,
        this.playerGrounded,
        elapsed,
        this.walkAnimTime,
        delta,
        isCombatPose,
        !isGun && this.attackAnimTimer > 0
      );

      const strideBob =
        this.playerGrounded && mag > 0.08
          ? Math.abs(Math.sin(this.walkAnimTime)) * 0.068
          : 0;
      this.playerRig.group.position.set(
        this.playerPos.x,
        this.playerPos.y + strideBob,
        this.playerPos.z
      );
      this.playerRig.group.rotation.y = this.playerAngle;
    } else {
      const car = this.activeVehicle;
      const phys = this.vehiclePhys.get(car)!;

      const throttle = Math.abs(input.forward) > 0.05 ? input.forward : -this.analogY;
      const steerInput = Math.abs(input.turn) > 0.05 ? input.turn : -this.analogX;

      if (throttle > 0.05) {
        car.speed = Math.min(car.maxSpeed, car.speed + car.accel * throttle * delta);
      } else if (throttle < -0.05) {
        car.speed = Math.max(-car.maxSpeed * 0.42, car.speed + car.accel * 1.15 * throttle * delta);
      } else {
        car.speed *= Math.exp(-1.8 * delta);
        if (Math.abs(car.speed) < 0.08) car.speed = 0;
      }

      if (input.brake) car.speed *= Math.exp(-6.8 * delta);

      const braking = input.brake || (throttle < -0.1 && car.speed > 0.5);
      car.brakeLights.forEach((bl) => {
        (bl.material as THREE.MeshStandardMaterial).emissiveIntensity = braking ? 2.6 : 0.45;
      });

      const targetSteer = steerInput * 0.48;
      car.steerAngle = THREE.MathUtils.damp(car.steerAngle, targetSteer, 11, delta);
      car.frontWheelPivots.forEach((p) => {
        p.rotation.y = car.steerAngle;
      });

      const speedFactor = THREE.MathUtils.clamp(Math.abs(car.speed) / 8, 0.25, 1.0);
      if (Math.abs(car.speed) > 0.35) {
        const dirSign = car.speed >= 0 ? 1 : -1;
        car.angle += steerInput * car.handling * speedFactor * dirSign * delta;
      }

      car.position.x += Math.sin(car.angle) * car.speed * delta;
      car.position.z += Math.cos(car.angle) * car.speed * delta;

      const collided = this.resolveActorCollisions(car.position, 1.75);
      if (collided && Math.abs(car.speed) > 5) {
        this.audio.playImpact(Math.abs(car.speed) / car.maxSpeed);
        car.speed *= -0.28;
      } else if (collided) {
        car.speed *= 0.35;
      }

      // Elevated Bridges, Overpass, Stunt Ramp & Gravity Jump Physics
      const surfHit = this.getSurfaceHeightAt(car.position.x, car.position.z, car.position.y);
      const groundFloor = surfHit.height;

      // Speed Bump Suspension Physics
      let speedBumpKick = 0;
      if (phys.grounded && car.position.y < 0.45 && Math.abs(car.speed) > 2.2) {
        for (const sb of this.world.speedBumps) {
          const onBump =
            sb.axis === 'Z'
              ? Math.abs(car.position.x - sb.x) <= sb.halfWidth &&
                Math.abs(car.position.z - sb.z) <= sb.halfLength + 0.45
              : Math.abs(car.position.z - sb.z) <= sb.halfWidth &&
                Math.abs(car.position.x - sb.x) <= sb.halfLength + 0.45;
          if (onBump) {
            speedBumpKick = sb.height;
            if (this.bumpCooldown <= 0) {
              this.bumpCooldown = 0.28;
              car.bodyPivot.position.y = 0.16;
              car.bodyPivot.rotation.x -= Math.sign(car.speed) * 0.085;
              phys.velY = Math.max(phys.velY, Math.min(2.8, Math.abs(car.speed) * 0.12));
              this.audio.playImpact(Math.min(0.45, Math.abs(car.speed) / 40));
            }
            break;
          }
        }
      }

      if (phys.grounded && surfHit.isRamp) {
        car.position.y = groundFloor;
        phys.wasOnRamp = true;
        phys.velY = 0;
      } else if (phys.grounded && phys.wasOnRamp && !surfHit.isRamp) {
        phys.wasOnRamp = false;
        if (Math.abs(car.speed) > 14) {
          phys.velY = Math.min(12.5, Math.abs(car.speed) * 0.34);
          phys.grounded = false;
          phys.stuntAwarded = false;
          this.audio.playJump();
        } else {
          car.position.y = groundFloor;
        }
      } else if (!phys.grounded) {
        phys.velY -= 20.5 * delta;
        car.position.y += phys.velY * delta;
        if (!phys.stuntAwarded && car.position.y > 2.35) {
          phys.stuntAwarded = true;
          this.stuntJumpsCompleted += 1;
          this.money += 250;
          this.updateHighScore();
          this.audio.playCoin();
          this.showToast('قفزة خطيرة مذهلة! +$250', 3.4);
        }
        if (car.position.y <= groundFloor) {
          car.position.y = groundFloor;
          if (phys.velY < -4) {
            car.bodyPivot.position.y = -0.16;
            this.audio.playImpact(0.5);
          }
          phys.velY = 0;
          phys.grounded = true;
        }
      } else {
        car.position.y = groundFloor + speedBumpKick * 0.6;
      }

      const accelDelta = (car.speed - phys.prevSpeed) / Math.max(delta, 0.001);
      phys.prevSpeed = car.speed;
      const targetPitch = surfHit.isRamp
        ? -surfHit.slopePitch * 0.85
        : !phys.grounded
          ? -THREE.MathUtils.clamp(phys.velY * 0.025, -0.22, 0.22)
          : THREE.MathUtils.clamp(-accelDelta * 0.003, -0.07, 0.07);
      const targetRoll = THREE.MathUtils.clamp(
        -steerInput * speedFactor * 0.065,
        -0.08,
        0.08
      );

      car.bodyPivot.rotation.x = THREE.MathUtils.damp(car.bodyPivot.rotation.x, targetPitch, 9, delta);
      car.bodyPivot.rotation.z = THREE.MathUtils.damp(car.bodyPivot.rotation.z, targetRoll, 9, delta);
      car.bodyPivot.position.y = THREE.MathUtils.damp(car.bodyPivot.position.y, 0, 12, delta);

      const wheelSpin = (car.speed * delta) / 0.42;
      car.wheels.forEach((w) => {
        w.rotation.x += wheelSpin;
      });

      car.group.position.copy(car.position);
      car.group.rotation.y = car.angle;
      this.playerPos.copy(car.position);

      if (Math.abs(car.speed) > 27) {
        this.speedWantedAccum += delta;
        if (this.speedWantedAccum > 3.2) {
          this.speedWantedAccum = 0;
          this.raiseWanted(1);
        }
      } else {
        this.speedWantedAccum = Math.max(0, this.speedWantedAccum - delta * 0.5);
      }
    }

    // Autonomous AI Street Traffic & Car-to-Car Collisions across Both Cities
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v !== this.activeVehicle) {
        if (v.isTraffic) {
          const distToPlayer = Math.hypot(
            v.position.x - this.playerPos.x,
            v.position.z - this.playerPos.z
          );
          const targetSpd = distToPlayer < 6.8 ? 0 : 11.5;
          v.speed = THREE.MathUtils.damp(v.speed, targetSpd, 4, delta);
          v.position.x += Math.sin(v.angle) * v.speed * delta;
          v.position.z += Math.cos(v.angle) * v.speed * delta;
          const hit = this.resolveActorCollisions(v.position, 1.85);
          if (hit || v.position.x < -100 || v.position.x > 264 || Math.abs(v.position.z) > 100) {
            v.angle += Math.PI / 2;
            v.position.x = THREE.MathUtils.clamp(v.position.x, -98, 262);
            v.position.z = THREE.MathUtils.clamp(v.position.z, -98, 98);
          }
          const tSurf = this.getSurfaceHeightAt(v.position.x, v.position.z, v.position.y);
          v.position.y = tSurf.height;
          v.wheels.forEach((w) => {
            w.rotation.x += (v.speed * delta) / 0.42;
          });
          v.group.position.copy(v.position);
          v.group.rotation.y = v.angle;
        } else if (Math.abs(v.speed) > 0.05) {
          v.speed *= Math.exp(-3 * delta);
          v.position.x += Math.sin(v.angle) * v.speed * delta;
          v.position.z += Math.cos(v.angle) * v.speed * delta;
          this.resolveActorCollisions(v.position, 1.75);
          v.position.y = this.getSurfaceHeightAt(v.position.x, v.position.z, v.position.y).height;
          v.group.position.copy(v.position);
        }
      }

      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        const dx = b.position.x - v.position.x;
        const dz = b.position.z - v.position.z;
        const minSep = 3.25;
        const dSq = dx * dx + dz * dz;
        if (dSq < minSep * minSep && Math.abs(v.position.y - b.position.y) < 1.5) {
          const d = Math.max(0.01, Math.sqrt(dSq));
          const nx = dx / d;
          const nz = dz / d;
          const push = (minSep - d) * 0.5;
          v.position.x -= nx * push;
          v.position.z -= nz * push;
          b.position.x += nx * push;
          b.position.z += nz * push;

          const relSpeed = Math.abs(v.speed) + Math.abs(b.speed);
          if (relSpeed > 4.5) {
            this.audio.playImpact(Math.min(1, relSpeed / 28));
            const avg = (v.speed + b.speed) * 0.4;
            v.speed = -v.speed * 0.28 + avg * 0.3;
            b.speed = -b.speed * 0.28 + avg * 0.3;
          }
          v.group.position.copy(v.position);
          b.group.position.copy(b.position);
        }
      }
    }

    this.updateProjectilesAndSparks(delta);
    this.updateGangEnemies(delta, elapsed);
    this.updateDynamicPropsPhysics(delta);
    this.updateInteractiveLandmarks(delta);
    this.updateMissions(delta);
    this.animateCollectibles(delta, elapsed);
    this.updatePolice(delta);
    this.updatePoliceChopper(delta);

    this.sunLight.position.set(this.playerPos.x - 65, 38, this.playerPos.z + 50);
    this.sunLight.target.position.copy(this.playerPos);

    this.updateCamera(delta);
  }

  private updateProjectilesAndSparks(delta: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= delta;
      p.pos.x += p.vel.x * delta;
      p.pos.y += p.vel.y * delta;
      p.pos.z += p.vel.z * delta;
      p.mesh.position.copy(p.pos);

      if (p.life <= 0 || this.resolveActorCollisions(p.pos, 0.2)) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      if (p.fromPlayer) {
        // Check Gang Hits
        for (const g of this.gangEnemies) {
          if (!g.alive) continue;
          const dx = p.pos.x - g.position.x;
          const dz = p.pos.z - g.position.z;
          if (dx * dx + dz * dz < 0.72) {
            p.active = false;
            p.mesh.visible = false;
            this.damageGangEnemy(g, p.damage, p.vel.x * 0.02, p.vel.z * 0.02);
            break;
          }
        }
        if (!p.active) continue;

        // Check Civilian NPC Hits
        for (const npc of this.npcs) {
          if (!npc.alive) continue;
          const dx = p.pos.x - npc.position.x;
          const dz = p.pos.z - npc.position.z;
          if (dx * dx + dz * dz < 0.68) {
            p.active = false;
            p.mesh.visible = false;
            this.damageNpc(npc, p.damage, p.vel.x * 0.02, p.vel.z * 0.02);
            break;
          }
        }
        if (!p.active) continue;

        // Check Police Car Hits
        for (const cop of this.policeUnits) {
          if (!cop.active) continue;
          const dx = p.pos.x - cop.position.x;
          const dz = p.pos.z - cop.position.z;
          if (dx * dx + dz * dz < 3.6) {
            p.active = false;
            p.mesh.visible = false;
            cop.health -= p.damage;
            if (cop.health <= 0) {
              cop.active = false;
              cop.group.visible = false;
              cop.respawnCooldown = 9;
              if (cop.sirenLight) cop.sirenLight.intensity = 0;
              this.spawnExplosionAt(cop.position.x, 0.5, cop.position.z);
              this.policeDisabled += 1;
              this.money += 450;
              this.updateHighScore();
              this.showToast('تم تفجير سيارة شرطة! +$450', 3.2);
            }
            break;
          }
        }
        if (!p.active) continue;

        // Check Dynamic Prop Hits
        for (const prop of this.world.dynamicProps) {
          const dx = p.pos.x - prop.position.x;
          const dz = p.pos.z - prop.position.z;
          if (dx * dx + dz * dz < (prop.radius + 0.35) ** 2) {
            p.active = false;
            p.mesh.visible = false;
            prop.velocity.x += (p.vel.x / 62) * 8;
            prop.velocity.z += (p.vel.z / 62) * 8;
            prop.velocity.y = 3.2;
            break;
          }
        }
      } else {
        // Enemy projectile hitting Tommy
        const dx = p.pos.x - this.playerPos.x;
        const dz = p.pos.z - this.playerPos.z;
        const hitR = this.activeVehicle ? 2.2 : 0.75;
        if (dx * dx + dz * dz < hitR * hitR) {
          p.active = false;
          p.mesh.visible = false;
          this.damagePlayer(this.activeVehicle ? 6 : 10);
        }
      }
    }

    for (const s of this.sparks) {
      if (!s.active) continue;
      s.life -= delta;
      s.vel.y -= 18 * delta;
      s.pos.x += s.vel.x * delta;
      s.pos.y = Math.max(0.05, s.pos.y + s.vel.y * delta);
      s.pos.z += s.vel.z * delta;
      s.mesh.position.copy(s.pos);
      s.mesh.rotation.x += delta * 9;
      s.mesh.rotation.y += delta * 11;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
      }
    }

    for (const sh of this.shells) {
      if (!sh.active) continue;
      sh.life -= delta;
      sh.vel.y -= 19 * delta;
      sh.pos.x += sh.vel.x * delta;
      sh.pos.y += sh.vel.y * delta;
      sh.pos.z += sh.vel.z * delta;
      if (sh.pos.y <= 0.04) {
        sh.pos.y = 0.04;
        sh.vel.y = Math.abs(sh.vel.y) * 0.35;
        sh.vel.x *= 0.65;
        sh.vel.z *= 0.65;
      }
      sh.mesh.position.copy(sh.pos);
      sh.mesh.rotation.x += delta * 14;
      sh.mesh.rotation.z += delta * 12;
      if (sh.life <= 0) {
        sh.active = false;
        sh.mesh.visible = false;
      }
    }
  }

  private updateGangEnemies(delta: number, elapsed: number): void {
    for (const g of this.gangEnemies) {
      if (!g.alive) {
        g.respawnTimer -= delta;
        if (g.respawnTimer <= 0) {
          g.alive = true;
          g.health = g.maxHealth;
          g.position.set(g.homeX, 0, g.homeZ);
          g.rig.group.position.copy(g.position);
          g.rig.group.visible = true;
        }
        continue;
      }

      if (g.attackCooldown > 0) g.attackCooldown -= delta;

      const dx = this.playerPos.x - g.position.x;
      const dz = this.playerPos.z - g.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 20) {
        g.angle = Math.atan2(dx, dz);
        if (dist > 6.5) {
          g.position.x += Math.sin(g.angle) * 3.4 * delta;
          g.position.z += Math.cos(g.angle) * 3.4 * delta;
          this.resolveActorCollisions(g.position, 0.55);
          g.walkPhase += delta * 8.5;
          this.animate200BoneHuman(g.rig, 0.85, false, true, elapsed, g.walkPhase, delta, true, false);
        } else {
          this.animate200BoneHuman(g.rig, 0, false, true, elapsed, g.walkPhase, delta, true, false);
          if (g.attackCooldown <= 0) {
            g.attackCooldown = 1.65;
            const ep = this.projectiles.find((p) => !p.active);
            if (ep) {
              ep.active = true;
              ep.fromPlayer = false;
              ep.life = 0.7;
              ep.pos.set(g.position.x, 1.35, g.position.z);
              ep.vel.set(Math.sin(g.angle) * 34, 0, Math.cos(g.angle) * 34);
              ep.mesh.position.copy(ep.pos);
              ep.mesh.visible = true;
              this.audio.playGunshot('pistol');
            }
          }
        }
      } else {
        // Patrol near gang turf
        g.walkPhase += delta * 5.2;
        g.position.x = g.homeX + Math.sin(elapsed * 0.6 + g.homeZ) * 3.2;
        g.position.z = g.homeZ + Math.cos(elapsed * 0.6 + g.homeX) * 3.2;
        this.animate200BoneHuman(g.rig, 0.6, false, true, elapsed, g.walkPhase, delta);
      }

      // Vehicle hitting gang member
      if (this.activeVehicle && Math.abs(this.activeVehicle.speed) > 9) {
        const vx = g.position.x - this.activeVehicle.position.x;
        const vz = g.position.z - this.activeVehicle.position.z;
        if (vx * vx + vz * vz < 4.5) {
          this.damageGangEnemy(g, 100, Math.sin(this.activeVehicle.angle), Math.cos(this.activeVehicle.angle));
        }
      }

      g.rig.group.position.copy(g.position);
      g.rig.group.rotation.y = g.angle;
    }
  }

  private updateDynamicPropsPhysics(delta: number): void {
    const lim = this.world.playableLimit;
    for (const prop of this.world.dynamicProps) {
      if (!this.activeVehicle) {
        const dx = prop.position.x - this.playerPos.x;
        const dz = prop.position.z - this.playerPos.z;
        const minR = prop.radius + 0.6;
        const dSq = dx * dx + dz * dz;
        if (dSq < minR * minR) {
          const d = Math.max(0.01, Math.sqrt(dSq));
          const nx = dx / d;
          const nz = dz / d;
          prop.position.x = this.playerPos.x + nx * minR;
          prop.position.z = this.playerPos.z + nz * minR;
          prop.velocity.x += nx * 7.5;
          prop.velocity.z += nz * 7.5;
          prop.velocity.y = Math.max(prop.velocity.y, 2.8);
          prop.angVelZ = -nx * 7;
          prop.angVelX = nz * 7;
        }
      }

      for (const v of this.vehicles) {
        const dx = prop.position.x - v.position.x;
        const dz = prop.position.z - v.position.z;
        const minR = prop.radius + 1.55;
        const dSq = dx * dx + dz * dz;
        if (dSq < minR * minR && prop.position.y < v.position.y + 1.6) {
          const d = Math.max(0.01, Math.sqrt(dSq));
          const nx = dx / d;
          const nz = dz / d;
          const imp = Math.max(6, Math.abs(v.speed) * 1.18) / prop.mass;
          prop.position.x = v.position.x + nx * minR;
          prop.position.z = v.position.z + nz * minR;
          prop.velocity.x += nx * imp;
          prop.velocity.z += nz * imp;
          prop.velocity.y = Math.max(prop.velocity.y, 3.2 + Math.abs(v.speed) * 0.24);
          prop.angVelZ = -nx * imp * 0.85;
          prop.angVelX = nz * imp * 0.85;
          if (Math.abs(v.speed) > 6) this.audio.playImpact(0.32);
        }
      }

      for (const p of this.policeUnits) {
        if (!p.active) continue;
        const dx = prop.position.x - p.position.x;
        const dz = prop.position.z - p.position.z;
        const minR = prop.radius + 1.55;
        const dSq = dx * dx + dz * dz;
        if (dSq < minR * minR) {
          const d = Math.max(0.01, Math.sqrt(dSq));
          const nx = dx / d;
          const nz = dz / d;
          const imp = Math.max(6, Math.abs(p.speed) * 1.15) / prop.mass;
          prop.position.x = p.position.x + nx * minR;
          prop.position.z = p.position.z + nz * minR;
          prop.velocity.x += nx * imp;
          prop.velocity.z += nz * imp;
          prop.velocity.y = Math.max(prop.velocity.y, 3.4);
          prop.angVelZ = -nx * imp * 0.8;
          prop.angVelX = nz * imp * 0.8;
        }
      }

      if (
        prop.velocity.lengthSq() > 0.002 ||
        prop.position.y > 0.002 ||
        Math.abs(prop.angVelX) > 0.01 ||
        Math.abs(prop.angVelZ) > 0.01
      ) {
        prop.velocity.y -= 19.5 * delta;
        prop.position.x += prop.velocity.x * delta;
        prop.position.y += prop.velocity.y * delta;
        prop.position.z += prop.velocity.z * delta;

        prop.mesh.rotation.x += prop.angVelX * delta;
        prop.mesh.rotation.z += prop.angVelZ * delta;

        if (prop.position.y <= 0) {
          prop.position.y = 0;
          prop.velocity.y = prop.velocity.y < -1.5 ? -prop.velocity.y * 0.42 : 0;
          const damp = Math.exp(-3.8 * delta);
          prop.velocity.x *= damp;
          prop.velocity.z *= damp;
          prop.angVelX *= damp;
          prop.angVelZ *= damp;
        }

        if (prop.position.x < -lim || prop.position.x > this.world.playableMaxX) {
          prop.position.x = THREE.MathUtils.clamp(prop.position.x, -lim, this.world.playableMaxX);
          prop.velocity.x *= -0.5;
        }
        if (Math.abs(prop.position.z) > lim) {
          prop.position.z = THREE.MathUtils.clamp(prop.position.z, -lim, lim);
          prop.velocity.z *= -0.5;
        }
        this.resolveActorCollisions(prop.position, prop.radius);
        prop.mesh.position.copy(prop.position);
      }
    }
  }

  private updateInteractiveLandmarks(delta: number): void {
    const pos = this.activeVehicle ? this.activeVehicle.position : this.playerPos;

    // 1. Pay 'n' Spray Garage (-45, 22)
    if (this.activeVehicle && this.sprayCooldown <= 0) {
      const dx = pos.x - -45;
      const dz = pos.z - 22;
      if (dx * dx + dz * dz < 16) {
        this.sprayCooldown = 6.5;
        this.health = 100;
        this.wanted = Math.max(0, this.wanted - 2);
        this.wantedCooldown = 0;
        this.paintCycleIndex = (this.paintCycleIndex + 1) % VICE_PAINT_COLORS.length;
        const newColor = VICE_PAINT_COLORS[this.paintCycleIndex];
        this.activeVehicle.bodyPivot.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mat = (obj as THREE.Mesh).material;
            if (mat instanceof THREE.MeshPhysicalMaterial && !mat.transparent) {
              mat.color.setHex(newColor);
            }
          }
        });
        this.audio.playSprayRepair();
        this.showToast('ورشة Pay \'n\' Spray: تم طلاء السيارة وإصلاحها وتخفيض المطاردة!', 4.0);
        this.emitHud();
      }
    }

    // 2. Corniche Cafe (100, -30)
    if (this.cafeCooldown <= 0) {
      const dx = pos.x - 100;
      const dz = pos.z - -30;
      if (dx * dx + dz * dz < 18) {
        this.cafeCooldown = 12;
        this.health = Math.min(100, this.health + 25);
        this.audio.playMedkit();
        this.showToast('كافيه كورنيش فايس: استراحة منعشة (+25 صحة)', 3.6);
        this.emitHud();
      }
    }

    // 3. Midan Plaza Fountain (0, 0)
    const fDistSq = pos.x * pos.x + pos.z * pos.z;
    if (fDistSq < 84 && this.health < 100) {
      this.health = Math.min(100, this.health + 4 * delta);
      if (!this.fountainNotified) {
        this.fountainNotified = true;
        this.showToast('نافورة ميدان أبنوب: طاقة متجددة بالقرب من المسلة', 3.0);
      }
    } else if (fDistSq >= 120) {
      this.fountainNotified = false;
    }

    // 4. Proximity Shop & Buyable Property Prompts
    let prompt: ShopPromptState | null = null;
    const ammuDx = pos.x - this.world.ammuNationPos.x;
    const ammuDz = pos.z - this.world.ammuNationPos.z;
    if (ammuDx * ammuDx + ammuDz * ammuDz < 14) {
      const hasSmg = this.unlockedWeapons.includes('smg');
      const cost = hasSmg ? 300 : 550;
      prompt = {
        kind: 'ammu',
        id: 'ammu_nation',
        title: 'متجر الأسلحة Ammu-Nation',
        subtitle: hasSmg ? 'تعبئة ذخيرة مسدس + رشاش + درع 100%' : 'شراء رشاش SMG + درع واقي 100%',
        cost,
        actionLabel: hasSmg ? 'تعبئة ودرع ($300)' : 'شراء SMG ودرع ($550)',
        canAfford: this.money >= cost,
      };
    } else {
      for (const prop of this.world.properties) {
        if (this.ownedPropertyIds.has(prop.id)) continue;
        const pdx = pos.x - prop.x;
        const pdz = pos.z - prop.z;
        if (pdx * pdx + pdz * pdz < 14) {
          prompt = {
            kind: 'property',
            id: prop.id,
            title: prop.nameAr,
            subtitle: prop.subtitle,
            cost: prop.cost,
            actionLabel: `شراء العقار ($${prop.cost})`,
            canAfford: this.money >= prop.cost,
          };
          break;
        }
      }
    }
    this.nearShopPrompt = prompt;
  }

  private updateMissions(delta: number): void {
    const pos = this.activeVehicle ? this.activeVehicle.position : this.playerPos;

    if (!this.missionActive) {
      if (this.missionReTriggerCooldown <= 0) {
        const dx = pos.x - this.missionStartPos.x;
        const dz = pos.z - this.missionStartPos.z;
        if (dx * dx + dz * dz < 10.5) {
          this.startMission();
        }
      }
      return;
    }

    const def = MISSIONS[this.missionIndex % MISSIONS.length];

    if (this.missionTimeLeft !== null) {
      this.missionTimeLeft -= delta;
      if (this.missionTimeLeft <= 0) {
        this.cancelMission();
        this.audio.playImpact(0.7);
        return;
      }
    }

    const [tx, tz] = def.waypoints[this.missionStep];
    const dx = pos.x - tx;
    const dz = pos.z - tz;
    const reachedTarget = dx * dx + dz * dz < 16;

    if (def.requireEscapePolice) {
      if (reachedTarget) {
        this.missionReachedSafeSpot = true;
        this.missionTargetBeacon.visible = false;
      }
      if (this.missionReachedSafeSpot && this.wanted === 0) {
        this.completeCurrentMission(def);
      }
      return;
    }

    if (reachedTarget) {
      if (this.missionStep + 1 < def.waypoints.length) {
        this.missionStep += 1;
        const [nx, nz] = def.waypoints[this.missionStep];
        const nextBeaconY = this.getSurfaceHeightAt(nx, nz, 4.5).height;
        this.missionTargetBeacon.position.set(nx, nextBeaconY, nz);
        this.audio.playCoin();
      } else {
        this.completeCurrentMission(def);
      }
    }
  }

  private updateHighScore(): void {
    if (this.money > this.highScore) {
      this.highScore = this.money;
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
      } catch {
        // ignore
      }
    }
  }

  private completeCurrentMission(def: MissionDef): void {
    this.money += def.reward;
    this.updateHighScore();

    this.missionActive = false;
    this.missionTimeLeft = null;
    this.missionTargetBeacon.visible = false;
    this.missionStartBeacon.visible = true;
    this.missionReTriggerCooldown = 3.0;
    this.missionsCompletedCount += 1;
    this.missionIndex = (this.missionIndex + 1) % MISSIONS.length;

    this.completedFlashTitle = def.title;
    this.completedReward = def.reward;
    this.completedFlashTimer = 4.5;
    this.audio.playMissionSuccess();
    this.emitHud();
  }

  private raiseWanted(amount: number): void {
    const prev = this.wanted;
    this.wanted = Math.min(5, this.wanted + amount);
    this.peakWanted = Math.max(this.peakWanted, this.wanted);
    this.wantedCooldown = 0;
    if (prev === 0 && this.wanted > 0) {
      this.activatePoliceUnits();
    }
  }

  private activatePoliceUnits(): void {
    const needed = Math.min(3, 1 + Math.floor(this.wanted / 2));
    const inEast = this.playerPos.x > 130;
    const minX = inEast ? 160 : -108;
    const maxX = inEast ? 264 : 98;
    for (let i = 0; i < this.policeUnits.length; i++) {
      const unit = this.policeUnits[i];
      if (i < needed && !unit.active && unit.respawnCooldown <= 0) {
        const spawnAngle = (i * Math.PI * 2) / 3 + 0.5;
        unit.position.set(
          THREE.MathUtils.clamp(this.playerPos.x + Math.cos(spawnAngle) * 52, minX, maxX),
          0,
          THREE.MathUtils.clamp(this.playerPos.z + Math.sin(spawnAngle) * 52, -106, 106)
        );
        this.resolveActorCollisions(unit.position, 2.0);
        unit.health = unit.maxHealth;
        unit.active = true;
        unit.group.visible = true;
        unit.group.position.copy(unit.position);
      }
    }
  }

  private updatePoliceChopper(delta: number): void {
    if (this.wanted >= 4) {
      if (!this.policeChopper.active) {
        this.policeChopper.active = true;
        this.policeChopper.group.visible = true;
      }
      this.policeChopper.orbitAngle += delta * 0.65;
      const cx = this.playerPos.x + Math.cos(this.policeChopper.orbitAngle) * 20;
      const cz = this.playerPos.z + Math.sin(this.policeChopper.orbitAngle) * 20;
      this.policeChopper.group.position.set(cx, 23, cz);
      this.policeChopper.group.lookAt(this.playerPos.x, 21, this.playerPos.z);
      this.policeChopper.mainRotor.rotation.y += delta * 24;
      this.policeChopper.tailRotor.rotation.x += delta * 26;
    } else if (this.policeChopper.active) {
      this.policeChopper.active = false;
      this.policeChopper.group.visible = false;
    }
  }

  private updatePolice(delta: number): void {
    for (const p of this.policeUnits) {
      if (p.respawnCooldown > 0) p.respawnCooldown = Math.max(0, p.respawnCooldown - delta);
    }

    if (this.wanted <= 0) {
      this.policeUnits.forEach((p) => {
        p.active = false;
        p.group.visible = false;
        if (p.sirenLight) p.sirenLight.intensity = 0;
      });
      return;
    }

    this.activatePoliceUnits();
    this.sirenTimer += delta * 10;
    const redPhase = Math.sin(this.sirenTimer) > 0;

    let closestDist = Infinity;

    for (let i = 0; i < this.policeUnits.length; i++) {
      const p = this.policeUnits[i];
      if (!p.active) continue;

      (p.redBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity = redPhase ? 2.4 : 0.15;
      (p.blueBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity = redPhase ? 0.15 : 2.4;
      if (p.sirenLight) {
        p.sirenLight.color.setHex(redPhase ? 0xef4444 : 0x3b82f6);
        p.sirenLight.intensity = 2.0;
      }

      const flankAngle = i === 0 ? 0 : i === 1 ? 0.32 : -0.32;
      let goalX = this.playerPos.x;
      let goalZ = this.playerPos.z;

      // Cross-city smart bridge routing: steer via nearest waterfront bridge if on opposite bank
      const copWest = p.position.x < 106;
      const copEast = p.position.x > 154;
      const playerWest = this.playerPos.x < 106;
      const playerEast = this.playerPos.x > 154;
      if ((copWest && playerEast) || (copEast && playerWest)) {
        const bridgesZ = [-60, 0, 60];
        let bestBZ = 0;
        let bestDist = Infinity;
        for (const bz of bridgesZ) {
          const d = Math.abs(p.position.z - bz) + Math.abs(this.playerPos.z - bz);
          if (d < bestDist) {
            bestDist = d;
            bestBZ = bz;
          }
        }
        goalX = copWest ? 105 : 155;
        goalZ = bestBZ;
      }

      _vec3A.set(goalX - p.position.x, 0, goalZ - p.position.z);
      const distGoal = _vec3A.length();
      const playerDist = Math.hypot(this.playerPos.x - p.position.x, this.playerPos.z - p.position.z);
      if (playerDist < closestDist) closestDist = playerDist;

      if (distGoal > 0.2) {
        let targetHeading = Math.atan2(_vec3A.x, _vec3A.z) + flankAngle * (playerDist > 16 ? 1 : 0);

        // 2-ray smart obstacle avoidance feeler for police pursuit
        const fL = this.isBlockedForAi(
          p.position.x + Math.sin(p.angle + 0.42) * 5.2,
          p.position.z + Math.cos(p.angle + 0.42) * 5.2,
          1.6
        );
        const fR = this.isBlockedForAi(
          p.position.x + Math.sin(p.angle - 0.42) * 5.2,
          p.position.z + Math.cos(p.angle - 0.42) * 5.2,
          1.6
        );
        if (fL && !fR) targetHeading = p.angle - 0.9;
        else if (fR && !fL) targetHeading = p.angle + 0.9;

        let diff = targetHeading - p.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.angle += diff * Math.min(1, delta * 4.2);

        const chaseSpeed = 14 + this.wanted * 2.2;
        p.speed = THREE.MathUtils.damp(p.speed, chaseSpeed, 4, delta);

        p.position.x += Math.sin(p.angle) * p.speed * delta;
        p.position.z += Math.cos(p.angle) * p.speed * delta;
        const hitBuilding = this.resolveActorCollisions(p.position, 1.75);
        if (hitBuilding) {
          p.angle += (i % 2 === 0 ? 1 : -1) * 1.4 * delta;
        }
        p.position.y = this.getSurfaceHeightAt(p.position.x, p.position.z, p.position.y).height;

        p.bodyPivot.rotation.z = THREE.MathUtils.damp(
          p.bodyPivot.rotation.z,
          THREE.MathUtils.clamp(-diff * 0.08, -0.07, 0.07),
          8,
          delta
        );

        p.wheels.forEach((w) => {
          w.rotation.x += (p.speed * delta) / 0.42;
        });
      }

      if (this.activeVehicle) {
        const dx = this.activeVehicle.position.x - p.position.x;
        const dz = this.activeVehicle.position.z - p.position.z;
        const minSep = 3.2;
        const dSq = dx * dx + dz * dz;
        if (dSq < minSep * minSep && Math.abs(this.activeVehicle.position.y - p.position.y) < 1.8) {
          const d = Math.max(0.01, Math.sqrt(dSq));
          const nx = dx / d;
          const nz = dz / d;
          p.position.x -= nx * (minSep - d) * 0.65;
          p.position.z -= nz * (minSep - d) * 0.65;
          p.speed *= -0.3;
        }
      }

      p.group.position.copy(p.position);
      p.group.rotation.y = p.angle;

      const hitRadius = this.activeVehicle ? 3.3 : 2.1;
      if (playerDist < hitRadius && this.damageCooldown <= 0 && Math.abs(this.playerPos.y - p.position.y) < 2.2) {
        if (this.activeVehicle) {
          this.activeVehicle.speed *= 0.65;
        }
        this.damagePlayer(this.activeVehicle ? 11 : 18);
        if (this.phase === 'busted') return;
      }
    }

    if (closestDist > 42) {
      this.wantedCooldown += delta / 7.0;
      if (this.wantedCooldown >= 1) {
        this.wantedCooldown = 0;
        this.wanted = Math.max(0, this.wanted - 1);
      }
    } else {
      this.wantedCooldown = Math.max(0, this.wantedCooldown - delta * 0.25);
    }
  }

  private triggerWasted(): void {
    this.audio.playWasted();
    if (document.pointerLockElement === this.renderer.domElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
    this.lastRunStats = {
      moneyLost: this.money,
      peakWanted: this.peakWanted,
      coinsEarned: this.coinsCollected,
      survivedSeconds: Math.round(this.runElapsed),
      missionsDone: this.missionsCompletedCount,
      gangsDefeated: this.gangsDefeated,
    };
    this.aiming = false;
    this.attackHeld = false;
    this.wanted = 0;
    this.wastedTimer = 0;
    this.policeChopper.active = false;
    this.policeChopper.group.visible = false;
    this.phase = 'wasted';
    this.emitHud();
  }

  private triggerBusted(): void {
    this.audio.playBusted();
    this.lastRunStats = {
      moneyLost: this.money,
      peakWanted: this.peakWanted,
      coinsEarned: this.coinsCollected,
      survivedSeconds: Math.round(this.runElapsed),
      missionsDone: this.missionsCompletedCount,
      gangsDefeated: this.gangsDefeated,
    };
    this.wanted = 0;
    this.missionActive = false;
    this.missionTargetBeacon.visible = false;
    this.policeChopper.active = false;
    this.policeChopper.group.visible = false;
    this.phase = 'busted';
    this.emitHud();
  }

  private animateCollectibles(delta: number, elapsed: number): void {
    const collectorPos = this.activeVehicle ? this.activeVehicle.position : this.playerPos;
    const pickupDist = this.activeVehicle ? 2.85 : 1.8;

    for (const item of this.collectibles) {
      if (item.collected) {
        item.respawnTimer -= delta;
        if (item.respawnTimer <= 0) {
          item.collected = false;
          item.group.visible = true;
        }
        continue;
      }

      item.group.rotation.y += delta * 2.4;
      item.group.position.y = Math.sin(elapsed * 3 + item.id) * 0.14;

      if (this.phase !== 'playing') continue;

      const dx = collectorPos.x - item.position.x;
      const dz = collectorPos.z - item.position.z;
      if (dx * dx + dz * dz < pickupDist * pickupDist) {
        item.collected = true;
        item.respawnTimer = item.kind === 'coin' ? 18 : 25;
        item.group.visible = false;

        if (item.kind === 'coin') {
          this.money += item.value;
          this.coinsCollected += 1;
          this.updateHighScore();
          this.audio.playCoin();
          if (this.coinsCollected % 5 === 0) {
            this.raiseWanted(1);
          }
        } else {
          this.health = Math.min(100, this.health + item.value);
          this.audio.playMedkit();
        }
        this.emitHud();
      }
    }
  }

  private updateCamera(delta: number): void {
    const targetPos = this.activeVehicle ? this.activeVehicle.position : this.playerPos;

    if (this.aiming && !this.activeVehicle) {
      // Over-the-Shoulder Realistic PC ADS Aiming Camera
      const forwardAngle = this.camOrbitAngle + Math.PI;
      const rightX = Math.cos(this.camOrbitAngle);
      const rightZ = -Math.sin(this.camOrbitAngle);
      _camGoal.set(
        this.playerPos.x + Math.sin(this.camOrbitAngle) * 3.1 + rightX * 0.78,
        1.88 + this.camPitch * 0.65 + this.recoilOffset * 0.22,
        this.playerPos.z + Math.cos(this.camOrbitAngle) * 3.1 + rightZ * 0.78
      );
      _lookGoal.set(
        this.playerPos.x + Math.sin(forwardAngle) * 26 + rightX * 0.35,
        1.55 - this.camPitch * 5.2 + this.recoilOffset * 0.4,
        this.playerPos.z + Math.cos(forwardAngle) * 26 + rightZ * 0.35
      );
    } else if (this.cameraMode === 'top') {
      _camGoal.set(targetPos.x, 34 + this.camZoomOffset * 2.5, targetPos.z + 14);
      _lookGoal.set(targetPos.x, 0, targetPos.z);
    } else if (this.activeVehicle) {
      const car = this.activeVehicle;
      const dist = Math.max(5.2, (this.cameraMode === 'cinematic' ? 11.5 : 8.8) + this.camZoomOffset);
      const pitch = Math.max(0.14, this.camPitch);
      const horizDist = Math.cos(pitch) * dist;
      const height = 1.65 + Math.sin(pitch) * dist + car.position.y * 0.85;
      const behindAngle = car.angle + Math.PI + this.camOrbitAngle;
      _camGoal.set(
        car.position.x + Math.sin(behindAngle) * horizDist,
        height,
        car.position.z + Math.cos(behindAngle) * horizDist
      );
      _lookGoal.set(
        car.position.x + Math.sin(car.angle) * 3.5,
        1.2 + car.position.y * 0.7,
        car.position.z + Math.cos(car.angle) * 3.5
      );
    } else {
      const dist = Math.max(4.2, (this.cameraMode === 'cinematic' ? 9.5 : 7.2) + this.camZoomOffset);
      const pitch = Math.max(0.08, this.camPitch);
      const horizDist = Math.cos(pitch) * dist;
      const height = 1.7 + Math.sin(pitch) * dist + this.playerPos.y * 0.5;
      _camGoal.set(
        this.playerPos.x + Math.sin(this.camOrbitAngle) * horizDist,
        height,
        this.playerPos.z + Math.cos(this.camOrbitAngle) * horizDist
      );
      _lookGoal.set(this.playerPos.x, 1.5 + this.playerPos.y * 0.6, this.playerPos.z);
    }

    const dampSpd = this.aiming ? 16 : 9;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, dampSpd, delta);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, dampSpd, delta);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, dampSpd, delta);

    _camCurrentLook.x = THREE.MathUtils.damp(_camCurrentLook.x, _lookGoal.x, this.aiming ? 18 : 11, delta);
    _camCurrentLook.y = THREE.MathUtils.damp(_camCurrentLook.y, _lookGoal.y, this.aiming ? 18 : 11, delta);
    _camCurrentLook.z = THREE.MathUtils.damp(_camCurrentLook.z, _lookGoal.z, this.aiming ? 18 : 11, delta);
    this.camera.lookAt(_camCurrentLook);

    const targetFov = this.aiming
      ? 48
      : this.activeVehicle
        ? 65 + (Math.abs(this.activeVehicle.speed) / this.activeVehicle.maxSpeed) * 14
        : 65;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 9, delta);
      this.camera.updateProjectionMatrix();
    }
  }

  private getMissionSnapshot(): MissionHudState {
    const def = MISSIONS[this.missionIndex % MISSIONS.length];
    if (!this.missionActive) {
      return {
        active: false,
        missionIndex: this.missionIndex,
        title: def.title,
        objective: 'ادخل الدائرة الوردية في الميدان أو اضغط M لبدء المهمة',
        progressText: `${this.missionsCompletedCount} مهام مكتملة`,
        timeLeft: null,
        reward: def.reward,
        targetX: this.missionStartPos.x,
        targetZ: this.missionStartPos.z,
        completedFlashTitle: this.completedFlashTitle,
        completedReward: this.completedReward,
        missionsCompletedCount: this.missionsCompletedCount,
      };
    }

    const [tx, tz] = def.waypoints[this.missionStep];
    const objective =
      def.requireEscapePolice && this.missionReachedSafeSpot
        ? 'تخلص من الشرطة الآن حتى تختفي النجوم!'
        : def.objectivePrefix;

    return {
      active: true,
      missionIndex: this.missionIndex,
      title: def.title,
      objective,
      progressText:
        def.waypoints.length > 1
          ? `نقطة ${this.missionStep + 1} من ${def.waypoints.length}`
          : def.requireEscapePolice && this.missionReachedSafeSpot
            ? 'اهرب من نطاق الدوريات'
            : 'توجّه للهدف السماوي',
      timeLeft: this.missionTimeLeft !== null ? Math.max(0, Math.ceil(this.missionTimeLeft)) : null,
      reward: def.reward,
      targetX: def.requireEscapePolice && this.missionReachedSafeSpot ? null : tx,
      targetZ: def.requireEscapePolice && this.missionReachedSafeSpot ? null : tz,
      completedFlashTitle: this.completedFlashTitle,
      completedReward: this.completedReward,
      missionsCompletedCount: this.missionsCompletedCount,
    };
  }

  private emitHud(): void {
    const nearest = !this.activeVehicle ? this.findNearestVehicle(5.0) : null;
    const speedKmh = this.activeVehicle ? Math.abs(Math.round(this.activeVehicle.speed * 4.5)) : 0;

    const blips: MinimapBlip[] = [
      { x: -45, z: 22, kind: 'landmark' },
      { x: 100, z: -30, kind: 'landmark' },
      { x: 298, z: 74, kind: 'port' },
      { x: 336, z: -82, kind: 'lighthouse' },
      { x: this.world.ammuNationPos.x, z: this.world.ammuNationPos.z, kind: 'shop' },
    ];
    for (const prop of this.world.properties) {
      blips.push({ x: prop.x, z: prop.z, kind: 'property' });
    }
    for (const b of this.world.enterableBuildings) {
      blips.push({ x: b.doorCenter.x, z: b.doorCenter.z, kind: 'interior' });
    }
    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;
      blips.push({ x: v.position.x, z: v.position.z, kind: 'car', heading: v.angle });
    }
    for (const p of this.policeUnits) {
      if (!p.active) continue;
      blips.push({ x: p.position.x, z: p.position.z, kind: 'police', heading: p.angle });
    }
    for (const g of this.gangEnemies) {
      if (!g.alive) continue;
      blips.push({ x: g.position.x, z: g.position.z, kind: 'gang' });
    }
    for (const c of this.collectibles) {
      if (c.collected) continue;
      blips.push({ x: c.position.x, z: c.position.z, kind: c.kind });
    }
    for (const n of this.npcs) {
      if (!n.alive) continue;
      blips.push({ x: n.position.x, z: n.position.z, kind: 'npc' });
    }

    const mission = this.getMissionSnapshot();
    if (mission.targetX !== null && mission.targetZ !== null) {
      blips.push({ x: mission.targetX, z: mission.targetZ, kind: 'mission' });
    }

    const activePos = this.activeVehicle ? this.activeVehicle.position : this.playerPos;
    const activeHeading = this.activeVehicle ? this.activeVehicle.angle : this.playerAngle;
    const introProgress = THREE.MathUtils.clamp(this.introTimer / this.introDuration, 0, 1);
    const introSlideIndex =
      introProgress < 0.32
        ? 0
        : introProgress < 0.385
          ? 1
          : introProgress < 0.45
            ? 2
            : introProgress < 0.59
              ? 3
              : introProgress < 0.73
                ? 4
                : introProgress < 0.87
                  ? 5
                  : 6;

    let passivePerTick = 0;
    for (const prop of this.world.properties) {
      if (this.ownedPropertyIds.has(prop.id)) passivePerTick += prop.income;
    }

    this.onHudUpdate({
      phase: this.phase,
      introProgress,
      introSlideIndex,
      wastedProgress:
        this.phase === 'wasted'
          ? THREE.MathUtils.clamp(this.wastedTimer / this.wastedDuration, 0, 1)
          : 0,
      money: this.money,
      highScore: this.highScore,
      wanted: this.wanted,
      health: Math.round(this.health),
      armor: Math.round(this.armor),
      speedKmh,
      inCar: Boolean(this.activeVehicle),
      canEnterCar: Boolean(nearest),
      activeVehicleName: this.activeVehicle?.nameAr ?? '',
      nearestVehicleName: nearest?.nameAr ?? '',
      coinsCollected: this.coinsCollected,
      coinsInWorld: this.collectibles.filter((c) => !c.collected && c.kind === 'coin').length,
      districtName: getDistrictName(activePos.x, activePos.z),
      timeOfDay: this.timeOfDay,
      cameraMode: this.cameraMode,
      graphicsPreset: this.graphicsPreset,
      soundEnabled: this.audio.isEnabled(),
      pointerLocked: this.pointerLocked,
      playerX: activePos.x,
      playerZ: activePos.z,
      playerHeading: activeHeading,
      wantedCooldownProgress: this.wantedCooldown,
      boneCount: this.playerRig.bones.length,
      weapon: this.weapon,
      ammo: { ...this.ammo },
      unlockedWeapons: [...this.unlockedWeapons],
      aiming: this.aiming,
      headlightsOn: this.headlightsOn,
      activeInteriorName: this.activeInteriorName,
      radioStation: this.radioStation,
      radioLabel: RADIO_LABELS[this.radioStation],
      nearShopPrompt: this.nearShopPrompt,
      propertiesOwnedCount: this.ownedPropertyIds.size,
      propertiesTotal: this.world.properties.length,
      passiveIncomePerMin: passivePerTick * 5,
      gangsDefeated: this.gangsDefeated,
      policeDisabled: this.policeDisabled,
      stuntJumpsCompleted: this.stuntJumpsCompleted,
      interactionToast: this.interactionToast,
      mission,
      lastRunStats: this.lastRunStats,
      blips,
      mapBuildings: this.world.mapBuildings,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.audio.dispose();
    this.textures.dispose();
    this.composer?.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else if (mesh.material) {
          mesh.material.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
