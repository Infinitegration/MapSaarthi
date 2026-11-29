import type {
  DeviceCapabilities,
  DeviceTier,
  GraphicsPreference,
  TierProfile,
} from './types';

const PREF_STORAGE_KEY = 'mapsaarthi_3d_graphics_pref';
const DETECTED_STORAGE_KEY = 'mapsaarthi_3d_detected_tier';

export const TIER_PROFILES: Record<DeviceTier, TierProfile> = {
  LOW: {
    tier: 'LOW',
    label: 'Battery Saver (LOW)',
    labelHi: 'बैटरी सेवर (LOW)',
    maxPixelRatio: 1,
    enableShadows: false,
    shadowMapSize: 0,
    enableAntialias: false,
    enableBloom: false,
    enableEnvironmentIBL: false,
    canvasTextureSize: 512,
    targetFps: 30,
    maxTriangles: 40_000,
    maxTextureMemoryMb: 64,
  },
  MID: {
    tier: 'MID',
    label: 'Balanced (MID)',
    labelHi: 'संतुलित (MID)',
    maxPixelRatio: 1.5,
    enableShadows: true,
    shadowMapSize: 1024,
    enableAntialias: true,
    enableBloom: false,
    enableEnvironmentIBL: true,
    canvasTextureSize: 1024,
    targetFps: 60,
    maxTriangles: 120_000,
    maxTextureMemoryMb: 128,
  },
  HIGH: {
    tier: 'HIGH',
    label: 'High (HIGH)',
    labelHi: 'हाई क्वालिटी (HIGH)',
    maxPixelRatio: 2,
    enableShadows: true,
    shadowMapSize: 2048,
    enableAntialias: true,
    enableBloom: true,
    enableEnvironmentIBL: true,
    canvasTextureSize: 1024,
    targetFps: 60,
    maxTriangles: 300_000,
    maxTextureMemoryMb: 256,
  },
};

const TIER_ORDER: DeviceTier[] = ['LOW', 'MID', 'HIGH'];

export function stepDownTier(tier: DeviceTier): DeviceTier {
  const idx = TIER_ORDER.indexOf(tier);
  return idx > 0 ? TIER_ORDER[idx - 1] : 'LOW';
}

export function stepUpTier(tier: DeviceTier, ceiling: DeviceTier): DeviceTier {
  const idx = TIER_ORDER.indexOf(tier);
  const maxIdx = TIER_ORDER.indexOf(ceiling);
  return idx < maxIdx ? TIER_ORDER[idx + 1] : ceiling;
}

export function loadGraphicsPreference(): GraphicsPreference {
  try {
    const val = localStorage.getItem(PREF_STORAGE_KEY);
    if (val === 'LOW' || val === 'MID' || val === 'HIGH' || val === 'AUTO') {
      return val;
    }
  } catch {
    // Ignore storage restriction
  }
  return 'AUTO';
}

export function saveGraphicsPreference(pref: GraphicsPreference): void {
  try {
    localStorage.setItem(PREF_STORAGE_KEY, pref);
  } catch {
    // Ignore storage restriction
  }
}

function getNetworkSaveData(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  return Boolean(nav.connection?.saveData);
}

function getDeviceMemoryGb(): number | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return typeof nav.deviceMemory === 'number' && Number.isFinite(nav.deviceMemory)
    ? nav.deviceMemory
    : null;
}

export function isSoftwareRendererString(rendererString: string): boolean {
  return /swiftshader|llvmpipe|software|mesa offscreen|angle.*swiftshader|microsoft basic render/i.test(
    rendererString
  );
}

export function isLowEndMobileGpu(rendererString: string): boolean {
  return /mali-t|mali-4|mali-g31|mali-g52|powervr|adreno\s*\(tm\)\s*[2345]\d\d|adreno\s*\(tm\)\s*610/i.test(
    rendererString
  );
}

/**
 * Probes WebGL2 -> WebGL1 capabilities, hardwareConcurrency, deviceMemory,
 * MAX_TEXTURE_SIZE, saveData, and GPU renderer string to classify device into LOW / MID / HIGH.
 */
