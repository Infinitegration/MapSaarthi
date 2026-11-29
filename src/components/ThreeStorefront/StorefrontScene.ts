import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  AdaptiveTierController,
  TIER_PROFILES,
  watchBatteryStatus,
} from './deviceTier';
import {
  BuildContext,
  buildMapPin,
  buildPlaceholderDiorama,
  buildSceneObject,
  buildSiteBase,
  createContactShadowTexture,
} from './objectBuilders';
import { ProceduralPbrLibrary } from './pbrTextures';
import type {
  CameraPreset,
  DeviceCapabilities,
  DeviceTier,
  GraphicsPreference,
  InteriorTheme,
  LightingPreset,
  MaterialFinish,
  RuntimeTelemetry,
  SceneObjectSpec,
  ScenePatch,
  SceneSpec,
} from './types';

interface BuildInAnim {
  object: THREE.Object3D;
  delay: number;
  elapsed: number;
  duration: number;
}

export interface StorefrontSceneCallbacks {
  onTelemetry?: (telemetry: RuntimeTelemetry) => void;
  onPinClick?: (spec: SceneSpec) => void;
  onObjectSelect?: (obj: SceneObjectSpec | null) => void;
  onContextLost?: (lost: boolean) => void;
  onWebGLUnsupported?: () => void;
}

const LIGHTING_CONFIGS: Record<
  LightingPreset,
  {
    bg: number;
    skyTop: number;
    skyHorizon: number;
    skyBottom: number;
    fog: number;
    fogDensity: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    rimColor: number;
    rimIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    exposure: number;
    envIntensity: number;
    emissiveMode: 'day' | 'golden' | 'dusk';
    pointLightScale: number;
  }
> = {
  day: {
    bg: 0xdce9f5,
    skyTop: 0x5c96d8,
    skyHorizon: 0xdfeaf5,
    skyBottom: 0xd2cabd,
    fog: 0xdfeaf5,
    fogDensity: 0.009,
    sunColor: 0xfff7e8,
    sunIntensity: 2.35,
    sunPos: [14, 21, 13],
    rimColor: 0xb8d7fa,
    rimIntensity: 0.62,
    hemiSky: 0xd8ecff,
    hemiGround: 0xbda98e,
    hemiIntensity: 0.92,
    exposure: 1.04,
    envIntensity: 0.78,
    emissiveMode: 'day',
    pointLightScale: 0,
  },
  golden: {
    bg: 0xf0dcc2,
    skyTop: 0x4c6e9c,
    skyHorizon: 0xf7c58b,
    skyBottom: 0xb89678,
    fog: 0xf3d4b0,
    fogDensity: 0.011,
    sunColor: 0xffac5e,
    sunIntensity: 2.65,
    sunPos: [18, 9.2, 12],
    rimColor: 0x8eb4e6,
    rimIntensity: 0.58,
    hemiSky: 0xffd7a8,
    hemiGround: 0x8c684f,
    hemiIntensity: 0.78,
    exposure: 1.08,
    envIntensity: 0.68,
    emissiveMode: 'golden',
    pointLightScale: 0.45,
  },
  dusk: {
    bg: 0x111a2e,
    skyTop: 0x0b1224,
    skyHorizon: 0x2c3556,
    skyBottom: 0x161924,
    fog: 0x1a223b,
    fogDensity: 0.013,
    sunColor: 0x8cb8ff,
    sunIntensity: 0.72,
    sunPos: [-12, 14, -10],
    rimColor: 0xffb36b,
    rimIntensity: 0.42,
    hemiSky: 0x3b4e7c,
    hemiGround: 0x291e18,
    hemiIntensity: 0.56,
    exposure: 1.18,
    envIntensity: 0.36,
    emissiveMode: 'dusk',
    pointLightScale: 1.15,
  },
};

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [10.8, 7.6, 13.4], target: [0, 1.8, -0.2] },
  map_iso: { pos: [14.2, 13.8, 14.2], target: [0, 1.0, 0] },
  street: { pos: [3.2, 2.35, 10.6], target: [0, 2.2, -0.8] },
  top: { pos: [0.01, 21.5, 5.2], target: [0, 0.5, 0] },
};

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  return 1 + c3 * Math.pow(clamped - 1, 3) + c1 * Math.pow(clamped - 1, 2);
}

