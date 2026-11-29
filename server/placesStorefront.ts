/**
 * Server-side Google Maps Platform Places API (New) proxy helper.
 * Avoids client-side CORS issues (CF1), enforces strict X-Goog-FieldMask,
 * attaches mandatory usage attribution (gmp_mcp_codeassist_v1_aistudio),
 * never caches photo resource names, and preserves authorAttributions.
 */

const PLACES_TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

export interface PlaceAuthorAttribution {
  displayName: string;
  uri?: string;
  photoUri?: string;
}

export interface PlaceStorefrontPhoto {
  photoUri: string;
  widthPx: number;
  heightPx: number;
  authorAttributions: PlaceAuthorAttribution[];
}

export interface PlaceStorefrontMatch {
  placeId: string;
  displayName: string;
  formattedAddress: string;
  primaryTypeDisplayName: string;
  googleMapsUri: string;
  location: {
    lat: number;
    lng: number;
  } | null;
  photos: PlaceStorefrontPhoto[];
}

export class GmpQuotaError extends Error {
  public readonly statusCode = 429;
  public readonly code = 'GMP_QUOTA_EXHAUSTED';

  constructor(message = 'Google Maps Platform quota reached.') {
    super(message);
    this.name = 'GmpQuotaError';
  }
}

export function getGoogleMapsApiKey(): string {
  return (
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
    ''
  );
}

function isQuotaResponse(status: number, payload: unknown): boolean {
  if (status === 429) return true;
  if (payload && typeof payload === 'object') {
    const errObj = (payload as { error?: { status?: string; message?: string } }).error;
    if (errObj?.status === 'RESOURCE_EXHAUSTED') return true;
    const msg = String(errObj?.message || '');
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Quota exceeded')) return true;
  }
  return false;
}

interface RawPlacePhoto {
  name?: string;
  widthPx?: number;
  heightPx?: number;
  authorAttributions?: Array<{
    displayName?: string;
    uri?: string;
    photoUri?: string;
  }>;
}

interface RawPlaceItem {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  primaryTypeDisplayName?: { text?: string };
  googleMapsUri?: string;
  location?: { latitude?: number; longitude?: number };
  photos?: RawPlacePhoto[];
}

/**
 * Resolves a fresh photo resource name (never cached) into a temporary hosted photoUri
 * using Place Photos (New) with skipHttpRedirect=true.
 */
async function resolveFreshPhotoUri(
  photoName: string,
  apiKey: string,
  maxWidthPx = 1024,
  maxHeightPx = 1024
): Promise<string | null> {
  const safeName = photoName.replace(/^\/+/, '');
  const baseUrl = `https://places.googleapis.com/v1/${safeName}/media?maxWidthPx=${maxWidthPx}&maxHeightPx=${maxHeightPx}&skipHttpRedirect=true`;

  let response = await fetch(baseUrl, {
    method: 'GET',
    headers: {
      'X-Goog-Api-Key': apiKey,
      'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
    },
  });

  if (response.status === 429) {
    throw new GmpQuotaError('Google Places Photos quota reached.');
  }

  // Some API keys / proxy configurations require ?key= query param on Place Photos (New) /media
  if (response.status === 400 || response.status === 403) {
    const queryUrl = `${baseUrl}&key=${encodeURIComponent(apiKey)}`;
    const retryRes = await fetch(queryUrl, {
      method: 'GET',
      headers: {
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
      },
    });
    if (retryRes.status === 429) {
      throw new GmpQuotaError('Google Places Photos quota reached.');
    }
    response = retryRes;
  }

  if (!response.ok) {
    const errJson = await response.json().catch(() => null);
    if (isQuotaResponse(response.status, errJson)) {
      throw new GmpQuotaError('Google Places Photos quota reached.');
    }
    const errObj = (errJson as { error?: { status?: string; message?: string } } | null)?.error;
    console.warn(
      `[Places Photos] /media lookup failed (${response.status}): ${errObj?.status || 'HTTP_ERROR'} — ${errObj?.message || 'no details'}`
    );
    return null;
  }

  const data = (await response.json()) as { photoUri?: string };
  return typeof data.photoUri === 'string' && data.photoUri.startsWith('http')
    ? data.photoUri
    : null;
}

async function fetchPlaceDetailsPhotos(
  placeId: string,
  apiKey: string
): Promise<RawPlacePhoto[]> {
  try {
    const safeId = encodeURIComponent(placeId);
    const res = await fetch(`https://places.googleapis.com/v1/places/${safeId}`, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'photos',
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
      },
    });
    if (!res.ok) return [];
    const data = (await res.json().catch(() => null)) as { photos?: RawPlacePhoto[] } | null;
    return Array.isArray(data?.photos) ? data.photos : [];
  } catch {
    return [];
  }
}

/**
 * Searches Google Places API (New) by text query and resolves up to `maxPhotos` fresh storefront photo URIs.
 * Uses Pro-tier FieldMask only (no wildcard `*`) to keep latency and billing minimal.
 */