export function detectDeviceCapabilities(): DeviceCapabilities {
  const saveData = getNetworkSaveData();
  const deviceMemoryGb = getDeviceMemoryGb();
  const hardwareConcurrency =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 4;

  let webglVersion: 0 | 1 | 2 = 0;
  let maxTextureSize = 2048;
  let rendererString = 'Unknown WebGL Renderer';
  let isSoftwareGl = false;

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;

    try {
      gl = canvas.getContext('webgl2', { powerPreference: 'high-performance' });
      if (gl) {
        webglVersion = 2;
      } else {
        gl =
          (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
          (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
        if (gl) webglVersion = 1;
      }

      if (gl) {
        const texParam = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        if (typeof texParam === 'number' && texParam > 0) {
          maxTextureSize = texParam;
        }
        const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugExt) {
          const rawRenderer = gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL);
          if (typeof rawRenderer === 'string' && rawRenderer.trim()) {
            rendererString = rawRenderer.trim();
          }
        } else {
          const fallbackRenderer = gl.getParameter(gl.RENDERER);
          if (typeof fallbackRenderer === 'string' && fallbackRenderer.trim()) {
            rendererString = fallbackRenderer.trim();
          }
        }
        isSoftwareGl = isSoftwareRendererString(rendererString);

        // Explicitly release temporary probe context
        const loseExt = gl.getExtension('WEBGL_lose_context');
        loseExt?.loseContext();
      }
    } catch {
      webglVersion = 0;
    }
  }

  let detectedTier: DeviceTier = 'MID';
  let reason = 'Balanced 4–6 GB / mid-tier GPU profile';

  if (webglVersion === 0) {
    detectedTier = 'LOW';
    reason = 'WebGL unavailable — fallback mode';
  } else if (saveData) {
    detectedTier = 'LOW';
    reason = 'Data Saver enabled (navigator.connection.saveData)';
  } else if (isSoftwareGl) {
    detectedTier = 'LOW';
    reason = `Software WebGL renderer detected (${rendererString})`;
  } else if (
    (deviceMemoryGb !== null && deviceMemoryGb <= 3) ||
    hardwareConcurrency <= 2 ||
    maxTextureSize <= 2048 ||
    webglVersion === 1 ||
    isLowEndMobileGpu(rendererString)
  ) {
    detectedTier = 'LOW';
    reason = 'Entry-level / Android Go hardware profile (<= 3 GB RAM or constrained GPU)';
  } else if (
    (deviceMemoryGb === null || deviceMemoryGb >= 8) &&
    hardwareConcurrency >= 6 &&
    maxTextureSize >= 8192 &&
    webglVersion === 2
  ) {
    detectedTier = 'HIGH';
    reason = 'Flagship / desktop GPU profile (8+ GB RAM, WebGL2, 8K+ textures)';
  } else {
    detectedTier = 'MID';
    reason = 'Balanced mainstream Android / laptop profile';
  }

  try {
    localStorage.setItem(DETECTED_STORAGE_KEY, detectedTier);
  } catch {
    // Ignore storage failures
  }

  return {
    detectedTier,
    deviceMemoryGb,
    hardwareConcurrency,
    maxTextureSize,
    rendererString,
    isSoftwareGl,
    saveData,
    webglVersion,
    reason,
  };
}

/**
 * Monitors rolling FPS and runs an initial 2-second startup probe.
 * - Steps down 1 tier smoothly if FPS stays below target floor for 3 seconds.
 * - Steps back up only after 10 seconds of stable headroom (never exceeding ceiling).
 */
export class AdaptiveTierController {
  private activeTier: DeviceTier;
  private ceilingTier: DeviceTier;
  private lockedByManual: boolean;
  private lowBattery = false;

  private sampleStartMs = 0;
  private frameCount = 0;
  private currentFps = 60;
  private lowFpsSeconds = 0;
  private highFpsSeconds = 0;
  private startupProbeDone = false;
  private mountTimeMs = 0;

  constructor(initialTier: DeviceTier, ceilingTier: DeviceTier, lockedByManual: boolean) {
    this.activeTier = initialTier;
    this.ceilingTier = ceilingTier;
    this.lockedByManual = lockedByManual;
    this.mountTimeMs = performance.now();
    this.sampleStartMs = this.mountTimeMs;
  }