function createSkyDome(): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
  const uniforms: Record<string, THREE.IUniform> = {
    uTopColor: { value: new THREE.Color(0x4c6e9c) },
    uHorizonColor: { value: new THREE.Color(0xf7c58b) },
    uBottomColor: { value: new THREE.Color(0xb89678) },
    uSunDir: { value: new THREE.Vector3(0.6, 0.35, 0.5).normalize() },
    uSunColor: { value: new THREE.Color(0xffd296) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.52))
          : mix(uHorizonColor, uBottomColor, pow(clamp(-h, 0.0, 1.0), 0.45));
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 16.0) * 0.28;
        col += uSunColor * pow(sunAmt, 128.0) * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(95, 28, 18), mat);
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

function resolveDefaultsFromTheme(theme: SceneSpec['style']['theme']): {
  interiorTheme: InteriorTheme;
  wallFinish: MaterialFinish;
} {
  switch (theme) {
    case 'heritage':
      return { interiorTheme: 'hotel', wallFinish: 'sandstone' };
    case 'warm_cafe':
      return { interiorTheme: 'cafe', wallFinish: 'brick' };
    case 'modern_clinic':
      return { interiorTheme: 'clinic', wallFinish: 'stucco' };
    default:
      return { interiorTheme: 'retail', wallFinish: 'stucco' };
  }
}

/**
 * Decoupled high-poly Three.js architectural diorama controller for MapSaarthi 3D Storefront Studio.
 * Handles WebGL2->WebGL1 init, LOW/MID/HIGH tier profiles, adaptive FPS stepping,
 * procedural PBR textures, atmospheric sky dome, warm interior/street point lights,
 * camera presets, placeholder silhouettes, SceneSpec building + JSON patching, and context-loss recovery.
 */
export class StorefrontScene {
  private container: HTMLElement;
  private capabilities: DeviceCapabilities;
  private callbacks: StorefrontSceneCallbacks;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envTexture: THREE.Texture | null = null;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private pbrLib: ProceduralPbrLibrary | null = null;
  private pbrLibTexSize = 0;

  private skyDome: { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> };
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private contactShadowTexture: THREE.Texture;

  private worldRoot = new THREE.Group();
  private dynamicLightsGroup = new THREE.Group();
  private placeholderGroup: THREE.Group | null = null;
  private mapPinHandle: {
    group: THREE.Group;
    pinBody: THREE.Group;
    pulseRing: THREE.Mesh;
  } | null = null;

  private currentSpec: SceneSpec | null = null;
  private lighting: LightingPreset = 'golden';
  private preference: GraphicsPreference = 'AUTO';
  private tierController: AdaptiveTierController;
  private emissiveMaterials: BuildContext['emissiveMaterials'] = [];
  private waterMeshes: THREE.Mesh[] = [];
  private warmLights: Array<{ light: THREE.PointLight; baseIntensity: number }> = [];
  private buildAnimations: BuildInAnim[] = [];

  private flyAround = false;
  private placeholderMode = false;
  private reducedMotion = false;
  private contextLost = false;
  private paused = false;
  private disposed = false;

  private rafId = 0;
  private lastRenderTimeMs = 0;
  private lastTelemetryEmitMs = 0;
  private clock = new THREE.Clock();

  private desiredCamPos: THREE.Vector3 | null = null;
  private desiredTarget: THREE.Vector3 | null = null;
  private defaultCamPos = new THREE.Vector3(...CAMERA_PRESETS.hero.pos);
  private defaultTarget = new THREE.Vector3(...CAMERA_PRESETS.hero.target);

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private lastTapTime = 0;
  private pointerDownPos = { x: 0, y: 0 };

  private resizeObserver: ResizeObserver | null = null;
  private unwatchBattery: (() => void) | null = null;

  constructor(
    container: HTMLElement,
    capabilities: DeviceCapabilities,
    initialPreference: GraphicsPreference,
    callbacks: StorefrontSceneCallbacks = {}
  ) {
    this.container = container;
    this.capabilities = capabilities;
    this.preference = initialPreference;
    this.callbacks = callbacks;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const startTier: DeviceTier =
      initialPreference === 'AUTO' ? capabilities.detectedTier : initialPreference;
    this.tierController = new AdaptiveTierController(
      startTier,
      capabilities.detectedTier,
      initialPreference !== 'AUTO'
    );

    this.scene = new THREE.Scene();
    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome.mesh);
    this.scene.add(this.worldRoot);
    this.scene.add(this.dynamicLightsGroup);

