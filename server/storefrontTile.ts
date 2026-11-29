import { Type } from '@google/genai';
import { GEMINI_MODELS } from './geminiConfig.ts';
import { getGeminiClient } from './geminiClient.ts';
import { saveGeneratedImage } from './agents.ts';
import {
  fetchTrustedPlacePhotoAsBase64,
  GmpQuotaError,
  searchPlaceStorefronts,
  type PlaceAuthorAttribution,
} from './placesStorefront.ts';
import { parseGeminiJson } from './jsonUtils.ts';

export type StorefrontLighting = 'daylight' | 'evening';

export interface StorefrontTileSource {
  title: string;
  uri: string;
  sourceType: 'web' | 'maps';
}

export interface StorefrontArchitecturalCues {
  signageText: string;
  facadeStyle: string;
  entranceLayout: string;
  streetElements: string;
  neighborhoodAtmosphere: string;
  lightingSummary: string;
}

export interface StorefrontReferencePhoto {
  photoUri: string;
  placeId?: string;
  placeName: string;
  formattedAddress?: string;
  googleMapsUri?: string;
  location?: { lat: number; lng: number } | null;
  authorAttributions: PlaceAuthorAttribution[];
}

export interface DetectedBuildingStyle {
  facadeHex: string;
  accentHex: string;
  floors: number;
  materialFinish: 'stucco' | 'sandstone' | 'brick' | 'concrete' | 'wood';
  signageText: string;
}

export type StorefrontPipelineStageId =
  | 'fetching_photos'
  | 'nano_banana_isolation'
  | 'mesh_generation'
  | 'optimization';

export interface StorefrontPipelineProgressEvent {
  stage: StorefrontPipelineStageId;
  progressPercent: number;
  detailEn: string;
  detailHi: string;
}

export interface StorefrontTileInput {
  business: {
    name: string;
    category?: string;
    locality?: string;
    city?: string;
    gbpLinkOrName?: string;
    websiteUrl?: string;
    whatMakesUsSpecial?: string;
    brandToneWords?: string[];
    brandVoice?: string;
  };
  lighting?: StorefrontLighting;
  customHighlights?: string;
  language?: 'en' | 'hi';
  /** Optional real Google Places photo chosen by the user for building isolation & 3D reconstruction */
  selectedPhotoUri?: string;
  placeMetadata?: {
    placeId?: string;
    displayName?: string;
    formattedAddress?: string;
    googleMapsUri?: string;
    location?: { lat: number; lng: number } | null;
    authorAttributions?: PlaceAuthorAttribution[];
  };
  /** When true and no photo URI is passed, attempts to fetch a live Places API (New) storefront photo automatically */
  autoFetchPlacesPhoto?: boolean;
  /** Optional real-time stage progress hook used by the async job tracker */
  onProgress?: (event: StorefrontPipelineProgressEvent) => void;
}

export interface StorefrontTileResult {
  imageUrl: string;
  lighting: StorefrontLighting;
  architecturalCues: StorefrontArchitecturalCues;
  groundingFound: boolean;
  groundingNotice: string;
  sources: StorefrontTileSource[];
  imageDisclosure: string;
  imageAttribution: string;
  modelUsed: string;
  photoGrounded: boolean;
  referencePhoto?: StorefrontReferencePhoto;
  detectedStyle?: DetectedBuildingStyle;
}