  public setManualPreference(pref: GraphicsPreference, detectedTier: DeviceTier): DeviceTier {
    if (pref === 'AUTO') {
      this.lockedByManual = false;
      this.ceilingTier = detectedTier;
      this.activeTier = detectedTier;
    } else {
      this.lockedByManual = true;
      this.ceilingTier = pref;
      this.activeTier = pref;
    }
    this.lowFpsSeconds = 0;
    this.highFpsSeconds = 0;
    return this.activeTier;
  }

  public setLowBattery(low: boolean): void {
    this.lowBattery = low;
  }

  public getLowBattery(): boolean {
    return this.lowBattery;
  }

  public getEffectiveFpsCap(): number {
    const base = TIER_PROFILES[this.activeTier].targetFps;
    return this.lowBattery ? Math.min(base, 30) : base;
  }

  public getActiveTier(): DeviceTier {
    return this.activeTier;
  }

  public getCurrentFps(): number {
    return this.currentFps;
  }

  /**
   * Call once per rendered frame. Returns `{ changed: true, nextTier }` if adaptive
   * tier switching recommends changing quality level without reload.
   */
  public recordFrame(nowMs: number): { changed: boolean; nextTier: DeviceTier; fps: number } {
    this.frameCount += 1;
    const elapsed = nowMs - this.sampleStartMs;

    if (elapsed < 1000) {
      return { changed: false, nextTier: this.activeTier, fps: this.currentFps };
    }

    const measuredFps = Math.round((this.frameCount * 1000) / elapsed);
    this.currentFps = measuredFps;
    this.frameCount = 0;
    this.sampleStartMs = nowMs;

    if (this.lockedByManual) {
      return { changed: false, nextTier: this.activeTier, fps: measuredFps };
    }

    const target = this.getEffectiveFpsCap();
    const downThreshold = target <= 30 ? 20 : 38;
    const upThreshold = target <= 30 ? 29 : 54;

    // 2-second startup probe: quickly step down if device struggles right after mount
    if (!this.startupProbeDone && nowMs - this.mountTimeMs >= 2000) {
      this.startupProbeDone = true;
      if (measuredFps < downThreshold && this.activeTier !== 'LOW') {
        this.activeTier = stepDownTier(this.activeTier);
        this.lowFpsSeconds = 0;
        this.highFpsSeconds = 0;
        return { changed: true, nextTier: this.activeTier, fps: measuredFps };
      }
    }

    if (measuredFps < downThreshold) {
      this.lowFpsSeconds += 1;
      this.highFpsSeconds = 0;
      if (this.lowFpsSeconds >= 3 && this.activeTier !== 'LOW') {
        this.activeTier = stepDownTier(this.activeTier);
        this.lowFpsSeconds = 0;
        return { changed: true, nextTier: this.activeTier, fps: measuredFps };
      }
    } else if (measuredFps >= upThreshold && !this.lowBattery) {
      this.highFpsSeconds += 1;
      this.lowFpsSeconds = 0;
      if (this.highFpsSeconds >= 10 && this.activeTier !== this.ceilingTier) {
        this.activeTier = stepUpTier(this.activeTier, this.ceilingTier);
        this.highFpsSeconds = 0;
        return { changed: true, nextTier: this.activeTier, fps: measuredFps };
      }
    } else {
      this.lowFpsSeconds = 0;
      this.highFpsSeconds = 0;
    }

    return { changed: false, nextTier: this.activeTier, fps: measuredFps };
  }
}

/**
 * Checks Battery Status API (where supported on Android Chrome) to detect low battery (<20%).
 */
export async function watchBatteryStatus(
  onLowBatteryChange: (isLow: boolean) => void
): Promise<() => void> {
  if (typeof navigator === 'undefined') return () => {};
  const nav = navigator as Navigator & {
    getBattery?: () => Promise<{
      level: number;
      charging: boolean;
      addEventListener?: (type: string, listener: () => void) => void;
      removeEventListener?: (type: string, listener: () => void) => void;
    }>;
  };
  if (!nav.getBattery) return () => {};

  try {
    const battery = await nav.getBattery();
    const evaluate = () => {
      onLowBatteryChange(!battery.charging && battery.level < 0.2);
    };
    evaluate();
    battery.addEventListener?.('levelchange', evaluate);
    battery.addEventListener?.('chargingchange', evaluate);
    return () => {
      battery.removeEventListener?.('levelchange', evaluate);
      battery.removeEventListener?.('chargingchange', evaluate);
    };
  } catch {
    return () => {};
  }
}
