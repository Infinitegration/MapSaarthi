export type Language = 'en' | 'hi';

export type WheelKey = 'found' | 'chosen' | 'contacted';

export type SpokeKey =
  | 'gbp'
  | 'seo'
  | 'aeo'
  | 'reviews'
  | 'website'
  | 'content'
  | 'whatsapp'
  | 'social';

export type TaskStatus = 'draft' | 'approved' | 'rejected';

export type AgentId =
  | 'gbp'
  | 'seo_aeo_geo'
  | 'whatsapp'
  | 'website'
  | 'content'
  | 'insights'
  | 'quick_draft';

export type ActionChannel = 'gbp' | 'whatsapp' | 'website' | 'instagram' | 'general';

export type RevenueBand =
  | 'under_1Cr'
  | '1Cr_10Cr'
  | '10Cr_100Cr'
  | 'above_100Cr'
  | 'under_50L'
  | '50L_2Cr'
  | '2Cr_10Cr'
  | '';

export type BusinessSegment = 'S1' | 'S2' | 'S3' | 'S4' | '';

export type RegistrationStatus = 'yes_gst' | 'yes_udyam' | 'yes_both' | 'no' | '';

export type OnboardingStatus = 'in_progress' | 'completed';

export type DashboardTab = 'home' | 'tasks' | 'personas' | 'learn' | 'governance' | 'about';

export interface AcademyActionTarget {
  spokeKey: SpokeKey;
  agentId: Exclude<AgentId, 'quick_draft'>;
  gbpMode?: 'post' | 'review_reply';
  festivalHint?: string;
}

export type SpokesMap = Record<SpokeKey, number>;

export function revenueBandToSegment(band: RevenueBand): BusinessSegment {
  switch (band) {
    case 'under_1Cr':
    case 'under_50L':
      return 'S1';
    case '1Cr_10Cr':
    case '50L_2Cr':
    case '2Cr_10Cr':
      return 'S2';
    case '10Cr_100Cr':
      return 'S3';
    case 'above_100Cr':
      return 'S4';
    default:
      return '';
  }
}

export interface UserProfile {
  uid: string;
  displayName: string;
  language: Language;
  demoMode: boolean;
  activeBusinessId?: string;
}

export interface BusinessProfile {
  id: string;
  ownerId: string;
  onboardingStatus?: OnboardingStatus;
  onboardingStep?: number;
  name: string;
  category: string;
  locality: string;
  city: string;
  isRegistered?: RegistrationStatus;
  registrationNumber?: string;
  revenueBand: RevenueBand;
  segment?: BusinessSegment;
  growthGoal12m?: string;
  hasWebsite?: boolean;
  websiteUrl?: string;
  gbpLinkOrName?: string;
  socialLinks?: string;
  runsAds?: boolean;
  adsDetails?: string;
  bestCustomers?: string;
  topCompetitors?: string;
  whatMakesUsSpecial?: string;
  contactChannels?: string[];
  weeklyMarketingTime?: string;
  brandToneWords?: string[];
  whatsappNumber?: string;
  brandVoice?: string;
  idealCustomer?: string;
  mainGoal?: string;
  // Weekly streak & published one-page site
  streakCount?: number;
  lastActiveWeek?: string;
  activeWeeks?: string[];
  publishedSiteId?: string;
}

export interface SpokeSubCheck {
  label: string;
  passed: boolean;
  reason: string;
}

export interface SpokeAuditDetail {
  bestCompetitorScore: number;
  subChecks: SpokeSubCheck[];
}

export interface TopFix {
  rank: number;
  spokeKey: SpokeKey;
  title: string;
  impactLabel: string;
  reason: string;
}

export interface CompetitorBenchmark {
  name: string;
  rathaScore: number;
  estimatedRating: number | null;
  estimatedReviewCount: number | null;
  profileCompleteness: string;
  grounded: boolean;
}

export interface GroundingSource {
  title: string;
  uri: string;
  sourceType: 'web' | 'maps';
}