export async function searchPlaceStorefronts(params: {
  textQuery: string;
  language?: 'en' | 'hi';
  maxPlaces?: number;
  maxPhotosPerPlace?: number;
}): Promise<{ places: PlaceStorefrontMatch[]; apiKeyConfigured: boolean }> {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return { places: [], apiKeyConfigured: false };
  }

  const cleanQuery = String(params.textQuery || '').trim().slice(0, 180);
  if (!cleanQuery) {
    return { places: [], apiKeyConfigured: true };
  }

  const pageSize = Math.max(1, Math.min(5, params.maxPlaces ?? 3));
  const maxPhotos = Math.max(1, Math.min(4, params.maxPhotosPerPlace ?? 3));

  const fieldMask = [
    'places.id',
    'places.displayName',
    'places.formattedAddress',
    'places.primaryTypeDisplayName',
    'places.googleMapsUri',
    'places.location',
    'places.photos',
  ].join(',');

  const response = await fetch(PLACES_TEXT_SEARCH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': fieldMask,
      'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
    },
    body: JSON.stringify({
      textQuery: cleanQuery,
      languageCode: params.language === 'hi' ? 'hi' : 'en',
      regionCode: 'IN',
      pageSize,
    }),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    if (isQuotaResponse(response.status, payload)) {
      throw new GmpQuotaError('Google Maps Platform Places API quota reached.');
    }
    const errMsg =
      (payload as { error?: { message?: string } } | null)?.error?.message ||
      `Places API (New) request failed with status ${response.status}`;
    throw new Error(errMsg);
  }

  const rawPlaces: RawPlaceItem[] = Array.isArray((payload as { places?: RawPlaceItem[] })?.places)
    ? ((payload as { places: RawPlaceItem[] }).places)
    : [];

  const matches: PlaceStorefrontMatch[] = [];

  for (const place of rawPlaces) {
    if (!place.id) continue;

    // Prefer landscape/exterior-friendly photos first when sorting available photo refs
    let rawPhotos = Array.isArray(place.photos) ? place.photos : [];
    if (rawPhotos.length === 0 && matches.length === 0) {
      rawPhotos = await fetchPlaceDetailsPhotos(place.id, apiKey);
    }
    const sortedPhotos = [...rawPhotos].sort((a, b) => {
      const aRatio = (a.widthPx || 1) / Math.max(1, a.heightPx || 1);
      const bRatio = (b.widthPx || 1) / Math.max(1, b.heightPx || 1);
      const aLandscape = aRatio >= 1.1 ? 1 : 0;
      const bLandscape = bRatio >= 1.1 ? 1 : 0;
      return bLandscape - aLandscape;
    });

    const resolvedPhotos: PlaceStorefrontPhoto[] = [];
    // Resolve photos only for the top candidates (avoid concurrent 429 bursts)
    const photoLimit = matches.length === 0 ? maxPhotos : 1;
    for (const ph of sortedPhotos.slice(0, photoLimit)) {
      if (!ph.name) continue;
      const uri = await resolveFreshPhotoUri(ph.name, apiKey, 1024, 1024);
      if (!uri) continue;

      const attributions: PlaceAuthorAttribution[] = Array.isArray(ph.authorAttributions)
        ? ph.authorAttributions
            .filter((attr) => Boolean(attr?.displayName))
            .map((attr) => ({
              displayName: String(attr.displayName || 'Google Maps Contributor').slice(0, 80),
              uri: attr.uri
                ? attr.uri.startsWith('//')
                  ? `https:${attr.uri}`
                  : attr.uri
                : undefined,
              photoUri: attr.photoUri
                ? attr.photoUri.startsWith('//')
                  ? `https:${attr.photoUri}`
                  : attr.photoUri
                : undefined,
            }))
        : [];

      resolvedPhotos.push({
        photoUri: uri,
        widthPx: Number(ph.widthPx) || 1024,
        heightPx: Number(ph.heightPx) || 768,
        authorAttributions: attributions,
      });
    }

    const lat = place.location?.latitude;
    const lng = place.location?.longitude;

    matches.push({
      placeId: place.id,
      displayName: String(place.displayName?.text || cleanQuery).slice(0, 120),
      formattedAddress: String(place.formattedAddress || '').slice(0, 240),
      primaryTypeDisplayName: String(place.primaryTypeDisplayName?.text || '').slice(0, 80),
      googleMapsUri: String(place.googleMapsUri || '').slice(0, 300),
      location:
        typeof lat === 'number' && typeof lng === 'number'
          ? { lat, lng }
          : null,
      photos: resolvedPhotos,
    });
  }

  return { places: matches, apiKeyConfigured: true };
}

/**
 * Safely fetches a Google-hosted Place photo URI on the server for multimodal reference
 * in Nano Banana building isolation & 3D diorama generation.
 */
export async function fetchTrustedPlacePhotoAsBase64(
  photoUri: string
): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const parsed = new URL(photoUri);
    const allowedHosts = [
      'lh3.googleusercontent.com',
      'lh4.googleusercontent.com',
      'lh5.googleusercontent.com',
      'lh6.googleusercontent.com',
      'places.googleapis.com',
      'streetviewpixels-pa.googleapis.com',
    ];
    if (parsed.protocol !== 'https:' || !allowedHosts.includes(parsed.hostname)) {
      return null;
    }

    const res = await fetch(photoUri, { method: 'GET' });
    if (!res.ok) return null;

    const contentType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
    if (!contentType.startsWith('image/')) return null;

    const arrBuf = await res.arrayBuffer();
    // Guard against unexpectedly huge images (> 6 MB)
    if (arrBuf.byteLength === 0 || arrBuf.byteLength > 6 * 1024 * 1024) {
      return null;
    }

    return {
      base64: Buffer.from(arrBuf).toString('base64'),
      mimeType: contentType,
    };
  } catch {
    return null;
  }
}
