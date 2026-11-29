import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  Coffee,
  ExternalLink,
  Hotel,
  Layers,
  MapPin,
  MessageCircle,
  Moon,
  Orbit,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import type { Language } from '../../types/ratha';
import {
  TIER_PROFILES,
  detectDeviceCapabilities,
  loadGraphicsPreference,
  saveGraphicsPreference,
} from './deviceTier';
import { SAMPLE_SCENES, SampleSceneKey } from './sampleScenes';
import { StorefrontScene } from './StorefrontScene';
import type {
  CameraPreset,
  DeviceCapabilities,
  GraphicsPreference,
  LightingPreset,
  RuntimeTelemetry,
  SceneObjectSpec,
  SceneSpec,
} from './types';

export interface ThreeStorefrontProps {
  language: Language;
  /** Optional external SceneSpec; when omitted, lets user explore the 3 sample Indian storefronts. */
  sceneSpec?: SceneSpec;
  /** Default sample preset when sceneSpec is not supplied. */
  initialPreset?: SampleSceneKey;
  /** Shows animated low-poly architectural placeholder silhouettes while true. */
  isLoading?: boolean;
  /** Optional fallback image URL if WebGL is unavailable on the user's device. */
  fallbackImageUrl?: string;
  /** Optional callback when graphics tier changes or telemetry updates. */
  onTelemetryChange?: (telemetry: RuntimeTelemetry) => void;
}