export interface RathaCheckAuditPayload {
  groundingFound: boolean;
  groundingNotice: string;
  spokes: SpokesMap;
  spokeDetails: Partial<Record<SpokeKey, SpokeAuditDetail>>;
  topFixes: TopFix[];
  competitors: CompetitorBenchmark[];
  sources: GroundingSource[];
  modelUsed?: string;
}

export interface RathaScoreSnapshot {
  id: string;
  ownerId: string;
  businessId: string;
  periodLabel: string;
  isLatest: boolean;
  rathaScore: number;
  foundScore: number;
  chosenScore: number;
  contactedScore: number;
  spokes: SpokesMap;
  groundingFound?: boolean;
  groundingNotice?: string;
  spokeDetails?: Partial<Record<SpokeKey, SpokeAuditDetail>>;
  topFixes?: TopFix[];
  competitors?: CompetitorBenchmark[];
  sources?: GroundingSource[];
}

export interface WebsitePreviewData {
  businessName: string;
  category: string;
  locality: string;
  city: string;
  heroHeadline: string;
  heroSubheadline: string;
  ctaLabel: string;
  services: Array<{ name: string; description: string; priceNote?: string }>;
  reviewHighlights: Array<{ author: string; quote: string }>;
  faqs: Array<{ question: string; answer: string }>;
  hoursNote: string;
  addressNote: string;
  whatsappNumber: string;
  whatsappMessage: string;
  mapQuery: string;
}

export interface PublicSiteRecord {
  id: string;
  ownerId: string;
  businessId: string;
  language: Language;
  site: WebsitePreviewData;
}

export interface AgentTask {
  id: string;
  ownerId: string;
  businessId: string;
  status: TaskStatus;
  agentId?: AgentId;
  agentName: string;
  agentRole: string;
  spokeKey: SpokeKey;
  wheelKey: WheelKey;
  expectedLift?: number;
  actionChannel?: ActionChannel;
  title: string;
  reason: string;
  content: string;
  language: Language;
  faqJsonLd?: string;
  websitePreview?: WebsitePreviewData;
  shareableSiteId?: string;
  imageUrl?: string;
  imageDisclosure?: string;
  imageAttribution?: string;
  complianceNote?: string;
}

export interface CustomerPersona {
  id: string;
  ownerId: string;
  businessId: string;
  name: string;
  age?: number;
  ageRange: string;
  roleTag?: string;
  photoDescription?: string;
  neighbourhood: string;
  dayInLife?: string;
  summary: string;
  searches?: string[];
  goals: string;
  hesitations: string;
  channels?: string[];
  preferredChannel: string;
  sayThis?: string[];
  neverSayThis?: string[];
  evidence?: string;
  generatedByAi?: boolean;
}

export interface PersonaAskResponse {
  verdict: string;
  honestReaction: string;
  oneImprovement: string;
  improvedSnippet?: string;
  modelUsed?: string;
}

export type StorefrontLighting = 'daylight' | 'evening';

export interface StorefrontArchitecturalCues {
  signageText: string;
  facadeStyle: string;
  entranceLayout: string;
  streetElements: string;
  neighborhoodAtmosphere: string;
  lightingSummary: string;
}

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

export interface StorefrontTileResult {
  imageUrl: string;
  lighting: StorefrontLighting;
  architecturalCues: StorefrontArchitecturalCues;
  groundingFound: boolean;
  groundingNotice: string;
  sources: GroundingSource[];
  imageDisclosure: string;
  imageAttribution: string;
  modelUsed?: string;
  photoGrounded?: boolean;
  referencePhoto?: StorefrontReferencePhoto;
  detectedStyle?: DetectedBuildingStyle;
}

export type Building3DPipelineStageId =
  | 'fetching_photos'
  | 'nano_banana_isolation'
  | 'mesh_generation'
  | 'optimization';

export type Building3DStageStatus = 'pending' | 'active' | 'completed' | 'failed';

export interface Building3DStageProgress {
  id: Building3DPipelineStageId;
  labelEn: string;
  labelHi: string;
  status: Building3DStageStatus;
  detailEn: string;
  detailHi: string;
  startedAt?: number;
  completedAt?: number;
}

