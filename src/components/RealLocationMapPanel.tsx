import { useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
import {
  Camera,
  Check,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  Language,
  PlaceStorefrontMatch,
  PlaceStorefrontPhoto,
} from '../types/ratha';

const GMP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const INDIA_DEFAULT_CENTER = { lat: 26.8467, lng: 80.9462 }; // Lucknow, India default viewport before place selection

export interface RealLocationMapPanelProps {
  language: Language;
  defaultQuery: string;
  onSelectPhotoFor3D: (
    place: PlaceStorefrontMatch,
    photo: PlaceStorefrontPhoto
  ) => void;
  selectedPhotoUri?: string | null;
  isGenerating3D?: boolean;
}

function InnerGoogleMapCanvas({
  language,
  activePlace,
}: {
  language: Language;
  activePlace: PlaceStorefrontMatch | null;
}) {
  const isHi = language === 'hi';
  const status = useApiLoadingStatus();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [status]);

  useEffect(() => {
    if (activePlace?.location) {
      setInfoOpen(true);
    }
  }, [activePlace?.placeId, activePlace?.location]);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-[#F6F1E7] text-[#384466] space-y-1.5">
        <MapPin className="w-6 h-6 text-[#A84906]" aria-hidden="true" />
        <p className="text-sm font-semibold text-[#1C2541]">
          {isHi ? 'गूगल मैप लोड नहीं हो सका' : 'Google Map could not load right now'}
        </p>
        <p className="text-xs text-[#46506B] max-w-xs">
          {isHi
            ? 'आप नीचे से अभी भी अपनी दुकान खोज सकते हैं या लाइव 3D स्टूडियो का उपयोग कर सकते हैं।'
            : 'You can still search places or switch to the Live 3D Studio above.'}
        </p>
      </div>
    );
  }

  const center = activePlace?.location ?? INDIA_DEFAULT_CENTER;
  const zoom = activePlace?.location ? 17 : 12;

  return (
    <GoogleMap
      key={activePlace?.placeId || 'default_map'}
      defaultCenter={center}
      defaultZoom={zoom}
      mapId="DEMO_MAP_ID"
      gestureHandling="greedy"
      internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
      style={{ width: '100%', height: '100%' }}
    >
      {activePlace?.location && (
        <>
          <AdvancedMarker
            ref={markerRef}
            position={activePlace.location}
            title={activePlace.displayName}
            onClick={() => setInfoOpen((prev) => !prev)}
          >
            <Pin
              background="#A84906"
              borderColor="#1C2541"
              glyphColor="#FCF9F4"
            />
          </AdvancedMarker>
          {infoOpen && marker && (
            <InfoWindow anchor={marker} onCloseClick={() => setInfoOpen(false)}>
              <div className="max-w-[220px] p-0.5 text-[#1C2541] space-y-1">
                <p className="text-xs font-bold leading-snug">{activePlace.displayName}</p>
                {activePlace.formattedAddress && (
                  <p className="text-[11px] text-[#46506B] leading-snug">
                    {activePlace.formattedAddress}
                  </p>
                )}
                {activePlace.googleMapsUri && (
                  <a
                    href={activePlace.googleMapsUri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D665F] hover:underline pt-0.5"
                  >
                    <span>{isHi ? 'Google Maps पर खोलें' : 'Open in Google Maps'}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                )}
              </div>
            </InfoWindow>
          )}
        </>
      )}
    </GoogleMap>
  );
}