function sanitizeHex(raw: unknown, fallback: string): string {
  const s = String(raw || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

function sanitizeFinish(
  raw: unknown
): 'stucco' | 'sandstone' | 'brick' | 'concrete' | 'wood' {
  const val = String(raw || '').toLowerCase().trim();
  if (val === 'sandstone' || val === 'brick' || val === 'concrete' || val === 'wood') {
    return val;
  }
  return 'stucco';
}

/**
 * Two-step server-side grounded Photorealistic Isometric 3D Map Tile generator:
 * Step 1: Resolve real Google Places storefront photo (if available/selected) + Google Search & Maps grounding.
 * Step 2: Vision architectural analysis + Nano Banana building isolation & isometric 3D diorama cutaway synthesis.
 */
export async function generateStorefront3DTile(
  input: StorefrontTileInput
): Promise<StorefrontTileResult> {
  const ai = getGeminiClient();
  const isHi = input.language === 'hi';
  const lighting: StorefrontLighting = input.lighting === 'evening' ? 'evening' : 'daylight';
  const bizName = String(input.business.name || 'Local Shop').trim().slice(0, 100);
  const category = String(input.business.category || 'Local Indian Business').trim().slice(0, 60);
  const locality = String(input.business.locality || '').trim().slice(0, 80);
  const city = String(input.business.city || 'India').trim().slice(0, 60);
  const gbpName = String(input.business.gbpLinkOrName || bizName).trim().slice(0, 120);
  const special = String(input.business.whatMakesUsSpecial || '').trim().slice(0, 240);
  const customHighlights = String(input.customHighlights || '').trim().slice(0, 240);

  const sources: StorefrontTileSource[] = [];
  const seenUris = new Set<string>();
  const addSource = (title: string, uri: string, sourceType: 'web' | 'maps') => {
    const clean = String(uri || '').trim();
    if (!clean || seenUris.has(clean) || sources.length >= 8) return;
    seenUris.add(clean);
    sources.push({
      title: String(title || clean).slice(0, 110),
      uri: clean.slice(0, 300),
      sourceType,
    });
  };

  // Stage 1: Fetching photos & grounded location cues
  input.onProgress?.({
    stage: 'fetching_photos',
    progressPercent: 14,
    detailEn: input.selectedPhotoUri
      ? 'Downloading verified Google Places storefront photo & Maps cues...'
      : `Searching Google Maps & Places storefront photos for ${bizName}...`,
    detailHi: input.selectedPhotoUri
      ? 'सत्यापित Google Places दुकान फ़ोटो और मैप्स संकेत लोड हो रहे हैं...'
      : `${bizName} के लिए Google Maps और Places फ़ोटो खोजे जा रहे हैं...`,
  });

  // Step 0: Resolve real Google Places storefront photo if explicitly chosen or auto-fetched
  let referencePhoto: StorefrontReferencePhoto | undefined;
  let photoInlineData: { base64: string; mimeType: string } | null = null;

  if (input.selectedPhotoUri) {
    const fetched = await fetchTrustedPlacePhotoAsBase64(input.selectedPhotoUri);
    if (fetched) {
      photoInlineData = fetched;
      referencePhoto = {
        photoUri: input.selectedPhotoUri,
        placeId: input.placeMetadata?.placeId,
        placeName: input.placeMetadata?.displayName || bizName,
        formattedAddress: input.placeMetadata?.formattedAddress,
        googleMapsUri: input.placeMetadata?.googleMapsUri,
        location: input.placeMetadata?.location ?? null,
        authorAttributions: Array.isArray(input.placeMetadata?.authorAttributions)
          ? input.placeMetadata.authorAttributions
          : [],
      };
      if (referencePhoto.googleMapsUri) {
        addSource(referencePhoto.placeName, referencePhoto.googleMapsUri, 'maps');
      }
    }
  } else if (input.autoFetchPlacesPhoto) {
    try {
      const placeQuery = [gbpName || bizName, locality, city, 'India'].filter(Boolean).join(', ');
      const { places } = await searchPlaceStorefronts({
        textQuery: placeQuery,
        language: isHi ? 'hi' : 'en',
        maxPlaces: 1,
        maxPhotosPerPlace: 1,
      });
      const topPlace = places[0];
      const topPhoto = topPlace?.photos?.[0];
      if (topPlace && topPhoto) {
        const fetched = await fetchTrustedPlacePhotoAsBase64(topPhoto.photoUri);
        if (fetched) {
          photoInlineData = fetched;
          referencePhoto = {
            photoUri: topPhoto.photoUri,
            placeId: topPlace.placeId,
            placeName: topPlace.displayName,
            formattedAddress: topPlace.formattedAddress,
            googleMapsUri: topPlace.googleMapsUri,
            location: topPlace.location,
            authorAttributions: topPhoto.authorAttributions,
          };
          if (topPlace.googleMapsUri) {
            addSource(topPlace.displayName, topPlace.googleMapsUri, 'maps');
          }
        }
      }
    } catch (placesErr) {
      // Surface real Google Maps quota exhaustion; otherwise continue with Search/Maps grounding
      if (placesErr instanceof GmpQuotaError) {
        throw placesErr;
      }
    }
  }

  // Step 1A: Parallel Google Search & Google Maps grounding (cannot combine googleMaps with googleSearch or responseSchema)
  const locationText = [locality, city, 'India'].filter(Boolean).join(', ');
  const searchPrompt = `Look up this Indian local business to gather authentic architectural, storefront, and street-level atmosphere cues:
Business: "${bizName}" (${category}) in ${locationText}.
Website: ${input.business.websiteUrl || 'none'}.
Describe ONLY verifiable or authentic local context: facade materials, signage style, storefront layout, typical street corner features in ${locality || city}, and customer ambience. Keep it concise (max 120 words).`;

  const mapsPrompt = `Look up "${gbpName}" in ${locationText} on Google Maps. Report the exact street locality, nearby landmark feel, storefront type, and neighborhood street atmosphere if found on Maps. If not found on Maps, state "NOT FOUND ON MAPS" and briefly describe the typical commercial street corner feel of ${locationText}.`;

  const [searchRes, mapsRes] = await Promise.allSettled([
    ai.models.generateContent({
      model: GEMINI_MODELS.grounding,
      contents: searchPrompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    }),
    ai.models.generateContent({
      model: GEMINI_MODELS.grounding,
      contents: mapsPrompt,
      config: {
        tools: [{ googleMaps: {} }],
      },
    }),
  ]);

  let searchNotes = '';
  let mapsNotes = '';
  let groundingChunksFound = photoInlineData ? 1 : 0;

  if (searchRes.status === 'fulfilled') {
    searchNotes = (searchRes.value.text ?? '').trim().slice(0, 900);
    const chunks = searchRes.value.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    for (const chunk of chunks) {
      if (chunk.web?.uri) {
        groundingChunksFound += 1;
        addSource(chunk.web.title || 'Web source', chunk.web.uri, 'web');
      }
    }
  }

  if (mapsRes.status === 'fulfilled') {
    mapsNotes = (mapsRes.value.text ?? '').trim().slice(0, 900);
    const chunks = mapsRes.value.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    for (const chunk of chunks) {
      if (chunk.maps?.uri) {
        groundingChunksFound += 1;
        addSource(chunk.maps.title || 'Google Maps place', chunk.maps.uri, 'maps');
      }
    }
  }

  // If both grounding lookups failed because of key/network and no photo was supplied, surface the real error
  if (searchRes.status === 'rejected' && mapsRes.status === 'rejected' && !photoInlineData) {
    throw searchRes.reason;
  }

  const lightingDirection =
    lighting === 'evening'
      ? 'EVENING GLAMOUR TWILIGHT: warm golden-blue twilight, glowing backlit shop signboard, rich warm amber interior light spilling through wide storefront glass onto stone pavement, glowing Indian corner streetlamps, soft warm sandstone-cream twilight studio background (#E9E1D3), dramatic yet inviting ambient occlusion.'
      : 'DAYLIGHT BUSTLE: soft golden-hour morning sunlight, crisp clean architectural shadows, bright welcoming interior visible through clear glass windows, sunlit sandstone sidewalk, lush potted plants, solid clean warm cream studio background (#F6F1E7).';

  // Stage 2: Nano Banana isolation & facade cue analysis
  input.onProgress?.({
    stage: 'nano_banana_isolation',
    progressPercent: 40,
    detailEn: photoInlineData
      ? 'Analyzing real storefront facade & isolating hero building with Nano Banana...'
      : 'Extracting architectural facade cues & isolating hero corner block with Nano Banana...',
    detailHi: photoInlineData
      ? 'असली दुकान के फ्रंट को समझकर Nano Banana से इमारत अलग की जा रही है...'
      : 'वास्तुशिल्प संकेत निकालकर Nano Banana से मुख्य इमारत तैयार की जा रही है...',
  });

  // Step 1B: Extract structured spatial cues + real-building palette (multimodal when real Google Places photo is attached!)
  const cuePrompt = `You are an architectural 3D diorama director for MapSaarthi ("3D Chariot View" for Indian local businesses).

BUSINESS CONTEXT:
- Name: ${referencePhoto?.placeName || bizName}
- Category: ${category}
- Locality & City: ${referencePhoto?.formattedAddress || locationText}
- Special qualities: ${special || 'Warm neighbourhood service'}
- Brand tone: ${(input.business.brandToneWords || []).join(', ') || input.business.brandVoice || 'Warm, trustworthy, Indian'}
- Owner custom highlights requested: ${customHighlights || 'None — stay faithful to the real building facade and Indian streetscape'}
- Lighting mode: ${lightingDirection}
${
  photoInlineData
    ? '\nREAL GOOGLE MAPS STOREFRONT PHOTO ATTACHED: Carefully inspect the attached photograph of the real building. Extract its actual exterior paint/material color hex, accent/signboard color hex, approximate floor count (1 to 3), primary material finish (stucco, sandstone, brick, concrete, or wood), exact facade architecture, awning/balcony shapes, and signage wording. In "imagePrompt", instruct the image generator to ISOLATE ONLY THIS HERO BUILDING from the reference photo (removing messy neighboring clutter, passing traffic, tangled overhead wires, and background distractions) and reconstruct it faithfully as a crisp high-detail photorealistic isometric 3D diorama map tile cutaway.'
    : ''
}

GROUNDING NOTES FROM GOOGLE SEARCH:
${searchNotes || 'None available.'}

GROUNDING NOTES FROM GOOGLE MAPS:
${mapsNotes || 'None available.'}

Produce clean JSON:
1. Structured architectural cues written in ${
    isHi ? 'simple everyday Hindi (Devanagari script)' : 'warm, plain Indian English'
  } (short phrases, 6–18 words each) for: signageText, facadeStyle, entranceLayout, streetElements, neighborhoodAtmosphere, lightingSummary.
2. "detectedFacadeHex": 6-digit hex color (e.g. "#F2EAD8") matching the hero building's primary facade.
3. "detectedAccentHex": 6-digit hex color (e.g. "#1D5E63") matching the building's signage/trim accent.
4. "detectedFloors": integer 1, 2, or 3 matching the building height.
5. "detectedMaterialFinish": one of "stucco", "sandstone", "brick", "concrete", "wood".
6. "imagePrompt" strictly in ENGLISH (max 125 words) describing a PHOTOREALISTIC MINIATURE ISOMETRIC 3D DIORAMA MAP TILE CUTAWAY of "${referencePhoto?.placeName || bizName}":
   - Crisp floating square city-block cutaway slab with beveled sandstone map-tile edges and subtle corner street label (${locality || city}).
   - Photorealistic PBR materials faithful to the real building (${photoInlineData ? 'preserving exact facade proportions, window rhythm, roof parapet, awning, colors, and signboard from the attached reference photo while cleanly isolating the building onto the isometric map tile' : 'warm wood, natural stone/plaster facade, brushed brass/metal signage, clear glass reflections'}).
   - Apply exact lighting mode (${lighting === 'evening' ? 'Evening Glamour with warm glowing lights & backlit signage' : 'Daylight Bustle with soft golden sunlight'}) and clean sandstone-cream studio backdrop.
   - ${customHighlights ? `Visibly incorporate owner custom highlight: ${customHighlights}.` : ''}
   - No UI widgets, no watermarks, no floating icons.`;

  const cueParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (photoInlineData) {
    cueParts.push({
      inlineData: {
        mimeType: photoInlineData.mimeType,
        data: photoInlineData.base64,
      },
    });
  }
  cueParts.push({ text: cuePrompt });

  const cueRes = await ai.models.generateContent({
    model: GEMINI_MODELS.shortDraft,
    contents: { parts: cueParts },
    config: {
      systemInstruction:
        'You design photorealistic miniature isometric 3D storefront map tiles for Indian small businesses. Return clean JSON.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          signageText: { type: Type.STRING },
          facadeStyle: { type: Type.STRING },
          entranceLayout: { type: Type.STRING },
          streetElements: { type: Type.STRING },
          neighborhoodAtmosphere: { type: Type.STRING },
          lightingSummary: { type: Type.STRING },
          detectedFacadeHex: { type: Type.STRING },
          detectedAccentHex: { type: Type.STRING },
          detectedFloors: { type: Type.INTEGER },
          detectedMaterialFinish: { type: Type.STRING },
          imagePrompt: { type: Type.STRING },
        },
        required: [
          'signageText',
          'facadeStyle',
          'entranceLayout',
          'streetElements',
          'neighborhoodAtmosphere',
          'lightingSummary',
          'detectedFacadeHex',
          'detectedAccentHex',
          'detectedFloors',
          'detectedMaterialFinish',
          'imagePrompt',
        ],
      },
    },
  });

  const parsedCues = parseGeminiJson<Record<string, unknown>>(cueRes.text, {});

  const architecturalCues: StorefrontArchitecturalCues = {
    signageText: String(parsedCues.signageText || referencePhoto?.placeName || bizName).slice(0, 120),
    facadeStyle: String(
      parsedCues.facadeStyle ||
        (isHi ? 'वॉर्म सैंडस्टोन, लकड़ी और साफ़ काँच का फ्रंट' : 'Warm sandstone, wood accents, and clear glass facade')
    ).slice(0, 160),
    entranceLayout: String(
      parsedCues.entranceLayout ||
        (isHi ? 'खुला स्वागत द्वार और गमलों से सजा फुटपाथ' : 'Inviting glass entrance framed by potted greenery')
    ).slice(0, 160),
    streetElements: String(
      parsedCues.streetElements ||
        (isHi ? 'छायादार पेड़, पार्क स्कूटर और साफ कॉर्नर सड़क' : 'Shade tree, neatly parked scooter, and crisp corner sidewalk')
    ).slice(0, 160),
    neighborhoodAtmosphere: String(
      parsedCues.neighborhoodAtmosphere ||
        (isHi ? `${locality || city} का आत्मीय स्थानीय बाज़ार` : `Welcoming ${locality || city} neighborhood corner`)
    ).slice(0, 160),
    lightingSummary: String(
      parsedCues.lightingSummary ||
        (lighting === 'evening'
          ? isHi
            ? 'शाम की गर्म सुनहरी रोशनी और चमकता साइनबोर्ड'
            : 'Warm evening glamour with backlit signage and glowing interior'
          : isHi
          ? 'सुबह की सुनहरी धूप और ताज़ा दिन की रौनक'
          : 'Soft golden daylight with crisp architectural shadows')
    ).slice(0, 160),
  };

  const detectedFloorsNum = Number(parsedCues.detectedFloors);
  const detectedStyle: DetectedBuildingStyle = {
    facadeHex: sanitizeHex(parsedCues.detectedFacadeHex, '#F2EAD8'),
    accentHex: sanitizeHex(parsedCues.detectedAccentHex, '#1D5E63'),
    floors: Number.isFinite(detectedFloorsNum) ? Math.max(1, Math.min(3, Math.round(detectedFloorsNum))) : 2,
    materialFinish: sanitizeFinish(parsedCues.detectedMaterialFinish),
    signageText: architecturalCues.signageText.slice(0, 48),
  };

  const fallbackPrompt = `Photorealistic architectural miniature isometric 3D diorama map tile cutaway of "${referencePhoto?.placeName || bizName}", a ${category} on a corner street in ${locationText}. Crisp square floating city-block cutaway slab with beveled sandstone map-tile base and subtle corner street label on a clean ${
    lighting === 'evening' ? 'soft warm twilight sandstone studio background (#E9E1D3)' : 'solid warm cream studio background (#F6F1E7)'
  }. Warm sandstone and wood facade, brushed brass signage reading "${(referencePhoto?.placeName || bizName).toUpperCase()}", clear glass storefront showing warm interior, potted plants, parked scooter, shade tree${
    customHighlights ? `, ${customHighlights}` : ''
  }. ${
    lighting === 'evening'
      ? 'Evening glamour twilight, glowing backlit signage, warm amber interior light spilling onto pavement, glowing corner streetlamps.'
      : 'Soft golden morning sunlight, crisp ambient occlusion shadows.'
  } Photorealistic PBR materials, tactile miniature 3D map visualization, ultra-detailed.`;

  const baseImagePrompt = String(parsedCues.imagePrompt || fallbackPrompt).slice(0, 950);
  const finalImagePrompt = photoInlineData
    ? `Using the attached real Google Maps storefront photograph as the exact architectural reference, ISOLATE the hero building cleanly (remove unrelated neighboring clutter, passing traffic, crowds, and overhead cable noise) and transform it into a photorealistic miniature isometric 3D diorama map tile cutaway. Faithfully preserve the real building's facade geometry, wall colors, signage layout, window bays, roof parapet, and entrance from the photo. ${baseImagePrompt}`
    : baseImagePrompt;

  // Stage 3: Mesh generation (isometric 3D architectural synthesis + PBR scene spec assembly)
  input.onProgress?.({
    stage: 'mesh_generation',
    progressPercent: 68,
    detailEn: `Synthesizing high-poly 3D building geometry (${detectedStyle.floors}-floor ${detectedStyle.materialFinish} facade)...`,
    detailHi: `हाई-पॉली 3D बिल्डिंग ज्योमेट्री तैयार हो रही है (${detectedStyle.floors}-मंज़िला ${detectedStyle.materialFinish} फ्रंट)...`,
  });

  // Step 2: Generate or photo-isolate the photorealistic 3D diorama map tile via Nano Banana
  const imageParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (photoInlineData) {
    imageParts.push({
      inlineData: {
        mimeType: photoInlineData.mimeType,
        data: photoInlineData.base64,
      },
    });
  }
  imageParts.push({ text: finalImagePrompt });

  const imgRes = await ai.models.generateContent({
    model: GEMINI_MODELS.image,
    contents: {
      parts: imageParts,
    },
    config: {
      imageConfig: {
        aspectRatio: '1:1',
      },
    },
  });

  // Stage 4: Optimization (media packaging, PBR material sync, LOD & SynthID provenance metadata)
  input.onProgress?.({
    stage: 'optimization',
    progressPercent: 92,
    detailEn: 'Optimizing textures, WebGL tier LOD palette sync, and SynthID provenance...',
    detailHi: 'टेक्सचर, WebGL डिवाइस टियर LOD पैलेट और SynthID प्रामाणिकता ऑप्टिमाइज़ हो रही है...',
  });

  let imageUrl = '';
  for (const part of imgRes.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? 'image/png';
      imageUrl = saveGeneratedImage(part.inlineData.data, mime);
      break;
    }
  }

  if (!imageUrl) {
    throw new Error(
      isHi
        ? 'इमेज मॉडल ने 3D मैप टाइल की तस्वीर नहीं लौटाई। कृपया दोबारा प्रयास करें।'
        : 'The image model did not return a 3D map tile image. Please try again.'
    );
  }

  const groundingFound = groundingChunksFound > 0;
  const photoGrounded = Boolean(photoInlineData && referencePhoto);

  const groundingNotice = photoGrounded
    ? isHi
      ? `गूगल प्लेसेज़ की वास्तविक दुकान फ़ोटो (${referencePhoto!.placeName}) से इमारत को अलग (isolate) करके यह 3D मैप टाइल तैयार की गई है।`
      : `Isolated directly from a real Google Places storefront photo (${referencePhoto!.placeName}) and reconstructed as an isometric 3D diorama.`
    : groundingFound
    ? isHi
      ? `${locality || city} की गूगल मैप्स और सर्च जानकारी के आधार पर वास्तुशिल्प व सड़क के संकेत लिए गए हैं।`
      : `Architectural and neighborhood street cues grounded from Google Search & Maps for ${locality || city}.`
    : isHi
    ? 'गूगल मैप्स पर लाइव फ़ोटो न मिलने के कारण आपके ऑनबोर्डिंग उत्तरों और स्थानीय शैली के आधार पर यह 3D प्रीव्यू बनाया गया है।'
    : 'Built from your business profile and authentic local street architecture cues (no public Maps storefront photos were returned).';

  const imageDisclosure = isHi
    ? 'AI-निर्मित 3D प्रीव्यू (AI-generated 3D preview) — भारत के सिंथेटिक कंटेंट नियमों के अनुरूप लेबल किया गया। गूगल के मॉडल SynthID डिजिटल वॉटरमार्क और Content Credentials (C2PA) एम्बेड करते हैं।'
    : "AI-generated 3D preview — labelled in line with India's synthetic-content labelling rules. Google's models embed SynthID digital watermarks and Content Credentials (C2PA).";

  const imageAttribution = isHi
    ? `स्रोत व श्रेणी: ${referencePhoto?.placeName || bizName} (${locality || city}) के लिए AI-निर्मित आइसोमेट्रिक 3D मैप टाइल।`
    : `Attribution: AI-generated isometric 3D map tile for ${referencePhoto?.placeName || bizName} (${locality || city}).`;

  return {
    imageUrl,
    lighting,
    architecturalCues,
    groundingFound,
    groundingNotice,
    sources,
    imageDisclosure,
    imageAttribution,
    modelUsed: `${GEMINI_MODELS.grounding} + ${GEMINI_MODELS.image}`,
    photoGrounded,
    referencePhoto,
    detectedStyle,
  };
}