export interface Building3DJobSnapshot {
  jobId: string;
  businessName: string;
  lighting: StorefrontLighting;
  status: 'queued' | 'running' | 'completed' | 'failed';
  currentStage: Building3DPipelineStageId;
  progressPercent: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  stages: Building3DStageProgress[];
  result?: StorefrontTileResult;
  error?: string;
  errorCode?: string;
}

export interface StorefrontHotspot {
  id: 'signage' | 'entrance' | 'ambience' | 'whatsapp';
  spokeKey: SpokeKey;
  wheelKey: WheelKey;
  xPercent: number;
  yPercent: number;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  tipEn: string;
  tipHi: string;
}

export interface SpokeMeta {
  key: SpokeKey;
  wheel: WheelKey;
  angleDeg: number; // Clockwise from top (12 o'clock = -90deg in math coords)
}

export const WHEEL_COLORS: Record<
  WheelKey,
  {
    hex: string;
    softHex: string;
    borderClass: string;
    textClass: string;
    bgSoftClass: string;
    barClass: string;
  }
> = {
  found: {
    hex: '#0D665F',
    softHex: '#E6F4F1',
    borderClass: 'border-[#0D665F]/25',
    textClass: 'text-[#0D665F]',
    bgSoftClass: 'bg-[#E6F4F1]',
    barClass: 'bg-[#0D665F]',
  },
  chosen: {
    hex: '#A63824',
    softHex: '#FBECE8',
    borderClass: 'border-[#A63824]/25',
    textClass: 'text-[#A63824]',
    bgSoftClass: 'bg-[#FBECE8]',
    barClass: 'bg-[#A63824]',
  },
  contacted: {
    hex: '#3730A3',
    softHex: '#ECEBFF',
    borderClass: 'border-[#3730A3]/25',
    textClass: 'text-[#3730A3]',
    bgSoftClass: 'bg-[#ECEBFF]',
    barClass: 'bg-[#3730A3]',
  },
};

export const SPOKE_ORDER: SpokeMeta[] = [
  // Found wheel (top-right arc)
  { key: 'gbp', wheel: 'found', angleDeg: 0 },
  { key: 'seo', wheel: 'found', angleDeg: 45 },
  { key: 'aeo', wheel: 'found', angleDeg: 90 },
  // Chosen wheel (bottom arc)
  { key: 'reviews', wheel: 'chosen', angleDeg: 135 },
  { key: 'website', wheel: 'chosen', angleDeg: 180 },
  { key: 'content', wheel: 'chosen', angleDeg: 225 },
  // Contacted wheel (top-left arc)
  { key: 'whatsapp', wheel: 'contacted', angleDeg: 270 },
  { key: 'social', wheel: 'contacted', angleDeg: 315 },
];

export const WHEEL_SPOKES: Record<WheelKey, SpokeKey[]> = {
  found: ['gbp', 'seo', 'aeo'],
  chosen: ['reviews', 'website', 'content'],
  contacted: ['whatsapp', 'social'],
};

export function clampScore(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function computeWheelAndRathaScores(spokes: SpokesMap) {
  const clean: SpokesMap = {
    gbp: clampScore(spokes.gbp),
    seo: clampScore(spokes.seo),
    aeo: clampScore(spokes.aeo),
    reviews: clampScore(spokes.reviews),
    website: clampScore(spokes.website),
    content: clampScore(spokes.content),
    whatsapp: clampScore(spokes.whatsapp),
    social: clampScore(spokes.social),
  };

  const foundScore = Math.round((clean.gbp + clean.seo + clean.aeo) / 3);
  const chosenScore = Math.round((clean.reviews + clean.website + clean.content) / 3);
  const contactedScore = Math.round((clean.whatsapp + clean.social) / 2);
  const rathaScore = Math.round(
    (clean.gbp +
      clean.seo +
      clean.aeo +
      clean.reviews +
      clean.website +
      clean.content +
      clean.whatsapp +
      clean.social) /
      8
  );

  return { spokes: clean, rathaScore, foundScore, chosenScore, contactedScore };
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export function truncate(val: string | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}