    const w = Math.max(container.clientWidth, 300);
    const h = Math.max(container.clientHeight, 260);
    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.15, 220);
    this.camera.position.copy(this.defaultCamPos);

    // 3-point outdoor studio lighting rig: warm key sun + cool atmospheric rim/fill + hemisphere bounce
    this.hemiLight = new THREE.HemisphereLight(0xffd7a8, 0x8c684f, 0.8);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffac5e, 2.5);
    this.sunLight.position.set(18, 10, 12);
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 56;
    this.sunLight.shadow.camera.left = -14;
    this.sunLight.shadow.camera.right = 14;
    this.sunLight.shadow.camera.top = 13;
    this.sunLight.shadow.camera.bottom = -13;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x8eb4e6, 0.58);
    this.rimLight.position.set(-14, 11, -13);
    this.scene.add(this.rimLight);

    this.contactShadowTexture = createContactShadowTexture();

    this.initRenderer();
  }

  private initRenderer(): void {
    if (this.capabilities.webglVersion === 0) {
      this.callbacks.onWebGLUnsupported?.();
      return;
    }

    const activeTier = this.tierController.getActiveTier();
    const profile = TIER_PROFILES[activeTier];

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: profile.enableAntialias && !this.capabilities.isSoftwareGl,
        alpha: false,
        powerPreference: activeTier === 'LOW' ? 'low-power' : 'high-performance',
        preserveDrawingBuffer: false,
      });
    } catch {
      this.callbacks.onWebGLUnsupported?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    this.container.innerHTML = '';
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;

    const controls = new OrbitControls(this.camera, renderer.domElement);
    controls.enableDamping = !this.capabilities.isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.2;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minPolarAngle = Math.PI * 0.08;
    controls.target.copy(this.defaultTarget);
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.65;
    this.controls = controls;

    this.ensurePbrLibrary(profile.canvasTextureSize);
    this.applyTierProfile(activeTier, false);
    this.applyLighting(this.lighting);

    renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.handleResize();

    watchBatteryStatus((isLow) => {
      this.tierController.setLowBattery(isLow);
      this.emitTelemetry();
    }).then((cleanup) => {
      if (this.disposed) cleanup();
      else this.unwatchBattery = cleanup;
    });

    if (typeof document !== 'undefined' && document.fonts?.ready && document.fonts.status !== 'loaded') {
      document.fonts.ready.then(() => {
        if (!this.disposed && this.currentSpec && !this.placeholderMode) {
          this.rebuildFromCurrentSpec(false);
        }
      });
    }

    this.startLoop();
  }

  private ensurePbrLibrary(texSize: number): ProceduralPbrLibrary {
    const targetSize = texSize >= 1024 ? 512 : 256;
    if (this.pbrLib && this.pbrLibTexSize === targetSize) {
      return this.pbrLib;
    }
    this.pbrLib?.dispose();
    const maxAniso = this.renderer ? this.renderer.capabilities.getMaxAnisotropy() : 4;
    this.pbrLib = new ProceduralPbrLibrary(maxAniso, targetSize);
    this.pbrLibTexSize = targetSize;
    return this.pbrLib;
  }

  private setupEnvironmentAndPostProcessing(tier: DeviceTier): void {
    if (!this.renderer) return;
    const profile = TIER_PROFILES[tier];

    // Always generate RoomEnvironment IBL unless Data Saver is explicitly on (ensures reflective glass & clearcoat cars look photorealistic)
    if (!this.capabilities.saveData) {
      if (!this.envTexture) {
        this.pmremGenerator?.dispose();
        this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        const roomEnv = new RoomEnvironment();
        this.envTexture = this.pmremGenerator.fromScene(roomEnv, 0.04).texture;
        roomEnv.dispose();
      }
      this.scene.environment = this.envTexture;
    } else {
      this.scene.environment = null;
    }

    // Gentle UnrealBloomPass strictly on HIGH tier & hardware GPU
    if (profile.enableBloom && !this.capabilities.isSoftwareGl) {
      const w = Math.max(this.container.clientWidth, 300);
      const h = Math.max(this.container.clientHeight, 260);
      if (!this.composer) {
        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.5, 0.9);
        this.composer.addPass(this.bloomPass);
      }
      this.composer.setSize(w, h);
    } else if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
    }
  }

  public applyTierProfile(tier: DeviceTier, rebuildScene = true): void {
    if (!this.renderer) return;
    const profile = TIER_PROFILES[tier];
    const dpr = Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio);
    this.renderer.setPixelRatio(this.capabilities.isSoftwareGl ? 1 : dpr);

    const allowShadows = profile.enableShadows && !this.capabilities.isSoftwareGl;
    this.renderer.shadowMap.enabled = allowShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.sunLight.castShadow = allowShadows;
    if (allowShadows) {
      this.sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }

    this.ensurePbrLibrary(profile.canvasTextureSize);
    this.setupEnvironmentAndPostProcessing(tier);

    if (rebuildScene && this.currentSpec && !this.placeholderMode) {
      this.rebuildFromCurrentSpec(false);
    }
    this.emitTelemetry();
  }

  public setGraphicsPreference(pref: GraphicsPreference): void {
    this.preference = pref;
    const nextTier = this.tierController.setManualPreference(pref, this.capabilities.detectedTier);
    this.applyTierProfile(nextTier, true);
  }

  public setLighting(preset: LightingPreset): void {
    this.lighting = preset;
    this.applyLighting(preset);
  }

  private applyLighting(preset: LightingPreset): void {
    const cfg = LIGHTING_CONFIGS[preset];
    this.scene.background = new THREE.Color(cfg.bg);
    this.scene.fog = new THREE.FogExp2(cfg.fog, cfg.fogDensity);
    this.scene.environmentIntensity = cfg.envIntensity;

    // Update sky dome gradient & sun glow direction
    (this.skyDome.uniforms.uTopColor.value as THREE.Color).setHex(cfg.skyTop);
    (this.skyDome.uniforms.uHorizonColor.value as THREE.Color).setHex(cfg.skyHorizon);
    (this.skyDome.uniforms.uBottomColor.value as THREE.Color).setHex(cfg.skyBottom);
    (this.skyDome.uniforms.uSunColor.value as THREE.Color).setHex(cfg.sunColor);
    (this.skyDome.uniforms.uSunDir.value as THREE.Vector3)
      .set(cfg.sunPos[0], cfg.sunPos[1], cfg.sunPos[2])
      .normalize();

    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.sunLight.position.set(cfg.sunPos[0], cfg.sunPos[1], cfg.sunPos[2]);

    this.rimLight.color.setHex(cfg.rimColor);
    this.rimLight.intensity = cfg.rimIntensity;

    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    if (this.renderer) {
      this.renderer.toneMappingExposure = cfg.exposure;
    }

    if (this.bloomPass) {
      this.bloomPass.strength = cfg.emissiveMode === 'dusk' ? 0.36 : 0.14;
    }

    // Update warm architectural point lights (porch / streetlamps)
    this.warmLights.forEach((wl) => {
      wl.light.intensity = wl.baseIntensity * cfg.pointLightScale;
    });

    // Activate warm emissive glow on interiors, signboards, diyas, headlamps, & streetlamps
    this.emissiveMaterials.forEach((item) => {
      if (cfg.emissiveMode === 'dusk') {
        item.material.emissive.setHex(item.duskEmissive);
        item.material.emissiveIntensity = item.duskIntensity;
      } else if (cfg.emissiveMode === 'golden' && (item.goldenIntensity ?? 0) > 0) {
        item.material.emissive.setHex(item.duskEmissive);
        item.material.emissiveIntensity = item.goldenIntensity ?? 0;
      } else {
        item.material.emissive.setHex(0x000000);
        item.material.emissiveIntensity = 0;
      }
      item.material.needsUpdate = true;
    });
  }

  public setFlyAround(enabled: boolean): void {
    this.flyAround = enabled;
    if (this.controls) {
      this.controls.autoRotate = enabled && !this.reducedMotion && !this.capabilities.isSoftwareGl;
    }
  }

  public setCameraPreset(preset: CameraPreset): void {
    const cfg = CAMERA_PRESETS[preset];
    this.desiredCamPos = new THREE.Vector3(...cfg.pos);
    this.desiredTarget = new THREE.Vector3(...cfg.target);
    if (this.reducedMotion) {
      this.camera.position.copy(this.desiredCamPos);
      this.controls?.target.copy(this.desiredTarget);
      this.desiredCamPos = null;
      this.desiredTarget = null;
    }
  }

  public resetCamera(): void {
    this.setCameraPreset('hero');
  }

  public showPlaceholderSilhouettes(enabled: boolean): void {
    this.placeholderMode = enabled;
    if (enabled) {
      this.clearWorld();
      const pw = this.currentSpec?.site.plotWidth ?? 16;
      const pd = this.currentSpec?.site.plotDepth ?? 14;
      this.placeholderGroup = buildPlaceholderDiorama(pw, pd);
      this.worldRoot.add(this.placeholderGroup);
      this.emitTelemetry();
    } else if (this.currentSpec) {
      this.rebuildFromCurrentSpec(true);
    }
  }

  public loadSceneSpec(spec: SceneSpec, animateBuildIn = true): void {
    this.currentSpec = spec;
    this.placeholderMode = false;
    this.rebuildFromCurrentSpec(animateBuildIn);
  }

  public applyScenePatch(patch: ScenePatch): SceneSpec | null {
    if (!this.currentSpec) return null;
    const removeSet = new Set(patch.remove ?? []);
    const updates = new Map((patch.update ?? []).map((u) => [u.id, u]));

    const nextObjects: SceneObjectSpec[] = this.currentSpec.objects
      .filter((obj) => !removeSet.has(obj.id))
      .map((obj) => {
        const upd = updates.get(obj.id);
        return upd ? { ...obj, ...upd } : obj;
      });

    for (const added of patch.add ?? []) {
      if (!nextObjects.some((o) => o.id === added.id)) {
        nextObjects.push(added);
      }
    }

    const updatedSpec: SceneSpec = {
      ...this.currentSpec,
      objects: nextObjects,
    };
    this.currentSpec = updatedSpec;
    this.rebuildFromCurrentSpec(true);
    return updatedSpec;
  }

  private rebuildFromCurrentSpec(animateBuildIn: boolean): void {
    if (!this.currentSpec) return;
    this.clearWorld();

    const activeTier = this.tierController.getActiveTier();
    const profile = TIER_PROFILES[activeTier];
    const allowShadows = profile.enableShadows && !this.capabilities.isSoftwareGl;
    const pbrLib = this.ensurePbrLibrary(profile.canvasTextureSize);
    const maxAniso = this.renderer ? this.renderer.capabilities.getMaxAnisotropy() : 4;
    const themeDefaults = resolveDefaultsFromTheme(this.currentSpec.style.theme);

    const warmLightRequests: BuildContext['warmPointLightPositions'] = [];

    const buildCtx: BuildContext = {
      tier: activeTier,
      isSoftwareGl: this.capabilities.isSoftwareGl,
      castShadow: allowShadows,
      receiveShadow: allowShadows,
      canvasTextureSize: profile.canvasTextureSize,
      maxAnisotropy: maxAniso,
      contactShadowTexture: this.contactShadowTexture,
      pbrLib,
      defaultInteriorTheme: themeDefaults.interiorTheme,
      defaultWallFinish: themeDefaults.wallFinish,
      emissiveMaterials: this.emissiveMaterials,
      warmPointLightPositions: warmLightRequests,
      waterMeshes: this.waterMeshes,
    };

    const siteBase = buildSiteBase(this.currentSpec, buildCtx);
    this.worldRoot.add(siteBase);

    this.currentSpec.objects.forEach((objSpec, index) => {
      const objGroup = buildSceneObject(objSpec, buildCtx);
      this.worldRoot.add(objGroup);

      if (animateBuildIn && !this.reducedMotion) {
        objGroup.scale.set(0.01, 0.01, 0.01);
        this.buildAnimations.push({
          object: objGroup,
          delay: index * 0.028,
          elapsed: 0,
          duration: 0.4,
        });
      }
    });

    // Spawn warm architectural porch & streetlamp point lights on MID/HIGH hardware GPUs (capped at 4 for crisp FPS)
    if (activeTier !== 'LOW' && !this.capabilities.isSoftwareGl) {
      warmLightRequests.slice(0, 4).forEach((req) => {
        const pl = new THREE.PointLight(req.color, 0, req.distance, 1.8);
        pl.position.set(req.pos[0], req.pos[1], req.pos[2]);
        this.dynamicLightsGroup.add(pl);
        this.warmLights.push({ light: pl, baseIntensity: req.intensity });
      });
    }

    this.mapPinHandle = buildMapPin(
      this.currentSpec.site.pinPosition,
      this.currentSpec.style.accentHex || '#E8792B'
    );
    this.worldRoot.add(this.mapPinHandle.group);

    this.applyLighting(this.lighting);
    this.emitTelemetry();
  }

  private clearWorld(): void {
    this.buildAnimations = [];
    this.emissiveMaterials = [];
    this.waterMeshes = [];
    this.warmLights = [];
    this.placeholderGroup = null;
    this.mapPinHandle = null;

    while (this.dynamicLightsGroup.children.length > 0) {
      this.dynamicLightsGroup.remove(this.dynamicLightsGroup.children[0]);
    }

    while (this.worldRoot.children.length > 0) {
      const child = this.worldRoot.children[0];
      this.worldRoot.remove(child);
      this.disposeObjectTree(child);
    }
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
      const mat = mesh.material;
      if (mat) {
        const mats = Array.isArray(mat) ? mat : [mat];
        mats.forEach((m) => {
          // Do not dispose shared cached textures owned by pbrLib or contactShadowTexture;
          // only dispose per-object textures (e.g. unique signboard canvas textures)
          const std = m as THREE.MeshStandardMaterial;
          if (std.map && std.map !== this.contactShadowTexture && !this.isCachedTexture(std.map)) {
            std.map.dispose();
          }
          m.dispose();
        });
      }
    });
  }

  private isCachedTexture(tex: THREE.Texture): boolean {
    return Boolean(this.pbrLib?.ownsTexture(tex));
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.desiredCamPos = null;
    this.desiredTarget = null;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.renderer) return;
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dist > 8) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.worldRoot.children, true);
    if (hits.length === 0) {
      this.callbacks.onObjectSelect?.(null);
      return;
    }

    const now = performance.now();
    const isDoubleTap = now - this.lastTapTime < 340;
    this.lastTapTime = now;

    const hitObj = hits[0].object;
    if (hitObj.userData?.isMapPin && this.currentSpec) {
      this.callbacks.onPinClick?.(this.currentSpec);
      return;
    }

    let cur: THREE.Object3D | null = hitObj;
    while (cur && !cur.userData?.objectSpec) {
      cur = cur.parent;
    }
    const spec = cur?.userData?.objectSpec as SceneObjectSpec | undefined;
    if (spec) {
      this.callbacks.onObjectSelect?.(spec);
      if (isDoubleTap && cur) {
        const box = new THREE.Box3().setFromObject(cur);
        const center = box.getCenter(new THREE.Vector3());
        this.desiredTarget = center;
        this.desiredCamPos = center.clone().add(new THREE.Vector3(4.8, 3.6, 5.8));
      }
    }
  };

  private handleResize(): void {
    if (!this.renderer || this.disposed) return;
    const w = Math.max(this.container.clientWidth, 280);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  }

  private handleVisibilityChange = (): void => {
    this.paused = document.hidden;
    if (!this.paused) {
      this.clock.getDelta();
    }
    this.emitTelemetry();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost?.(true);
    this.emitTelemetry();
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    // Release stale WebGL handles so textures, IBL, PBR library, and post-processing rebuild cleanly
    this.envTexture?.dispose();
    this.envTexture = null;
    this.pmremGenerator?.dispose();
    this.pmremGenerator = null;
    this.pbrLib?.dispose();
    this.pbrLib = null;
    this.pbrLibTexSize = 0;
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.contactShadowTexture.dispose();
    this.contactShadowTexture = createContactShadowTexture();
    this.callbacks.onContextLost?.(false);
    this.applyTierProfile(this.tierController.getActiveTier(), true);
  };

  private emitTelemetry(): void {
    const info = this.renderer?.info;
    this.callbacks.onTelemetry?.({
      activeTier: this.tierController.getActiveTier(),
      detectedTier: this.capabilities.detectedTier,
      preference: this.preference,
      fps: this.tierController.getCurrentFps(),
      triangles: info?.render.triangles ?? 0,
      drawCalls: info?.render.calls ?? 0,
      isSoftwareGl: this.capabilities.isSoftwareGl,
      saveData: this.capabilities.saveData,
      lowBattery: this.tierController.getLowBattery(),
      isPaused: this.paused,
      contextLost: this.contextLost,
      placeholderMode: this.placeholderMode,
    });
  }

  private startLoop(): void {
    const loop = (nowMs: number) => {
      if (this.disposed) return;
      this.rafId = window.requestAnimationFrame(loop);

      if (this.paused || this.contextLost || !this.renderer) return;

      const fpsCap = this.tierController.getEffectiveFpsCap();
      const minFrameMs = fpsCap < 55 ? 1000 / fpsCap : 0;
      if (minFrameMs > 0 && nowMs - this.lastRenderTimeMs < minFrameMs - 1) {
        return;
      }
      this.lastRenderTimeMs = nowMs;

      const delta = Math.min(this.clock.getDelta(), 0.08);
      const elapsed = this.clock.elapsedTime;

      // Eased camera preset / focus interpolation
      if (this.desiredCamPos && this.desiredTarget && this.controls) {
        const dampAlpha = 1 - Math.exp(-6.5 * delta);
        this.camera.position.lerp(this.desiredCamPos, dampAlpha);
        this.controls.target.lerp(this.desiredTarget, dampAlpha);
        if (
          this.camera.position.distanceTo(this.desiredCamPos) < 0.05 &&
          this.controls.target.distanceTo(this.desiredTarget) < 0.05
        ) {
          this.desiredCamPos = null;
          this.desiredTarget = null;
        }
      }

      // Build-in spring overshoot animation
      for (let i = this.buildAnimations.length - 1; i >= 0; i--) {
        const anim = this.buildAnimations[i];
        anim.elapsed += delta;
        const activeT = (anim.elapsed - anim.delay) / anim.duration;
        if (activeT <= 0) continue;
        if (activeT >= 1) {
          anim.object.scale.set(1, 1, 1);
          this.buildAnimations.splice(i, 1);
        } else {
          const s = Math.max(0.01, easeOutBack(activeT));
          anim.object.scale.set(s, s, s);
        }
      }

      // Subtle animated water shimmer on hotel courtyard pools
      if (this.waterMeshes.length > 0 && !this.reducedMotion) {
        for (const water of this.waterMeshes) {
          const posAttr = water.geometry.attributes.position;
          for (let i = 0; i < posAttr.count; i++) {
            const x = posAttr.getX(i);
            const y = posAttr.getY(i);
            posAttr.setZ(i, Math.sin(x * 3.1 + elapsed * 2.2) * 0.012 + Math.cos(y * 3.6 - elapsed * 1.9) * 0.01);
          }
          posAttr.needsUpdate = true;
        }
      }

      // Placeholder breathing pulse
      if (this.placeholderGroup && !this.reducedMotion) {
        const pulse = 1 + Math.sin(elapsed * 2.4) * 0.012;
        this.placeholderGroup.scale.set(1, pulse, 1);
      }

      // Gently bobbing branded 3D map pin & pulsing ground ring
      if (this.mapPinHandle && !this.reducedMotion) {
        this.mapPinHandle.pinBody.position.y = Math.sin(elapsed * 2.2) * 0.16;
        this.mapPinHandle.pinBody.rotation.y += delta * 0.65;
        const ringCycle = (elapsed * 0.65) % 1;
        const ringScale = 0.85 + ringCycle * 1.15;
        this.mapPinHandle.pulseRing.scale.set(ringScale, ringScale, 1);
        const ringMat = this.mapPinHandle.pulseRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = (1 - ringCycle) * 0.56;
      }

      this.controls?.update();

      if (this.composer && !this.capabilities.isSoftwareGl) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
        if (this.capabilities.isSoftwareGl) {
          this.renderer.getContext().finish();
        }
      }

      const step = this.tierController.recordFrame(nowMs);
      if (step.changed) {
        this.applyTierProfile(step.nextTier, true);
      } else if (nowMs - this.lastTelemetryEmitMs > 1000) {
        this.lastTelemetryEmitMs = nowMs;
        this.emitTelemetry();
      }
    };

    this.rafId = window.requestAnimationFrame(loop);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.unwatchBattery?.();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    if (this.renderer) {
      this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
      this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener(
        'webglcontextrestored',
        this.handleContextRestored
      );
    }

    this.clearWorld();
    this.skyDome.mesh.geometry.dispose();
    (this.skyDome.mesh.material as THREE.Material).dispose();
    this.pbrLib?.dispose();
    this.contactShadowTexture.dispose();
    this.envTexture?.dispose();
    this.pmremGenerator?.dispose();
    this.composer?.dispose();
    this.controls?.dispose();
    this.renderer?.dispose();
    if (this.renderer && this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    this.renderer = null;
  }
}