export function ThreeStorefront({
  language,
  sceneSpec,
  initialPreset = 'dental',
  isLoading = false,
  fallbackImageUrl,
  onTelemetryChange,
}: ThreeStorefrontProps) {
  const isHi = language === 'hi';
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StorefrontScene | null>(null);

  const capabilities: DeviceCapabilities = useMemo(() => detectDeviceCapabilities(), []);
  const [presetKey, setPresetKey] = useState<SampleSceneKey>(initialPreset);
  const activeSpec: SceneSpec = sceneSpec ?? SAMPLE_SCENES[presetKey];

  const [lighting, setLighting] = useState<LightingPreset>(activeSpec.style.defaultLighting);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [graphicsPref, setGraphicsPref] = useState<GraphicsPreference>(() =>
    loadGraphicsPreference()
  );
  const [flyAround, setFlyAround] = useState(false);
  const [previewPlaceholder, setPreviewPlaceholder] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [placeCardOpen, setPlaceCardOpen] = useState(false);
  const [selectedObject, setSelectedObject] = useState<SceneObjectSpec | null>(null);
  const [webglUnsupported, setWebglUnsupported] = useState(capabilities.webglVersion === 0);
  const [contextLost, setContextLost] = useState(false);

  const [telemetry, setTelemetry] = useState<RuntimeTelemetry>({
    activeTier: graphicsPref === 'AUTO' ? capabilities.detectedTier : graphicsPref,
    detectedTier: capabilities.detectedTier,
    preference: graphicsPref,
    fps: TIER_PROFILES[capabilities.detectedTier].targetFps,
    triangles: 0,
    drawCalls: 0,
    isSoftwareGl: capabilities.isSoftwareGl,
    saveData: capabilities.saveData,
    lowBattery: false,
    isPaused: false,
    contextLost: false,
    placeholderMode: isLoading,
  });

  // Sync presetKey if initialPreset prop changes
  useEffect(() => {
    setPresetKey(initialPreset);
  }, [initialPreset]);

  const lastLoadedSpecRef = useRef<SceneSpec | null>(null);
  const lastPlaceholderRef = useRef<boolean | null>(null);

  // Initialize StorefrontScene once on mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container || capabilities.webglVersion === 0) return;

    const engine = new StorefrontScene(container, capabilities, graphicsPref, {
      onTelemetry: (next) => {
        setTelemetry(next);
        onTelemetryChange?.(next);
      },
      onPinClick: () => {
        setPlaceCardOpen(true);
      },
      onObjectSelect: (obj) => {
        setSelectedObject(obj);
      },
      onContextLost: (lost) => {
        setContextLost(lost);
      },
      onWebGLUnsupported: () => {
        setWebglUnsupported(true);
      },
    });

    engineRef.current = engine;
    const initialPlaceholder = isLoading || previewPlaceholder;
    lastPlaceholderRef.current = initialPlaceholder;
    if (initialPlaceholder) {
      lastLoadedSpecRef.current = null;
      engine.showPlaceholderSilhouettes(true);
    } else {
      lastLoadedSpecRef.current = activeSpec;
      engine.loadSceneSpec(activeSpec, true);
      engine.setLighting(activeSpec.style.defaultLighting);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
      lastLoadedSpecRef.current = null;
      lastPlaceholderRef.current = null;
    };
    // Intentionally initialize WebGL renderer once; scene/tier/lighting updates flow via imperative API
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconcile SceneSpec and placeholder mode cleanly without double/triple rebuilds
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const wantPlaceholder = isLoading || previewPlaceholder;
    const specChanged = lastLoadedSpecRef.current !== activeSpec;
    const placeholderChanged = lastPlaceholderRef.current !== wantPlaceholder;

    if (wantPlaceholder) {
      if (placeholderChanged) {
        lastPlaceholderRef.current = true;
        engine.showPlaceholderSilhouettes(true);
      }
      return;
    }

    if (specChanged || placeholderChanged) {
      if (specChanged) {
        setSelectedObject(null);
        setPlaceCardOpen(false);
        setLighting(activeSpec.style.defaultLighting);
      }
      lastPlaceholderRef.current = false;
      lastLoadedSpecRef.current = activeSpec;
      engine.loadSceneSpec(activeSpec, true);
      engine.setLighting(activeSpec.style.defaultLighting);
    }
  }, [activeSpec, isLoading, previewPlaceholder]);

  // Sync lighting preset
  useEffect(() => {
    engineRef.current?.setLighting(lighting);
  }, [lighting]);

  // Sync fly-around orbit
  useEffect(() => {
    engineRef.current?.setFlyAround(flyAround);
  }, [flyAround]);

  function handleGraphicsPreferenceChange(nextPref: GraphicsPreference) {
    setGraphicsPref(nextPref);
    saveGraphicsPreference(nextPref);
    engineRef.current?.setGraphicsPreference(nextPref);
  }

  function handleCameraPresetChange(preset: CameraPreset) {
    setCameraPreset(preset);
    setFlyAround(false);
    engineRef.current?.setCameraPreset(preset);
  }

  const businessTitle =
    isHi && activeSpec.business.nameHi ? activeSpec.business.nameHi : activeSpec.business.name;
  const activeProfile = TIER_PROFILES[telemetry.activeTier];
  const showingPlaceholder = isLoading || previewPlaceholder;

  return (
    <div className="space-y-3">
      {/* Sample Scene Switcher (shown when component manages its own presets) */}
      {!sceneSpec && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label={isHi ? '3D सैंपल दुकान चुनें' : 'Select sample 3D storefront'}
            className="inline-flex flex-wrap rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] p-1 gap-1"
          >
            {[
              {
                key: 'dental' as const,
                icon: Building2,
                label: isHi ? 'मुस्कान डेंटल क्लिनिक' : 'Dental Clinic',
              },
              {
                key: 'cafe' as const,
                icon: Coffee,
                label: isHi ? 'चाय बागान कैफ़े' : 'Lucknow Café',
              },
              {
                key: 'hotel' as const,
                icon: Hotel,
                label: isHi ? 'काशी हेरिटेज होटल' : 'Varanasi Hotel',
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = presetKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setPreviewPlaceholder(false);
                    setPresetKey(item.key);
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#1B1F2A] text-[#FCF9F4]'
                      : 'text-[#384466] hover:text-[#1B1F2A]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#46506B]">
            <span className="font-semibold text-[#1B1F2A]">{activeProfile.tier}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{telemetry.fps} FPS</span>
            {telemetry.lowBattery && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#7A2E10] font-semibold">30fps Saver</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Main WebGL Viewport Frame (Zero backdrop-filter over WebGL canvas) */}
      <div className="relative rounded-2xl overflow-hidden border border-[#E4DAC9] bg-[#E9DFCE]">
        {webglUnsupported ? (
          <div className="w-full h-[380px] sm:h-[460px] flex flex-col items-center justify-center p-6 text-center bg-[#F6F1E7] space-y-3">
            {fallbackImageUrl ? (
              <img
                src={fallbackImageUrl}
                alt={businessTitle}
                className="w-full h-full object-cover rounded-xl"
              />
            ) : (
              <>
                <Building2 className="w-10 h-10 text-[#E8792B]" aria-hidden="true" />
                <p className="font-display text-lg font-semibold text-[#1B1F2A]">
                  {isHi
                    ? 'इस डिवाइस पर WebGL 3D उपलब्ध नहीं है'
                    : 'WebGL 3D is unavailable on this browser'}
                </p>
                <p className="text-xs text-[#46506B] max-w-sm">
                  {isHi
                    ? 'आप ऊपर दिए गए “AI 3D मैप टाइल” मोड में अपनी दुकान का 3D दृश्य देख सकते हैं।'
                    : 'Switch to the AI 3D Map Tile view to inspect a pre-rendered storefront preview.'}
                </p>
              </>
            )}
          </div>
        ) : (
          <div
            ref={mountRef}
            className="w-full h-[400px] sm:h-[480px] lg:h-[520px] cursor-grab active:cursor-grabbing select-none"
            role="application"
            aria-label={
              isHi
                ? `${businessTitle} का इंटरैक्टिव 3D स्टोरफ्रंट स्टूडियो`
                : `Interactive 3D Storefront Studio for ${businessTitle}`
            }
          />
        )}

        {/* Top-Left Compact Business Title Strip (solid opaque surface, zero backdrop-filter) */}
        <div className="absolute top-3 left-3 max-w-[72%] bg-[#FCF9F4]/95 border border-[#E4DAC9] rounded-xl px-3 py-2 shadow-sm pointer-events-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaceCardOpen((prev) => !prev)}
              className="text-left min-w-0 cursor-pointer"
              aria-label={isHi ? 'स्थान कार्ड खोलें' : 'Open Place Card'}
            >
              <p className="text-xs sm:text-sm font-semibold text-[#1B1F2A] truncate">
                {businessTitle}
              </p>
              <p className="text-[11px] text-[#46506B] truncate">
                {activeSpec.business.category} · {activeSpec.business.city}
              </p>
            </button>
          </div>
        </div>

        {/* Top-Right Quick Place Card & Graphics Tier Toggle */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setPlaceCardOpen((prev) => !prev)}
            aria-pressed={placeCardOpen}
            aria-label={isHi ? 'दुकान कार्ड दिखाएँ' : 'Toggle Place Card'}
            className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer ${
              placeCardOpen
                ? 'bg-[#E8792B] text-white border-[#E8792B]'
                : 'bg-[#FCF9F4]/95 text-[#1B1F2A] border-[#E4DAC9] hover:bg-[#EFE8DA]'
            }`}
          >
            <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{isHi ? 'स्थान' : 'Place Card'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-expanded={settingsOpen}
            aria-label={isHi ? 'ग्राफ़िक्स सेटिंग्स' : 'Graphics tier settings'}
            className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer ${
              settingsOpen
                ? 'bg-[#1B1F2A] text-[#FCF9F4] border-[#1B1F2A]'
                : 'bg-[#FCF9F4]/95 text-[#1B1F2A] border-[#E4DAC9] hover:bg-[#EFE8DA]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{telemetry.activeTier}</span>
          </button>
        </div>

        {/* Selected 3D Object Hint Chip (compact bottom-left above dock) */}
        {selectedObject && !showingPlaceholder && (
          <div className="absolute bottom-16 left-3 max-w-xs bg-[#1B1F2A]/95 text-[#FCF9F4] rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2.5 pointer-events-auto">
            <div className="min-w-0">
              <p className="font-semibold truncate">
                {selectedObject.label || selectedObject.type.replace(/_/g, ' ')}
              </p>
              <p className="text-[11px] text-[#CBD5E1] truncate">
                {isHi
                  ? 'फ़ोकस करने के लिए डबल-टैप करें'
                  : 'Double-tap object to focus camera'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedObject(null)}
              aria-label="Close object selection"
              className="p-1 rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Placeholder Silhouette Mode Notice */}
        {showingPlaceholder && (
          <div
            role="status"
            aria-live="polite"
            className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-[#1B1F2A]/95 text-[#FCF9F4] rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap"
          >
            {isHi
              ? 'आर्किटेक्चरल सिल्हूट प्रीव्यू · 3D सीन तैयार हो रहा है'
              : 'Placeholder silhouettes active · Preparing 3D diorama'}
          </div>
        )}

        {/* WebGL Context Lost Recovery Banner */}
        {contextLost && (
          <div
            role="alert"
            className="absolute inset-0 bg-[#1B1F2A]/90 flex flex-col items-center justify-center p-6 text-center text-[#FCF9F4] space-y-2"
          >
            <p className="text-sm font-semibold">
              {isHi
                ? 'GPU संदर्भ अस्थायी रूप से रुक गया — सीन पुनर्निर्मित हो रहा है...'
                : 'WebGL context paused — rebuilding 3D scene from Scene Spec...'}
            </p>
          </div>
        )}

        {/* Graphics Settings Popover (Auto / LOW / MID / HIGH + Hardware Diagnostics) */}
        {settingsOpen && (
          <div className="absolute top-15 right-3 w-72 max-w-[calc(100%-1.5rem)] bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-4 shadow-lg space-y-3 z-20 pointer-events-auto">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#1B1F2A]">
                {isHi ? 'ग्राफ़िक्स और डिवाइस टियर' : 'Graphics & Device Tier'}
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close graphics settings"
                className="p-1 rounded-lg text-[#46506B] hover:bg-[#EFE8DA] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'AUTO', label: isHi ? 'ऑटो (Auto)' : 'Auto' },
                  { id: 'LOW', label: isHi ? 'बैटरी सेवर' : 'Battery (LOW)' },
                  { id: 'MID', label: isHi ? 'संतुलित' : 'Balanced (MID)' },
                  { id: 'HIGH', label: isHi ? 'हाई (HIGH)' : 'High (HIGH)' },
                ] as const
              ).map((opt) => {
                const active = graphicsPref === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleGraphicsPreferenceChange(opt.id)}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#E8792B] text-white border-[#E8792B]'
                        : 'bg-[#F6F1E7] text-[#1B1F2A] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <dl className="pt-2 border-t border-[#EFE8DA] space-y-1 text-[11px] text-[#46506B]">
              <div className="flex justify-between gap-2">
                <dt>Detected / Active</dt>
                <dd className="font-mono font-semibold text-[#1B1F2A]">
                  {telemetry.detectedTier} → {telemetry.activeTier}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>FPS / Triangles</dt>
                <dd className="font-mono tabular-nums text-[#1B1F2A]">
                  {telemetry.fps} fps · {telemetry.triangles.toLocaleString()} tris
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Device RAM / Cores</dt>
                <dd className="font-mono tabular-nums text-[#1B1F2A]">
                  {capabilities.deviceMemoryGb ?? 'n/a'} GB · {capabilities.hardwareConcurrency}c
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Max Tex / WebGL</dt>
                <dd className="font-mono tabular-nums text-[#1B1F2A]">
                  {capabilities.maxTextureSize}px · GL{capabilities.webglVersion}
                </dd>
              </div>
              <p className="pt-1 text-[10px] text-[#5E6882] leading-snug">
                {capabilities.reason}
              </p>
            </dl>
          </div>
        )}

        {/* Place Card Drawer (triggered by tapping the 3D Map Pin or Place Card button) */}
        {placeCardOpen && (
          <div className="absolute top-15 left-3 w-76 max-w-[calc(100%-1.5rem)] bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-4 shadow-lg space-y-3 z-20 pointer-events-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-[#E8792B]">
                  {activeSpec.business.category}
                </p>
                <h3 className="font-display text-base font-semibold text-[#1B1F2A]">
                  {businessTitle}
                </h3>
                <p className="text-xs text-[#46506B] mt-0.5">{activeSpec.business.address}</p>
              </div>
              <button
                type="button"
                onClick={() => setPlaceCardOpen(false)}
                aria-label="Close place card"
                className="p-1 rounded-lg text-[#46506B] hover:bg-[#EFE8DA] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <ul className="space-y-1 text-xs text-[#384466] list-disc pl-4">
              {activeSpec.business.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>

            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  activeSpec.business.mapsQuery ||
                    `${activeSpec.business.name} ${activeSpec.business.address}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] flex-1 px-3 py-2 rounded-xl bg-[#1B1F2A] text-[#FCF9F4] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#111520]"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isHi ? 'दिशा-निर्देश' : 'Directions'}</span>
              </a>
              {activeSpec.business.whatsappNumber && (
                <a
                  href={`https://wa.me/${activeSpec.business.whatsappNumber}?text=${encodeURIComponent(
                    `Namaste ${activeSpec.business.name}!`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] flex-1 px-3 py-2 rounded-xl bg-[#0D665F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#094D47]"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* Collapsible Bottom Control Dock (solid surface, zero backdrop-filter over WebGL) */}
        <div className="bg-[#FCF9F4] border-t border-[#E4DAC9] px-3 py-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Day / Golden Hour / Dusk Lighting Switcher */}
            <div
              role="group"
              aria-label={isHi ? 'रोशनी का समय' : 'Lighting preset'}
              className="inline-flex rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] p-0.5"
            >
              {(
                [
                  { id: 'day', icon: Sun, label: isHi ? 'दिन' : 'Day' },
                  { id: 'golden', icon: Sunset, label: isHi ? 'गोल्डन' : 'Golden' },
                  { id: 'dusk', icon: Moon, label: isHi ? 'संध्या' : 'Dusk' },
                ] as const
              ).map((mode) => {
                const Icon = mode.icon;
                const active = lighting === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLighting(mode.id)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#E8792B] text-white'
                        : 'text-[#384466] hover:text-[#1B1F2A]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Fly-Around, Reset & Expand Dock Toggle */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={flyAround}
                onClick={() => setFlyAround((prev) => !prev)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  flyAround
                    ? 'bg-[#1B1F2A] text-[#FCF9F4] border-[#1B1F2A]'
                    : 'bg-[#F6F1E7] text-[#1B1F2A] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                }`}
              >
                <Orbit className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isHi ? 'घूमें' : 'Fly-around'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCameraPresetChange('hero')}
                aria-label={isHi ? 'कैमरा रीसेट करें' : 'Reset 3D camera'}
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-[#1B1F2A] hover:bg-[#EFE8DA] inline-flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-expanded={dockExpanded}
                onClick={() => setDockExpanded((prev) => !prev)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1B1F2A] hover:bg-[#EFE8DA] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>{isHi ? 'कैमरा और विकल्प' : 'Views & Tools'}</span>
                {dockExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Quick Camera View Strip: Hero 3/4 · 3D Map Isometric · Street View · Top-Down */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#EFE8DA]">
            <div
              role="group"
              aria-label={isHi ? 'कैमरा कोण चुनें' : 'Select camera angle'}
              className="inline-flex flex-wrap items-center gap-1"
            >
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#46506B] mr-1">
                <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isHi ? 'कोण:' : 'Angle:'}</span>
              </span>
              {(
                [
                  { id: 'hero', label: isHi ? 'मुख्य 3/4' : 'Hero 3/4' },
                  { id: 'map_iso', label: isHi ? '3D मैप व्यू' : '3D Map View' },
                  { id: 'street', label: isHi ? 'स्ट्रीट लेवल' : 'Street Level' },
                  { id: 'top', label: isHi ? 'ऊपर से मैप' : 'Top Map' },
                ] as const
              ).map((cam) => {
                const active = cameraPreset === cam.id;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleCameraPresetChange(cam.id)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1B1F2A] text-[#FCF9F4]'
                        : 'bg-[#F6F1E7] text-[#384466] border border-[#E4DAC9] hover:text-[#1B1F2A]'
                    }`}
                  >
                    {cam.label}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] text-[#46506B] font-mono tabular-nums">
              {telemetry.triangles.toLocaleString()} tris
            </span>
          </div>

          {/* Collapsible Extra Studio Controls */}
          {dockExpanded && (
            <div className="pt-2 border-t border-[#EFE8DA] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={previewPlaceholder}
                  onClick={() => setPreviewPlaceholder((prev) => !prev)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    previewPlaceholder
                      ? 'bg-[#7A2E10] text-white border-[#7A2E10]'
                      : 'bg-[#F6F1E7] text-[#1B1F2A] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {previewPlaceholder
                      ? isHi
                        ? 'पूरा 3D मॉडल दिखाएँ'
                        : 'Show Full Diorama'
                      : isHi
                        ? 'प्लेसहोल्डर सिल्हूट देखें'
                        : 'Preview Placeholder Silhouettes'}
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-[#46506B]">
                {isHi
                  ? '1 उंगली से घुमाएँ · 2 उंगलियों से ज़ूम · ऑब्जेक्ट पर डबल-टैप फ़ोकस'
                  : '1-finger orbit · 2-finger pinch/pan · Double-tap object to focus'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mandatory Disclaimer Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#46506B]">
        <p className="font-medium">
          {isHi
            ? 'शैलीबद्ध 3D कॉन्सेप्ट — वास्तविक वास्तुकला नहीं। (Stylised concept — not the actual architecture.)'
            : 'Stylised concept — not the actual architecture.'}
        </p>
        <p className="font-mono tabular-nums">
          {activeSpec.objects.length} 3D objects · {activeProfile.label}
        </p>
      </div>
    </div>
  );
}
