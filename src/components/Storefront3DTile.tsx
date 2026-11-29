import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Coffee,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  MessageCircle,
  Moon,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Building3DJobSnapshot,
  BusinessProfile,
  DetectedBuildingStyle,
  Language,
  PlaceStorefrontMatch,
  PlaceStorefrontPhoto,
  SpokeKey,
  SpokesMap,
  StorefrontHotspot,
  StorefrontLighting,
  StorefrontTileResult,
  WHEEL_COLORS,
} from '../types/ratha';
import {
  DemoStorefrontPresetId,
  STOREFRONT_HOTSPOTS,
  getDemoStorefrontPresets,
} from '../data/demoData';
import { tCopy } from '../data/i18n';
import { AiErrorBanner } from './AiErrorBanner';
import type { CreatedAgentDraftPayload } from './AgentTeamPanel';
import { ThreeStorefront, buildSceneSpecForBusiness } from './ThreeStorefront';
import { RealLocationMapPanel } from './RealLocationMapPanel';
import { Building3DJobTracker } from './Building3DJobTracker';

interface Storefront3DTileProps {
  language: Language;
  business: BusinessProfile;
  spokes: SpokesMap;
  rathaScore: number;
  isDemo: boolean;
  isLoading?: boolean;
  compact?: boolean;
  onDraftForSpoke: (spoke: SpokeKey) => void;
  onSaveTileAsDraft?: (draft: CreatedAgentDraftPayload) => Promise<void>;
  onOpenTasksTab?: () => void;
}

function getHotspotIcon(id: StorefrontHotspot['id']) {
  switch (id) {
    case 'signage':
      return Store;
    case 'entrance':
      return Search;
    case 'ambience':
      return Star;
    case 'whatsapp':
      return MessageCircle;
  }
}