export function RealLocationMapPanel({
  language,
  defaultQuery,
  onSelectPhotoFor3D,
  selectedPhotoUri,
  isGenerating3D = false,
}: RealLocationMapPanelProps) {
  const isHi = language === 'hi';
  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

  const [query, setQuery] = useState(defaultQuery);
  const [searching, setSearching] = useState(false);
  const [places, setPlaces] = useState<PlaceStorefrontMatch[]>([]);
  const [activePlaceId, setActivePlaceId] = useState<string>('');
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    setQuery(defaultQuery);
  }, [defaultQuery]);

  const activePlace =
    places.find((p) => p.placeId === activePlaceId) || places[0] || null;
  const activePhotos = activePlace?.photos ?? [];
  const activePhoto = activePhotos[activePhotoIndex] || activePhotos[0] || null;

  async function handleSearchPlaces(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setSearching(true);
    setSearchError(null);
    setHasSearched(true);

    try {
      const response = await fetch('/api/maps/place-storefront', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          language,
          maxPlaces: 3,
          maxPhotosPerPlace: 3,
        }),
      });

      const data = await response.json().catch(() => ({}));

      // Tier 2 quota detection (only trigger banner on genuine 429 / RESOURCE_EXHAUSTED)
      if (
        response.status === 429 ||
        data?.code === 'GMP_QUOTA_EXHAUSTED' ||
        data?.error?.status === 'RESOURCE_EXHAUSTED'
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        setSearchError(
          isHi
            ? 'Google Maps Platform की दैनिक सीमा पूरी हो गई है।'
            : 'Google Maps Platform quota reached for now.'
        );
        setPlaces([]);
        return;
      }

      if (!response.ok) {
        throw new Error(
          data?.error ||
            (isHi
              ? 'गूगल मैप्स से स्थान जानकारी नहीं मिल सकी।'
              : 'Could not look up Google Places right now.')
        );
      }

      if (data?.apiKeyConfigured === false) {
        setSearchError(
          isHi
            ? 'Google Maps API कुंजी अभी सर्वर पर उपलब्ध नहीं है। कृपया सर्वर पुनः प्रारंभ करें या सेटिंग्स जाँचें।'
            : 'Google Maps API key is not active in the server environment yet.'
        );
        setPlaces([]);
        return;
      }

      const found: PlaceStorefrontMatch[] = Array.isArray(data?.places)
        ? data.places
        : [];
      setPlaces(found);
      setActivePlaceId(found[0]?.placeId || '');
      setActivePhotoIndex(0);
    } catch (err) {
      setSearchError(
        err instanceof Error
          ? err.message
          : isHi
          ? 'स्थान खोजने में समस्या आई।'
          : 'Unable to search Google Places right now.'
      );
      setPlaces([]);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Live Places API (New) Search Bar */}
      <form onSubmit={handleSearchPlaces} className="flex flex-col sm:flex-row gap-2">
        <label className="sr-only" htmlFor="gmp-place-search">
          {isHi ? 'Google Maps पर अपनी दुकान खोजें' : 'Search your storefront on Google Maps'}
        </label>
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#5E6882] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="gmp-place-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isHi
                ? 'दुकान का नाम और इलाका लिखें (जैसे: Hazratganj Cafe, Lucknow)'
                : 'Enter shop name & locality (e.g., Hazratganj Cafe, Lucknow)'
            }
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541] placeholder:text-[#6B748C] focus:outline-none focus:border-[#A84906]"
          />
        </div>
        <button
          type="submit"
          disabled={searching || !query.trim()}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1C2541] text-[#FCF9F4] text-xs sm:text-sm font-semibold hover:bg-[#151C33] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          {searching ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              <span>{isHi ? 'खोजा जा रहा है...' : 'Searching Maps...'}</span>
            </>
          ) : (
            <>
              <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isHi ? 'असली मैप व फ़ोटो लाएँ' : 'Find Real Map & Photos'}</span>
            </>
          )}
        </button>
      </form>

      {searchError && (
        <div
          role="alert"
          className="rounded-xl border border-[#F2C6B8] bg-[#FFF5F2] px-3.5 py-2.5 text-xs text-[#8C2D19]"
        >
          {searchError}
        </div>
      )}

      {/* Interactive Google Map Canvas (explicit height container per CF2) */}
      <div className="rounded-2xl overflow-hidden border border-[#E4DAC9] bg-[#F6F1E7] h-[280px] sm:h-[320px] relative">
        {mapsApiKey ? (
          <APIProvider
            apiKey={mapsApiKey}
            language={language}
            region="IN"
          >
            <InnerGoogleMapCanvas language={language} activePlace={activePlace} />
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
            <MapPin className="w-7 h-7 text-[#A84906]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#1C2541]">
              {isHi
                ? 'Google Maps दृश्य तैयार हो रहा है'
                : 'Interactive Google Map ready once API key is loaded'}
            </p>
            <p className="text-xs text-[#46506B] max-w-sm">
              {isHi
                ? 'ऊपर अपनी दुकान खोजें — यदि आपकी दुकान Google Maps पर है तो उसकी असली फ़ोटो से 3D बिल्डिंग बन जाएगी।'
                : 'Search your shop above to pull verified Google Places storefront photos for 3D building isolation.'}
            </p>
          </div>
        )}
      </div>

      {/* Matched Places Selector */}
      {places.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Matched Google Places">
          {places.map((pl) => {
            const active = pl.placeId === activePlace?.placeId;
            return (
              <button
                key={pl.placeId}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActivePlaceId(pl.placeId);
                  setActivePhotoIndex(0);
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                    : 'bg-[#F6F1E7] text-[#384466] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                }`}
              >
                {pl.displayName}
              </button>
            );
          })}
        </div>
      )}

      {/* Real Storefront Photos Gallery & 1-Click Nano Banana Isolation */}
      {hasSearched && !searching && !searchError && places.length === 0 && (
        <div className="rounded-xl border border-[#E4DAC9] bg-[#F6F1E7] p-4 text-xs text-[#46506B]">
          {isHi
            ? 'इस नाम से Google Places पर कोई स्थान नहीं मिला। कृपया इलाके या शहर का नाम जोड़कर दोबारा खोजें।'
            : 'No verified Google Places listing matched that query. Try adding your street, locality, or city name.'}
        </div>
      )}

      {activePlace && (
        <div className="rounded-2xl border border-[#E4DAC9] bg-[#FCF9F4] p-4 space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-semibold text-[#1C2541]">{activePlace.displayName}</p>
              {activePlace.formattedAddress && (
                <p className="text-xs text-[#46506B]">{activePlace.formattedAddress}</p>
              )}
            </div>
            {activePlace.googleMapsUri && (
              <a
                href={activePlace.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#0D665F] hover:bg-[#EFE8DA] inline-flex items-center gap-1 shrink-0"
              >
                <span>Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {activePhotos.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#1C2541] inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#A84906]" aria-hidden="true" />
                  <span>
                    {isHi
                      ? 'असली Google Places फ़ोटो चुनें (3D बिल्डिंग आइसोलेशन के लिए)'
                      : 'Select a real Google Places photo for 3D building isolation'}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {activePhotos.map((ph, idx) => {
                  const isChosen =
                    idx === activePhotoIndex || selectedPhotoUri === ph.photoUri;
                  return (
                    <button
                      key={`${activePlace.placeId}_ph_${idx}`}
                      type="button"
                      onClick={() => setActivePhotoIndex(idx)}
                      aria-pressed={isChosen}
                      className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                        isChosen
                          ? 'border-[#A84906] ring-2 ring-[#A84906]/25'
                          : 'border-[#E4DAC9] hover:border-[#A84906]/60'
                      }`}
                    >
                      <img
                        src={ph.photoUri}
                        alt={`${activePlace.displayName} storefront photo ${idx + 1}`}
                        loading="lazy"
                        className="w-full h-full object-cover block"
                      />
                      {isChosen && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#A84906] text-white flex items-center justify-center shadow">
                          <Check className="w-3 h-3" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Mandatory Google Places Photo Author Attribution */}
              {activePhoto && activePhoto.authorAttributions.length > 0 && (
                <p className="text-[11px] text-[#5E6882]">
                  {isHi ? 'फ़ोटो श्रेय (Photo attribution): ' : 'Photo attribution: '}
                  {activePhoto.authorAttributions.map((attr, i) => (
                    <span key={`${attr.displayName}_${i}`}>
                      {i > 0 ? ', ' : ''}
                      {attr.uri ? (
                        <a
                          href={attr.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline text-[#0D665F] hover:text-[#1C2541]"
                        >
                          {attr.displayName}
                        </a>
                      ) : (
                        attr.displayName
                      )}
                    </span>
                  ))}{' '}
                  · Google Maps
                </p>
              )}

              {activePhoto && (
                <button
                  type="button"
                  disabled={isGenerating3D}
                  onClick={() => onSelectPhotoFor3D(activePlace, activePhoto)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#A84906] text-white text-xs sm:text-sm font-semibold hover:bg-[#873A04] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isGenerating3D ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      <span>
                        {isHi
                          ? 'इमारत अलग करके 3D मैप टाइल बनाई जा रही है...'
                          : 'Isolating building & rendering 3D tile...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {isHi
                          ? 'इस असली फ़ोटो से इमारत अलग कर 3D टाइल बनाएँ'
                          : 'Isolate Building from Photo & Render 3D Tile'}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#46506B]">
              {isHi
                ? 'इस स्थान पर अभी Google Maps की कोई सार्वजनिक फ़ोटो उपलब्ध नहीं है। आप “AI 3D मैप टाइल” टैब से सीधे 3D दृश्य बना सकते हैं।'
                : 'No public storefront photos were returned for this place yet. You can still generate a grounded 3D diorama in the AI 3D Map Tile tab.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
