import type * as THREE from 'three';

export type GamePhase = 'intro' | 'menu' | 'playing' | 'paused' | 'wasted' | 'busted';
export type TimeOfDay = 'sunset' | 'night' | 'day';
export type CameraMode = 'chase' | 'cinematic' | 'top';
export type WeaponId = 'fists' | 'bat' | 'pistol' | 'smg';
export type RadioStationId = 'flash_fm' | 'v_rock' | 'fever_105' | 'off';
export type GraphicsPreset = 'ultra' | 'high';

export interface MapBuildingRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  kind?:
    | 'building'
    | 'house'
    | 'diner'
    | 'barber'
    | 'bank'
    | 'club'
    | 'hospital'
    | 'mall'
    | 'lounge'
    | 'port'
    | 'lighthouse';
  label?: string;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind:
    | 'car'
    | 'police'
    | 'coin'
    | 'medkit'
    | 'mission'
    | 'npc'
    | 'landmark'
    | 'gang'
    | 'shop'
    | 'property'
    | 'interior'
    | 'lighthouse'
    | 'port';
  heading?: number;
}

export interface MissionHudState {
  active: boolean;
  missionIndex: number;
  title: string;
  objective: string;
  progressText: string;
  timeLeft: number | null;
  reward: number;
  targetX: number | null;
  targetZ: number | null;
  completedFlashTitle: string | null;
  completedReward: number;
  missionsCompletedCount: number;
}

export interface ShopPromptState {
  kind: 'ammu' | 'property';
  id: string;
  title: string;
  subtitle: string;
  cost: number;
  actionLabel: string;
  canAfford: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  introProgress: number;
  introSlideIndex: number;
  wastedProgress: number;
  money: number;
  highScore: number;
  wanted: number;
  health: number;
  armor: number;
  speedKmh: number;
  inCar: boolean;
  canEnterCar: boolean;
  activeVehicleName: string;
  nearestVehicleName: string;
  coinsCollected: number;
  coinsInWorld: number;
  districtName: string;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  graphicsPreset: GraphicsPreset;
  soundEnabled: boolean;
  pointerLocked: boolean;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  wantedCooldownProgress: number;
  boneCount: number;
  weapon: WeaponId;
  ammo: Record<WeaponId, number>;
  unlockedWeapons: WeaponId[];
  aiming: boolean;
  headlightsOn: boolean;
  activeInteriorName: string | null;
  radioStation: RadioStationId;
  radioLabel: string;
  nearShopPrompt: ShopPromptState | null;
  propertiesOwnedCount: number;
  propertiesTotal: number;
  passiveIncomePerMin: number;
  gangsDefeated: number;
  policeDisabled: number;
  stuntJumpsCompleted: number;
  interactionToast: string | null;
  mission: MissionHudState;
  lastRunStats: {
    moneyLost: number;
    peakWanted: number;
    coinsEarned: number;
    survivedSeconds: number;
    missionsDone: number;
    gangsDefeated: number;
  } | null;
  blips: MinimapBlip[];
  mapBuildings: MapBuildingRect[];
}

export interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface DrivableVehicle {
  id: string;
  nameAr: string;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  doorLeftPivot: THREE.Group;
  doorRightPivot: THREE.Group;
  doorLeftAngle: number;
  doorRightAngle: number;
  brakeLights: THREE.Mesh[];
  headlights: THREE.Mesh[];
  headlightCones: THREE.Mesh[];
  spotLight: THREE.SpotLight | null;
  position: THREE.Vector3;
  angle: number;
  speed: number;
  steerAngle: number;
  maxSpeed: number;
  accel: number;
  handling: number;
  halfWidth: number;
  halfLength: number;
  isTraffic?: boolean;
  trafficDir?: number;
}

export interface PoliceUnit {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  wheels: THREE.Object3D[];
  redBeacon: THREE.Mesh;
  blueBeacon: THREE.Mesh;
  sirenLight: THREE.PointLight | null;
  position: THREE.Vector3;
  angle: number;
  speed: number;
  active: boolean;
  health: number;
  maxHealth: number;
  respawnCooldown: number;
}

export interface CollectibleItem {
  id: number;
  kind: 'coin' | 'medkit';
  value: number;
  group: THREE.Group;
  position: THREE.Vector3;
  collected: boolean;
  respawnTimer: number;
}
