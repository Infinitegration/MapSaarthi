export type DeviceTier = 'LOW' | 'MID' | 'HIGH';

export type GraphicsPreference = 'AUTO' | DeviceTier;

export type LightingPreset = 'day' | 'golden' | 'dusk';

export type CameraPreset = 'hero' | 'map_iso' | 'street' | 'top';

export type MaterialFinish = 'stucco' | 'sandstone' | 'brick' | 'concrete' | 'wood';

export type InteriorTheme = 'clinic' | 'cafe' | 'hotel' | 'retail';

export type SceneObjectType =
  | 'building_block'
  | 'pitched_roof'
  | 'dome_chhatri'
  | 'veranda_porch'
  | 'window_grid'
  | 'door_entrance'
  | 'jharokha'
  | 'signboard'
  | 'awning'
  | 'banner'
  | 'outdoor_seating'
  | 'counter_kiosk'
  | 'tree'
  | 'palm_tree'
  | 'potted_plant'
  | 'pool'
  | 'fountain'
  | 'street_lamp'
  | 'diya_row'
  | 'boundary_wall'
  | 'car'
  | 'auto_rickshaw'
  | 'two_wheeler'
  | 'custom_voxels';

export interface CustomVoxelItem {
  pos: [number, number, number];
  color: string;
  emissive?: boolean;
}

export interface SceneObjectSpec {
  id: string;
  type: SceneObjectType;
  label?: string;
  position: [number, number, number];
  rotationY?: number; // radians
  size?: [number, number, number]; // width, height, depth in meters/grid units
  color?: string;
  accentColor?: string;
  materialFinish?: MaterialFinish;
  interiorTheme?: InteriorTheme;
  floors?: number;
  text?: string;
  subtext?: string;
  emissiveAtDusk?: boolean;
  rows?: number;
  cols?: number;
  voxels?: CustomVoxelItem[];
}

export interface NeighbourBuildingSpec {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  color?: string;
  floors?: number;
}

export interface SceneBusinessInfo {
  name: string;
  nameHi?: string;
  category: string;
  address: string;
  city: string;
  highlights: string[];
  whatsappNumber?: string;
  phone?: string;
  mapsQuery?: string;
}

export interface SceneStyleConfig {
  theme: 'heritage' | 'modern_clinic' | 'warm_cafe' | 'bazaar_shop';
  defaultLighting: LightingPreset;
  groundColor: string;
  roadColor: string;
  sidewalkColor: string;
  accentHex: string;
}

export interface SceneSiteConfig {
  plotWidth: number;
  plotDepth: number;
  hasFrontRoad: boolean;
  pinPosition: [number, number, number];
}

export interface SceneSpec {
  id: string;
  version: '1.0';
  business: SceneBusinessInfo;
  style: SceneStyleConfig;
  site: SceneSiteConfig;
  objects: SceneObjectSpec[];
  neighbours?: NeighbourBuildingSpec[];
}

export interface ScenePatch {
  add?: SceneObjectSpec[];
  update?: Array<Partial<SceneObjectSpec> & { id: string }>;
  remove?: string[];
}

export interface TierProfile {
  tier: DeviceTier;
  label: string;
  labelHi: string;
  maxPixelRatio: number;
  enableShadows: boolean;
  shadowMapSize: number;
  enableAntialias: boolean;
  enableBloom: boolean;
  enableEnvironmentIBL: boolean;
  canvasTextureSize: number;
  targetFps: number;
  maxTriangles: number;
  maxTextureMemoryMb: number;
}

export interface DeviceCapabilities {
  detectedTier: DeviceTier;
  deviceMemoryGb: number | null;
  hardwareConcurrency: number;
  maxTextureSize: number;
  rendererString: string;
  isSoftwareGl: boolean;
  saveData: boolean;
  webglVersion: 0 | 1 | 2;
  reason: string;
}

export interface RuntimeTelemetry {
  activeTier: DeviceTier;
  detectedTier: DeviceTier;
  preference: GraphicsPreference;
  fps: number;
  triangles: number;
  drawCalls: number;
  isSoftwareGl: boolean;
  saveData: boolean;
  lowBattery: boolean;
  isPaused: boolean;
  contextLost: boolean;
  placeholderMode: boolean;
}