export function Storefront3DTile({
  language,
  business,
  spokes,
  rathaScore,
  isDemo,
  isLoading = false,
  compact = false,
  onDraftForSpoke,
  onSaveTileAsDraft,
  onOpenTasksTab,
}: Storefront3DTileProps) {
  const isHi = language === 'hi';
  const copy = tCopy(language);
  const demoPresets = getDemoStorefrontPresets(language);

  const [renderEngineMode, setRenderEngineMode] = useState<'webgl' | 'ai_tile' | 'real_map'>('webgl');
  const [demoPresetId, setDemoPresetId] = useState<DemoStorefrontPresetId>('dental');
  const [lighting, setLighting] = useState<StorefrontLighting>('daylight');
  const [customHighlights, setCustomHighlights] = useState('');
  const [showHotspots, setShowHotspots] = useState(true);
  const [activeHotspotId, setActiveHotspotId] = useState<StorefrontHotspot['id']>('signage');
  const [selectedPlaceContext, setSelectedPlaceContext] = useState<{
    place: PlaceStorefrontMatch;
    photo: PlaceStorefrontPhoto;
  } | null>(null);
  const [detectedRealStyle, setDetectedRealStyle] = useState<DetectedBuildingStyle | null>(null);

  // Generated live tiles cached per lighting mode so toggling Daylight/Evening preserves results
  const [generatedTiles, setGeneratedTiles] = useState<
    Partial<Record<StorefrontLighting, StorefrontTileResult>>
  >({});
  const [activeJob, setActiveJob] = useState<Building3DJobSnapshot | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedDraftNotice, setSavedDraftNotice] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const pollTimerRef = useRef<number | null>(null);
  const activeJobIdRef = useRef<string | null>(null);

  // Interactive 2.5D/3D Tilt & Orbit state
  const [tilt, setTilt] = useState({ rotateX: 4, rotateY: -5 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const dragOriginRef = useRef<{
    clientX: number;
    clientY: number;
    startRotateX: number;
    startRotateY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  function stopPollingJob() {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    activeJobIdRef.current = null;
  }

  useEffect(() => {
    return () => {
      stopPollingJob();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  useEffect(() => {
    stopPollingJob();
    setGeneratedTiles({});
    setActiveJob(null);
    setGenerating(false);
    setSelectedPlaceContext(null);
    setDetectedRealStyle(null);
    setError(null);
    setSavedDraftNotice(false);
  }, [business.id, isDemo]);

  // Resolve active display subject (Demo preset vs live business)
  const activeDemoPreset = demoPresets[demoPresetId];
  const usingCafeDemo = isDemo && demoPresetId === 'cafe';

  const displayBusinessName = usingCafeDemo ? activeDemoPreset.name : business.name;
  const displayCategory = usingCafeDemo ? activeDemoPreset.category : business.category;
  const displayLocality = usingCafeDemo ? activeDemoPreset.locality : business.locality;
  const displayCity = usingCafeDemo ? activeDemoPreset.city : business.city;
  const displaySpokes: SpokesMap = usingCafeDemo ? activeDemoPreset.spokes : spokes;
  const displayRathaScore = usingCafeDemo ? activeDemoPreset.rathaScore : rathaScore;

  // Memoized dynamic high-poly 3D scene spec for live businesses or photo-grounded real Google Places buildings
  const liveBusinessSceneSpec = useMemo(() => {
    if (!isDemo || detectedRealStyle) {
      return buildSceneSpecForBusiness(
        {
          name: selectedPlaceContext?.place.displayName || displayBusinessName,
          category: displayCategory,
          locality: displayLocality,
          city: displayCity,
          whatMakesUsSpecial: business.whatMakesUsSpecial,
          whatsappNumber: business.whatsappNumber,
        },
        detectedRealStyle || undefined
      );
    }
    return undefined;
  }, [
    isDemo,
    detectedRealStyle,
    selectedPlaceContext?.place.displayName,
    displayBusinessName,
    displayCategory,
    displayLocality,
    displayCity,
    business.whatMakesUsSpecial,
    business.whatsappNumber,
  ]);

  // Choose active tile: freshly generated custom tile -> else Demo preset tile (always zero-latency in Demo Mode, or fallback reference preview in live mode until generated)
  const customTileForLighting = generatedTiles[lighting] || null;
  const activeTile: StorefrontTileResult | null =
    customTileForLighting || (isDemo ? activeDemoPreset.tiles[lighting] : null);

  const activeHotspot =
    STOREFRONT_HOTSPOTS.find((h) => h.id === activeHotspotId) || STOREFRONT_HOTSPOTS[0];
  const activeHotspotScore = displaySpokes[activeHotspot.spokeKey] ?? 0;
  const activeHotspotPalette = WHEEL_COLORS[activeHotspot.wheelKey];

  function resetCamera() {
    setTilt({ rotateX: reducedMotion ? 0 : 4, rotateY: reducedMotion ? 0 : -5 });
    setPan({ x: 0, y: 0 });
    setZoom(1);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    dragOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startRotateX: tilt.rotateX,
      startRotateY: tilt.rotateY,
      startPanX: pan.x,
      startPanY: pan.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (dragging && dragOriginRef.current) {
      const dx = e.clientX - dragOriginRef.current.clientX;
      const dy = e.clientY - dragOriginRef.current.clientY;
      if (reducedMotion) {
        if (zoom > 1) {
          setPan({
            x: Math.max(-80, Math.min(80, dragOriginRef.current.startPanX + dx * 0.6)),
            y: Math.max(-80, Math.min(80, dragOriginRef.current.startPanY + dy * 0.6)),
          });
        }
        return;
      }
      const nextRotateY = Math.max(-16, Math.min(16, dragOriginRef.current.startRotateY + dx * 0.12));
      const nextRotateX = Math.max(-14, Math.min(14, dragOriginRef.current.startRotateX - dy * 0.12));
      setTilt({ rotateX: nextRotateX, rotateY: nextRotateY });
      if (zoom > 1.05) {
        setPan({
          x: Math.max(-70, Math.min(70, dragOriginRef.current.startPanX + dx * 0.45)),
          y: Math.max(-70, Math.min(70, dragOriginRef.current.startPanY + dy * 0.45)),
        });
      }
      return;
    }

    if (reducedMotion || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-relY * 10).toFixed(2)),
      rotateY: Number((relX * 12).toFixed(2)),
    });
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragging) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      setDragging(false);
      dragOriginRef.current = null;
    }
  }

  function handlePointerLeave() {
    if (!dragging && !reducedMotion) {
      setTilt({ rotateX: 4, rotateY: -5 });
    }
  }

  async function pollPipelineJob(jobId: string, targetLighting: StorefrontLighting) {
    if (activeJobIdRef.current !== jobId) return;

    try {
      const response = await fetch(`/api/ai/3d-jobs/${encodeURIComponent(jobId)}`);
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data?.job) {
        throw new Error(
          data?.error ||
            (isHi
              ? '3D बिल्ड जॉब की स्थिति पढ़ने में समस्या आई।'
              : 'Could not read 3D build job progress.')
        );
      }

      if (activeJobIdRef.current !== jobId) return;

      const snapshot = data.job as Building3DJobSnapshot;
      setActiveJob(snapshot);

      if (snapshot.status === 'completed' && snapshot.result) {
        stopPollingJob();
        setGeneratedTiles((prev) => ({
          ...prev,
          [targetLighting]: snapshot.result!,
        }));
        if (snapshot.result.detectedStyle) {
          setDetectedRealStyle(snapshot.result.detectedStyle);
        }
        setLighting(targetLighting);
        setGenerating(false);
        return;
      }

      if (snapshot.status === 'failed') {
        stopPollingJob();
        if (snapshot.errorCode === 'GMP_QUOTA_EXHAUSTED') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setError(
          snapshot.error ||
            (isHi
              ? '3D मैप टाइल अभी तैयार नहीं हो सकी। कृपया दोबारा प्रयास करें।'
              : 'Could not generate the 3D storefront map tile right now.')
        );
        setGenerating(false);
        return;
      }

      pollTimerRef.current = window.setTimeout(() => {
        void pollPipelineJob(jobId, targetLighting);
      }, 650);
    } catch (err) {
      if (activeJobIdRef.current !== jobId) return;
      stopPollingJob();
      setGenerating(false);
      setError(
        err instanceof Error
          ? err.message
          : isHi
          ? '3D जॉब स्थिति जाँचने में त्रुटि आई।'
          : 'Error while checking 3D pipeline progress.'
      );
    }
  }

  async function handleGenerateLiveTile(
    targetLighting: StorefrontLighting = lighting,
    overridePlaceContext?: {
      place: PlaceStorefrontMatch;
      photo: PlaceStorefrontPhoto;
    } | null
  ) {
    const photoCtx =
      overridePlaceContext !== undefined ? overridePlaceContext : selectedPlaceContext;

    stopPollingJob();
    setGenerating(true);
    setError(null);
    setSavedDraftNotice(false);

    try {
      const response = await fetch('/api/ai/3d-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          lighting: targetLighting,
          customHighlights: customHighlights.trim(),
          selectedPhotoUri: photoCtx?.photo.photoUri,
          placeMetadata: photoCtx
            ? {
                placeId: photoCtx.place.placeId,
                displayName: photoCtx.place.displayName,
                formattedAddress: photoCtx.place.formattedAddress,
                googleMapsUri: photoCtx.place.googleMapsUri,
                location: photoCtx.place.location,
                authorAttributions: photoCtx.photo.authorAttributions,
              }
            : undefined,
          autoFetchPlacesPhoto: !isDemo && !photoCtx,
          business: {
            name: photoCtx?.place.displayName || displayBusinessName,
            category: displayCategory,
            locality: displayLocality,
            city: displayCity,
            gbpLinkOrName:
              photoCtx?.place.displayName ||
              (usingCafeDemo
                ? `${activeDemoPreset.name}, ${activeDemoPreset.locality}`
                : business.gbpLinkOrName),
            websiteUrl: usingCafeDemo ? '' : business.websiteUrl,
            whatMakesUsSpecial: usingCafeDemo
              ? 'Specialty kulhad chai, espresso bar, teak wood storefront, outdoor patio seating in Gomti Nagar'
              : business.whatMakesUsSpecial,
            brandToneWords: business.brandToneWords,
            brandVoice: business.brandVoice,
          },
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.job) {
        throw new Error(
          data?.error || 'Could not start the building-to-3D pipeline right now.'
        );
      }

      const initialJob = data.job as Building3DJobSnapshot;
      setActiveJob(initialJob);
      activeJobIdRef.current = initialJob.jobId;

      pollTimerRef.current = window.setTimeout(() => {
        void pollPipelineJob(initialJob.jobId, targetLighting);
      }, 500);
    } catch (err) {
      stopPollingJob();
      setGenerating(false);
      setError(
        err instanceof Error
          ? err.message
          : isHi
          ? '3D मैप टाइल अभी तैयार नहीं हो सकी। कृपया दोबारा प्रयास करें।'
          : 'Could not generate the 3D storefront map tile right now.'
      );
    }
  }

  function handleSelectRealPhotoFor3D(
    place: PlaceStorefrontMatch,
    photo: PlaceStorefrontPhoto
  ) {
    const nextCtx = { place, photo };
    setSelectedPlaceContext(nextCtx);
    setRenderEngineMode('ai_tile');
    void handleGenerateLiveTile(lighting, nextCtx);
  }

  function handleSwitchDemoPreset(nextPreset: DemoStorefrontPresetId) {
    stopPollingJob();
    setDemoPresetId(nextPreset);
    setGeneratedTiles({});
    setActiveJob(null);
    setGenerating(false);
    setSelectedPlaceContext(null);
    setDetectedRealStyle(null);
    setError(null);
    setSavedDraftNotice(false);
  }

  function handleDownloadTile() {
    if (!activeTile?.imageUrl) return;
    const link = document.createElement('a');
    link.href = activeTile.imageUrl;
    const safeName = displayBusinessName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'storefront';
    const ext = /\.png(\?|$)|image\/png/i.test(activeTile.imageUrl)
      ? 'png'
      : /\.webp(\?|$)|image\/webp/i.test(activeTile.imageUrl)
      ? 'webp'
      : 'jpg';
    link.download = `mapsaarthi-3d-${safeName}-${lighting}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function handleSaveToTasksQueue() {
    if (!activeTile || !onSaveTileAsDraft) return;
    setSavingDraft(true);
    try {
      const lightingText =
        lighting === 'evening'
          ? isHi
            ? 'शाम की रोशनी (Evening Glamour)'
            : 'Evening Glamour'
          : isHi
          ? 'दिन की रौनक (Daylight Bustle)'
          : 'Daylight Bustle';

      const content = isHi
        ? `${displayBusinessName} (${displayLocality}, ${displayCity}) में आपका स्वागत है!\n\nहमारी कॉर्नर लोकेशन पहचानना बेहद आसान है — ${activeTile.architecturalCues.facadeStyle}। आज ही पधारें या समय और लोकेशन पिन के लिए WhatsApp पर संदेश भेजें।\n\nदृश्य: AI-निर्मित 3D प्रीव्यू (AI-generated 3D preview)`
        : `Spot ${displayBusinessName} right on the corner in ${displayLocality}, ${displayCity}!\n\nLook for our ${activeTile.architecturalCues.facadeStyle.toLowerCase()}. Drop in during open hours or message us on WhatsApp for quick directions and bookings.\n\nVisual: AI-generated 3D preview`;

      await onSaveTileAsDraft({
        agentId: 'content',
        agentName: isHi ? 'कंटेंट एजेंट (कथा)' : 'Content Agent',
        agentRole: isHi ? '3D स्टोरफ्रंट मैप टाइल व दृश्य सहायक' : '3D Storefront Tile & Visuals',
        spokeKey: 'gbp',
        wheelKey: 'found',
        expectedLift: 7,
        actionChannel: 'gbp',
        title: isHi
          ? `${displayBusinessName} — 3D स्टोरफ्रंट मैप टाइल (${lightingText})`
          : `3D Storefront Map Tile · ${displayBusinessName} (${lightingText})`,
        reason: isHi
          ? 'आकर्षक 3D मैप टाइल को Google Business Profile और WhatsApp पर साझा करने से नज़दीकी ग्राहक आपकी दुकान को तुरंत पहचानते हैं।'
          : 'Sharing a crisp 3D storefront tile on Google Business Profile and WhatsApp helps nearby customers recognize your corner instantly.',
        content,
        language,
        imageUrl: activeTile.imageUrl,
        imageDisclosure: activeTile.imageDisclosure,
        imageAttribution: activeTile.imageAttribution,
      });

      setSavedDraftNotice(true);
    } finally {
      setSavingDraft(false);
    }
  }

  const stageTransform = reducedMotion
    ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`
    : `perspective(1100px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`;

  return (
    <div className="space-y-6">
      {/* Studio Mode Switcher: Live Three.js WebGL Studio | AI 3D Map Tile | Real Google Maps & Photos */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE8DA]">
        <div
          role="tablist"
          aria-label={isHi ? '3D व्यू मोड चुनें' : 'Select 3D viewer mode'}
          className="inline-flex flex-wrap rounded-xl bg-[#EFE8DA] border border-[#E4DAC9] p-1 gap-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={renderEngineMode === 'webgl'}
            onClick={() => setRenderEngineMode('webgl')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              renderEngineMode === 'webgl'
                ? 'bg-[#FCF9F4] text-[#1C2541] shadow-xs'
                : 'text-[#384466] hover:text-[#1C2541]'
            }`}
          >
            {isHi ? 'लाइव 3D स्टूडियो' : 'Live 3D Studio'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={renderEngineMode === 'ai_tile'}
            onClick={() => setRenderEngineMode('ai_tile')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              renderEngineMode === 'ai_tile'
                ? 'bg-[#FCF9F4] text-[#1C2541] shadow-xs'
                : 'text-[#384466] hover:text-[#1C2541]'
            }`}
          >
            {isHi ? 'AI 3D मैप टाइल' : 'AI 3D Map Tile'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={renderEngineMode === 'real_map'}
            onClick={() => setRenderEngineMode('real_map')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              renderEngineMode === 'real_map'
                ? 'bg-[#FCF9F4] text-[#1C2541] shadow-xs'
                : 'text-[#384466] hover:text-[#1C2541]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 text-[#A84906] shrink-0" aria-hidden="true" />
            <span>{isHi ? 'असली मैप व फ़ोटो' : 'Real Map & Photos'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerateLiveTile(lighting)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#A84906] text-white text-xs font-semibold hover:bg-[#873A04] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {generating
                ? isHi
                  ? '3D बिल्ड जारी...'
                  : 'Building 3D...'
                : isHi
                  ? 'हाई-पॉली 3D बिल्ड चलाएँ'
                  : 'Run 3D Pipeline'}
            </span>
          </button>
        </div>
      </div>

      {/* Async Building-to-3D Pipeline Job Tracker (Fetching photos -> Nano Banana isolation -> Mesh generation -> Optimization) */}
      {activeJob && (
        <Building3DJobTracker
          language={language}
          job={activeJob}
          onRetry={() => void handleGenerateLiveTile(lighting)}
          onDismiss={() => setActiveJob(null)}
          onOpenAiTile={() => setRenderEngineMode('ai_tile')}
          onOpenWebglStudio={() => setRenderEngineMode('webgl')}
        />
      )}

      {renderEngineMode === 'webgl' ? (
        <div className="space-y-2.5">
          {isDemo && detectedRealStyle && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] px-3 py-2 text-xs">
              <span className="text-[#384466] font-medium">
                {isHi
                  ? 'असली फ़ोटो से तैयार 3D पैलेट सक्रिय है।'
                  : 'Viewing custom 3D palette synced from your selected storefront photo.'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setDetectedRealStyle(null);
                  setSelectedPlaceContext(null);
                }}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1C2541] text-[#FCF9F4] font-semibold hover:bg-[#151C33] cursor-pointer"
              >
                {isHi ? 'सैंपल 3D दृश्यों पर लौटें' : 'Back to sample 3D scenes'}
              </button>
            </div>
          )}
          <ThreeStorefront
            language={language}
            sceneSpec={liveBusinessSceneSpec}
            initialPreset={demoPresetId === 'cafe' ? 'cafe' : 'dental'}
            isLoading={isLoading || (generating && activeJob?.currentStage === 'mesh_generation')}
            fallbackImageUrl={activeTile?.imageUrl}
          />
        </div>
      ) : renderEngineMode === 'real_map' ? (
        <RealLocationMapPanel
          language={language}
          defaultQuery={[displayBusinessName, displayLocality, displayCity]
            .filter(Boolean)
            .join(', ')}
          onSelectPhotoFor3D={handleSelectRealPhotoFor3D}
          selectedPhotoUri={selectedPlaceContext?.photo.photoUri || null}
          isGenerating3D={generating}
        />
      ) : isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[#E4DAC9] bg-[#F6F1E7] p-6 sm:p-8 flex flex-col items-center justify-center text-center min-h-[380px] space-y-4"
        >
          <div className="w-16 h-16 rounded-2xl bg-[#EFE8DA] border border-[#E4DAC9] flex items-center justify-center">
            <Loader2 className="w-7 h-7 text-[#A84906] animate-spin" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-sm">
            <p className="font-display text-base sm:text-lg font-semibold text-[#1C2541]">
              {isHi
                ? `${displayBusinessName} का 3D स्टोरफ्रंट तैयार हो रहा है...`
                : `Preparing 3D storefront for ${displayBusinessName}...`}
            </p>
            <p className="text-xs text-[#46506B] leading-relaxed">
              {isHi
                ? 'आपके इलाके के मैप्स संकेतों और वास्तुशिल्प विवरणों से इंटरैक्टिव 3D दृश्य लोड किया जा रहा है।'
                : 'Loading architectural storefront silhouettes and local map cues.'}
            </p>
          </div>
          <div className="w-full max-w-xs space-y-2 pt-2" aria-hidden="true">
            <div className="h-2.5 rounded-full bg-[#E4DAC9] w-3/4 mx-auto" />
            <div className="h-2 rounded-full bg-[#EFE8DA] w-1/2 mx-auto" />
          </div>
        </div>
      ) : (
        <>
      {/* Top Controls Row: Demo Sample Switcher (in Demo Mode) + Daylight / Evening Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFE8DA]">
        <div className="flex flex-wrap items-center gap-2">
          {isDemo && (
            <div
              role="group"
              aria-label={isHi ? 'डेमो दुकान चुनें' : 'Choose demo storefront'}
              className="inline-flex rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] p-1"
            >
              <button
                type="button"
                aria-pressed={demoPresetId === 'dental'}
                onClick={() => handleSwitchDemoPreset('dental')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  demoPresetId === 'dental'
                    ? 'bg-[#1C2541] text-[#FCF9F4]'
                    : 'text-[#384466] hover:text-[#1C2541]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isHi ? 'मुस्कान डेंटल केयर' : 'Muskaan Dental Care'}</span>
              </button>
              <button
                type="button"
                aria-pressed={demoPresetId === 'cafe'}
                onClick={() => handleSwitchDemoPreset('cafe')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  demoPresetId === 'cafe'
                    ? 'bg-[#1C2541] text-[#FCF9F4]'
                    : 'text-[#384466] hover:text-[#1C2541]'
                }`}
              >
                <Coffee className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isHi ? 'गोमती नगर कैफ़े (सैंपल)' : 'Gomti Nagar Café'}</span>
              </button>
            </div>
          )}

          <div
            role="group"
            aria-label={isHi ? 'रोशनी का समय चुनें' : 'Choose lighting mood'}
            className="inline-flex rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] p-1"
          >
            <button
              type="button"
              aria-pressed={lighting === 'daylight'}
              onClick={() => setLighting('daylight')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                lighting === 'daylight'
                  ? 'bg-[#A84906] text-white'
                  : 'text-[#384466] hover:text-[#1C2541]'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isHi ? 'दिन की रौनक' : 'Daylight Bustle'}</span>
            </button>
            <button
              type="button"
              aria-pressed={lighting === 'evening'}
              onClick={() => setLighting('evening')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                lighting === 'evening'
                  ? 'bg-[#1C2541] text-[#FCF9F4]'
                  : 'text-[#384466] hover:text-[#1C2541]'
              }`}
            >
              <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isHi ? 'शाम की रोशनी' : 'Evening Glamour'}</span>
            </button>
          </div>
        </div>

        {/* Camera & Hotspot Visibility Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowHotspots((prev) => !prev)}
            aria-pressed={showHotspots}
            aria-label={
              showHotspots
                ? isHi
                  ? '3D टाइल पर पिन छुपाएँ'
                  : 'Hide Ratha spoke pins on 3D tile'
                : isHi
                ? '3D टाइल पर पिन दिखाएँ'
                : 'Show Ratha spoke pins on 3D tile'
            }
            className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showHotspots ? (
              <EyeOff className="w-3.5 h-3.5 text-[#A84906]" aria-hidden="true" />
            ) : (
              <Eye className="w-3.5 h-3.5 text-[#A84906]" aria-hidden="true" />
            )}
            <span>{showHotspots ? (isHi ? 'पिन छुपाएँ' : 'Hide pins') : isHi ? 'पिन दिखाएँ' : 'Show pins'}</span>
          </button>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            aria-label={isHi ? 'ज़ूम इन करें' : 'Zoom in 3D storefront view'}
            className="min-h-[36px] min-w-[36px] rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
            aria-label={isHi ? 'ज़ूम आउट करें' : 'Zoom out 3D storefront view'}
            className="min-h-[36px] min-w-[36px] rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center justify-center cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={resetCamera}
            aria-label={isHi ? '3D कोण रीसेट करें' : 'Reset 3D tilt and zoom'}
            className="min-h-[36px] min-w-[36px] rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Split Stage: Interactive 3D Diorama Viewer + Spatial Spoke Inspector & Cues */}
      <div
        className={
          compact
            ? 'grid grid-cols-1 gap-5 items-start'
            : 'grid grid-cols-1 lg:grid-cols-12 gap-7 items-start'
        }
      >
        {/* Left: Interactive 2.5D/3D Perspective Tile Viewport */}
        <div className={compact ? 'space-y-3' : 'lg:col-span-7 space-y-3'}>
          {activeTile ? (
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={handlePointerLeave}
              role="region"
              aria-label={
                isHi
                  ? `${displayBusinessName} का इंटरैक्टिव 3D स्टोरफ्रंट मैप टाइल`
                  : `Interactive 3D storefront map tile for ${displayBusinessName}`
              }
              className={`relative aspect-square w-full max-w-[540px] mx-auto rounded-2xl overflow-hidden border border-[#E4DAC9] select-none touch-none ${
                lighting === 'evening' ? 'bg-[#E9E1D3]' : 'bg-[#F6F1E7]'
              } ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            >
              {/* 3D Transformed Tile + Synchronized Hotspot Pins */}
              <div
                className="relative w-full h-full will-change-transform"
                style={{
                  transform: stageTransform,
                  transition: dragging || reducedMotion ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <img
                  src={activeTile.imageUrl}
                  alt={
                    isHi
                      ? `${displayBusinessName}, ${displayLocality} का AI-निर्मित आइसोमेट्रिक 3D मैप टाइल (${lighting === 'evening' ? 'शाम की रोशनी' : 'दिन की रौनक'})`
                      : `AI-generated photorealistic isometric 3D storefront map tile of ${displayBusinessName}, ${displayLocality} (${lighting})`
                  }
                  draggable={false}
                  className="w-full h-full object-cover block pointer-events-none"
                />

                {/* Interactive Spatial Hotspot Pins tied to Digital Ratha Spokes */}
                {showHotspots &&
                  STOREFRONT_HOTSPOTS.map((spot) => {
                    const Icon = getHotspotIcon(spot.id);
                    const score = displaySpokes[spot.spokeKey] ?? 0;
                    const palette = WHEEL_COLORS[spot.wheelKey];
                    const isSelected = activeHotspot.id === spot.id;
                    const label = isHi ? spot.titleHi : spot.titleEn;

                    return (
                      <button
                        key={spot.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveHotspotId(spot.id);
                        }}
                        aria-pressed={isSelected}
                        aria-label={`${label} — ${copy.spokes[spot.spokeKey].full}: ${score}/100`}
                        style={{
                          left: `${spot.xPercent}%`,
                          top: `${spot.yPercent}%`,
                        }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shadow-md transition-transform cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1C2541] ${
                          isSelected
                            ? 'bg-[#1C2541] text-[#FCF9F4] border-[#FCF9F4] scale-105 z-20'
                            : 'bg-[#FCF9F4]/95 text-[#1C2541] border-[#1C2541]/25 hover:scale-105 z-10'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: isSelected ? palette.hex : palette.softHex,
                            color: isSelected ? '#FFFFFF' : palette.hex,
                          }}
                          aria-hidden="true"
                        >
                          <Icon className="w-3 h-3" />
                        </span>
                        <span className="hidden sm:inline whitespace-nowrap">{label}</span>
                        <span
                          className={`font-bold tabular-nums ${
                            isSelected ? 'text-[#F09D2E]' : ''
                          }`}
                          style={isSelected ? undefined : { color: palette.hex }}
                        >
                          {score}
                        </span>
                      </button>
                    );
                  })}
              </div>

              {/* Mandatory India Synthetic-Content Label */}
              <div className="absolute top-3 left-3 z-30 bg-[#1C2541]/92 text-[#FCF9F4] text-[11px] font-semibold px-2.5 py-1 rounded-md tracking-tight pointer-events-none">
                {isHi ? 'AI-निर्मित 3D प्रीव्यू · AI-generated' : 'AI-generated 3D preview'}
              </div>

              {/* Subtle Corner Street Pin Caption */}
              <div className="absolute bottom-3 left-3 right-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
                <span className="bg-[#FCF9F4]/92 border border-[#E4DAC9] text-[#1C2541] text-[11px] font-semibold px-2.5 py-1 rounded-md inline-flex items-center gap-1.5 truncate">
                  <MapPin className="w-3 h-3 text-[#A84906] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {displayBusinessName} · {displayLocality}, {displayCity}
                  </span>
                </span>
                <span className="bg-[#FCF9F4]/92 border border-[#E4DAC9] text-[#1C2541] text-[11px] font-bold px-2 py-1 rounded-md tabular-nums shrink-0">
                  {isHi ? 'रथ' : 'Ratha'} {displayRathaScore}/100
                </span>
              </div>

              {/* Multi-step Generation Overlay (synced to real async job stage) */}
              {generating && (
                <div
                  role="status"
                  aria-live="polite"
                  className="absolute inset-0 z-40 bg-[#1C2541]/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center text-[#FCF9F4] space-y-3"
                >
                  <Loader2 className="w-8 h-8 animate-spin text-[#F09D2E]" aria-hidden="true" />
                  <p className="font-display text-lg font-semibold">
                    {activeJob
                      ? (() => {
                          const stage = activeJob.stages.find((s) => s.id === activeJob.currentStage);
                          if (!stage) {
                            return isHi ? '3D बिल्ड प्रगति में...' : '3D build in progress...';
                          }
                          return `${isHi ? stage.labelHi : stage.labelEn} (${Math.round(activeJob.progressPercent)}%)`;
                        })()
                      : isHi
                        ? '3D बिल्ड पाइपलाइन शुरू हो रही है...'
                        : 'Starting building-to-3D pipeline...'}
                  </p>
                  <p className="text-xs text-[#E4DAC9] max-w-sm">
                    {activeJob
                      ? (() => {
                          const stage = activeJob.stages.find((s) => s.id === activeJob.currentStage);
                          return stage ? (isHi ? stage.detailHi : stage.detailEn) : '';
                        })()
                      : isHi
                        ? 'फ़ोटो लाना → Nano Banana आइसोलेशन → मेश निर्माण → ऑप्टिमाइज़ेशन'
                        : 'Fetching photos → Nano Banana isolation → Mesh generation → Optimization'}
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* Live Business Empty State before first custom 3D tile generation */
            <div className="aspect-square w-full max-w-[540px] mx-auto rounded-2xl bg-[#F6F1E7] border border-[#E4DAC9] p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#EFE8DA] flex items-center justify-center">
                <Store className="w-7 h-7 text-[#A84906]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-sm">
                <h3 className="font-display text-xl font-semibold text-[#1C2541]">
                  {isHi
                    ? `${business.name} की 3D स्टोरफ्रंट टाइल बनाएँ`
                    : `Create ${business.name}'s 3D Storefront Tile`}
                </h3>
                <p className="text-sm text-[#434E6B] leading-relaxed">
                  {isHi
                    ? 'Gemini आपके इलाके की गूगल मैप्स व सर्च जानकारी से सड़क, साइनबोर्ड और माहौल समझकर एक इंटरैक्टिव आइसोमेट्रिक 3D मैप टाइल बनाएगा।'
                    : 'Gemini extracts real street and storefront cues using Google Search & Maps grounding, then renders a tactile isometric 3D diorama map tile.'}
                </p>
              </div>
              <button
                type="button"
                disabled={generating}
                onClick={() => handleGenerateLiveTile(lighting)}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#A84906] text-white text-sm font-semibold hover:bg-[#873A04] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>
                      {activeJob
                        ? (() => {
                            const stage = activeJob.stages.find((s) => s.id === activeJob.currentStage);
                            return stage
                              ? `${isHi ? stage.labelHi : stage.labelEn} (${Math.round(activeJob.progressPercent)}%)`
                              : isHi
                                ? '3D बिल्ड जारी...'
                                : 'Building 3D...';
                          })()
                        : isHi
                          ? '3D बिल्ड शुरू हो रहा है...'
                          : 'Starting 3D pipeline...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {isHi ? 'मेरी 3D मैप टाइल बनाएँ' : 'Generate my 3D Map Tile'}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Subtle Interaction Hint + SynthID / Content Credentials Notice */}
          <div className="max-w-[540px] mx-auto space-y-1.5 text-xs text-[#46506B]">
            {activeTile && (
              <p className="text-center">
                {reducedMotion
                  ? isHi
                    ? 'किसी भी पिन पर टैप करके संबंधित रथ तीली देखें या ऊपर से ज़ूम करें।'
                    : 'Tap any pin to inspect its linked Ratha spoke, or use the zoom buttons above.'
                  : isHi
                  ? '3D टाइल को झुकाने के लिए खींचें (drag) या घुमाएँ · किसी भी पिन पर टैप करें।'
                  : 'Drag or move over the 3D tile to tilt and orbit · Tap any pin to inspect its Ratha spoke.'}
              </p>
            )}
            {activeTile?.imageDisclosure && (
              <p className="pt-1 leading-relaxed text-[11px] text-[#5E6882]">
                {activeTile.imageDisclosure}
              </p>
            )}
          </div>
        </div>

        {/* Right: Active Hotspot Spoke Inspector + Grounded Architectural Cues + Custom Regenerate */}
        <div
          className={
            compact
              ? 'space-y-5 pt-4 border-t border-[#EFE8DA]'
              : 'lg:col-span-5 space-y-5 lg:border-l lg:border-[#EFE8DA] lg:pl-6'
          }
        >
          {/* Active Hotspot Spoke Card */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p
                className="text-xs font-semibold"
                style={{ color: activeHotspotPalette.hex }}
              >
                {copy.wheels[activeHotspot.wheelKey].name}
                <span aria-hidden="true" className="mx-1.5 text-[#CFC1AA]">·</span>
                <span className="text-[#46506B]">
                  {isHi ? activeHotspot.subtitleHi : activeHotspot.subtitleEn}
                </span>
              </p>
              <span
                className="font-display text-2xl font-bold tabular-nums"
                style={{ color: activeHotspotPalette.hex }}
              >
                {activeHotspotScore}
                <span className="text-xs font-normal text-[#5E6882]">/100</span>
              </span>
            </div>

            <h3 className="font-display text-lg sm:text-xl font-semibold text-[#1C2541]">
              {isHi ? activeHotspot.titleHi : activeHotspot.titleEn}
            </h3>

            {/* 4 Hotspot Quick Tabs for Keyboard & Mobile Users */}
            <div className="grid grid-cols-2 gap-2" role="tablist" aria-label={isHi ? '3D स्पॉट चुनें' : 'Select storefront hotspot'}>
              {STOREFRONT_HOTSPOTS.map((spot) => {
                const selected = spot.id === activeHotspot.id;
                const sc = displaySpokes[spot.spokeKey] ?? 0;
                const pal = WHEEL_COLORS[spot.wheelKey];
                return (
                  <button
                    key={`tab_${spot.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveHotspotId(spot.id)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      selected
                        ? 'bg-[#EFE8DA] border-[#A84906] text-[#1C2541]'
                        : 'bg-[#F6F1E7] border-[#E4DAC9] text-[#384466] hover:bg-[#EFE8DA]/70'
                    }`}
                  >
                    <span className="truncate">{isHi ? spot.titleHi : spot.titleEn}</span>
                    <span className="tabular-nums font-bold shrink-0" style={{ color: pal.hex }}>
                      {sc}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-sm text-[#384466] leading-relaxed">
              {isHi ? activeHotspot.tipHi : activeHotspot.tipEn}
            </p>

            <button
              type="button"
              onClick={() => onDraftForSpoke(activeHotspot.spokeKey)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1C2541] text-[#FCF9F4] text-xs sm:text-sm font-semibold hover:bg-[#151C33] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>
                {isHi
                  ? `${copy.spokes[activeHotspot.spokeKey].label} के लिए ड्राफ़्ट बनवाएँ`
                  : `Draft task for ${copy.spokes[activeHotspot.spokeKey].label}`}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>

          {/* Real Google Places Reference Photo (shown with mandatory author attribution when isolated from real photo) */}
          {activeTile?.referencePhoto && (
            <div className="pt-4 border-t border-[#EFE8DA] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0D665F]">
                  {isHi
                    ? 'असली Google Places फ़ोटो से इमारत अलग की गई'
                    : 'Building isolated from real Google Places photo'}
                </p>
                {activeTile.referencePhoto.googleMapsUri && (
                  <a
                    href={activeTile.referencePhoto.googleMapsUri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-semibold text-[#0D665F] hover:underline inline-flex items-center gap-1"
                  >
                    <span>Maps</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] p-2">
                <img
                  src={activeTile.referencePhoto.photoUri}
                  alt={`${activeTile.referencePhoto.placeName} Google Maps reference`}
                  className="w-20 h-16 rounded-lg object-cover shrink-0 border border-[#E4DAC9]"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold text-[#1C2541] truncate">
                    {activeTile.referencePhoto.placeName}
                  </p>
                  {activeTile.referencePhoto.formattedAddress && (
                    <p className="text-[11px] text-[#46506B] line-clamp-1">
                      {activeTile.referencePhoto.formattedAddress}
                    </p>
                  )}
                  {activeTile.referencePhoto.authorAttributions.length > 0 && (
                    <p className="text-[10px] text-[#5E6882]">
                      {isHi ? 'फ़ोटो श्रेय: ' : 'Photo by '}
                      {activeTile.referencePhoto.authorAttributions.map((attr, idx) => (
                        <span key={`${attr.displayName}_${idx}`}>
                          {idx > 0 ? ', ' : ''}
                          {attr.uri ? (
                            <a
                              href={attr.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline text-[#0D665F]"
                            >
                              {attr.displayName}
                            </a>
                          ) : (
                            attr.displayName
                          )}
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Grounded Architectural & Street Cues */}
          {activeTile && (
            <div className="pt-4 border-t border-[#EFE8DA] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#5E6882]">
                  {isHi ? 'इस 3D टाइल के वास्तुशिल्प व सड़क संकेत' : 'Grounded storefront & street cues'}
                </p>
                <button
                  type="button"
                  onClick={() => setRenderEngineMode('real_map')}
                  className="text-[11px] font-semibold text-[#A84906] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3 h-3" aria-hidden="true" />
                  <span>{isHi ? 'असली मैप फ़ोटो चुनें' : 'Pick real Maps photo'}</span>
                </button>
              </div>
              <dl className="space-y-1.5 text-xs">
                <div className="flex gap-2">
                  <dt className="font-semibold text-[#1C2541] shrink-0">
                    {isHi ? 'साइनबोर्ड:' : 'Signage:'}
                  </dt>
                  <dd className="text-[#434E6B]">{activeTile.architecturalCues.signageText}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="font-semibold text-[#1C2541] shrink-0">
                    {isHi ? 'फ्रंट शैली:' : 'Facade:'}
                  </dt>
                  <dd className="text-[#434E6B]">{activeTile.architecturalCues.facadeStyle}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="font-semibold text-[#1C2541] shrink-0">
                    {isHi ? 'सड़क दृश्य:' : 'Street corner:'}
                  </dt>
                  <dd className="text-[#434E6B]">{activeTile.architecturalCues.streetElements}</dd>
                </div>
              </dl>

              {activeTile.sources.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px]">
                  <span className="font-semibold text-[#5E6882]">
                    {isHi ? 'मैप्स व वेब स्रोत:' : 'Maps & Web sources:'}
                  </span>
                  {activeTile.sources.slice(0, 4).map((src, i) => (
                    <a
                      key={`${src.uri}_${i}`}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#0D665F] hover:underline"
                    >
                      <span>{src.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Custom Highlights Regenerator + Save Draft / Download Actions */}
          <div className="pt-4 border-t border-[#EFE8DA] space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#1C2541]">
                {isHi
                  ? 'अपनी दुकान की खास झलक जोड़कर नई 3D टाइल बनाएँ (वैकल्पिक)'
                  : 'Customize storefront highlights & regenerate (optional)'}
              </span>
              <input
                type="text"
                maxLength={220}
                value={customHighlights}
                onChange={(e) => setCustomHighlights(e.target.value)}
                placeholder={
                  isHi
                    ? 'जैसे: बाहर बैठने की जगह और चमकता साइनबोर्ड जोड़ें'
                    : 'e.g., add outdoor patio seating and glowing signboard'
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541] placeholder:text-[#6B748C] focus:outline-none focus:border-[#A84906]"
              />
            </label>

            {error && (
              <AiErrorBanner
                language={language}
                whatFailed={
                  isHi
                    ? '3D स्टोरफ्रंट मैप टाइल नहीं बन सकी'
                    : '3D Storefront Map Tile generation failed'
                }
                detail={error}
                onRetry={() => handleGenerateLiveTile(lighting)}
                retrying={generating}
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={generating}
                onClick={() => handleGenerateLiveTile(lighting)}
                aria-label={isHi ? 'कस्टम 3D मैप टाइल बनाएँ' : 'Generate custom 3D map tile'}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#A84906] text-white text-xs sm:text-sm font-semibold hover:bg-[#873A04] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {activeTile
                    ? isHi
                      ? 'नई 3D टाइल बनाएँ'
                      : 'Regenerate 3D Tile'
                    : isHi
                    ? '3D मैप टाइल बनाएँ'
                    : 'Generate 3D Tile'}
                </span>
              </button>

              {activeTile && (
                <button
                  type="button"
                  onClick={handleDownloadTile}
                  aria-label={isHi ? '3D टाइल डाउनलोड करें' : 'Download 3D storefront tile image'}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs sm:text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#A84906] shrink-0" aria-hidden="true" />
                  <span>{isHi ? 'डाउनलोड' : 'Download'}</span>
                </button>
              )}

              {activeTile && onSaveTileAsDraft && (
                <button
                  type="button"
                  disabled={savingDraft}
                  onClick={handleSaveToTasksQueue}
                  aria-label={isHi ? 'कार्य कतार में ड्राफ़्ट सेव करें' : 'Save 3D tile to Tasks approval queue'}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#E6F4F1] border border-[#0D665F]/25 text-xs sm:text-sm font-semibold text-[#0D665F] hover:bg-[#D5ECE7] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {savedDraftNotice ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{isHi ? 'ड्राफ़्ट जुड़ा' : 'Added to Tasks'}</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{isHi ? 'कार्य कतार में जोड़ें' : 'Draft for GBP & WhatsApp'}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {savedDraftNotice && onOpenTasksTab && (
              <p className="text-xs text-[#0D665F] flex flex-wrap items-center justify-between gap-2 pt-1">
                <span>
                  {isHi
                    ? 'ड्राफ़्ट आपकी मंज़ूरी सूची में जुड़ गया है (मंज़ूरी के बिना कुछ पोस्ट नहीं होता)।'
                    : 'Saved as a draft in Tasks — approve it there to copy or share on Google Business Profile & WhatsApp.'}
                </span>
                <button
                  type="button"
                  onClick={onOpenTasksTab}
                  className="font-semibold underline cursor-pointer"
                >
                  {isHi ? 'कार्य खोलें' : 'Open Tasks'}
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
        </>
      )}

      {/* Clear AI Provenance & Synthetic Content Disclosure Notice (always visible) */}
      <div
        role="note"
        aria-label={isHi ? 'AI निर्माण और प्रामाणिकता सूचना' : 'AI provenance notice'}
        className="rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#384466]"
      >
        <ShieldCheck className="w-4 h-4 text-[#0D665F] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-[#1C2541]">
            {isHi ? 'AI प्रामाणिकता सूचना (AI Provenance):' : 'AI Provenance Notice:'}
          </strong>{' '}
          {isHi
            ? 'यह 3D स्टोरफ्रंट दृश्य AI व प्रोसीजरल रेंडरिंग से तैयार किया गया शैलीबद्ध प्रीव्यू है (SynthID / Content Credentials सहित)। यह वास्तविक वास्तुकला का नक्शा नहीं है — गूगल बिज़नेस प्रोफ़ाइल या व्हाट्सएप पर साझा करने से पहले कृपया जाँच लें।'
            : 'This 3D storefront is an AI-generated & procedurally rendered stylised concept preview with SynthID / Content Credentials provenance metadata. It is not an exact architectural blueprint — review before sharing on Google Business Profile or WhatsApp.'}
        </p>
      </div>
    </div>
  );
}
