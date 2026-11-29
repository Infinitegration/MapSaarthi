import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ActionChannel,
  AgentId,
  AgentTask,
  BusinessProfile,
  BusinessSegment,
  CompetitorBenchmark,
  CustomerPersona,
  GroundingSource,
  Language,
  OnboardingStatus,
  PublicSiteRecord,
  RathaCheckAuditPayload,
  RathaScoreSnapshot,
  RegistrationStatus,
  RevenueBand,
  SpokeAuditDetail,
  SpokeKey,
  SpokesMap,
  TaskStatus,
  TopFix,
  UserProfile,
  WebsitePreviewData,
  WheelKey,
  computeWheelAndRathaScores,
  revenueBandToSegment,
  sanitizeId,
  truncate,
} from '../types/ratha';
import type { OnboardingDraftData } from '../components/OnboardingFlow';
import { recordActiveWeek } from '../utils/streak';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

/**
 * Ensures a persisted Firestore string satisfies both min-length and max-length constraints
 * defined in firestore.rules so short user inputs or terse AI fields never fail validation.
 */
function ensureMinLen(
  value: string | undefined | null,
  minLen: number,
  fallback: string,
  maxLen: number
): string {
  const cleaned = truncate(value ?? '', maxLen);
  if (cleaned.length >= minLen) return cleaned;
  return truncate(fallback, maxLen);
}

/**
 * Only persists imageUrl values that fit cleanly within Firestore's 400-char rule limit.
 * Never truncates base64 data: URIs (which would corrupt the stored image).
 */
function safePersistableImageUrl(url: string | undefined | null): string | null {
  const cleaned = (url ?? '').trim();
  if (!cleaned) return null;
  if (cleaned.startsWith('data:')) {
    return cleaned.length <= 400 ? cleaned : null;
  }
  return cleaned.length <= 400 ? cleaned : null;
}

// --- User Profile (Language & Demo Preference stored on user) ---

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  preferredLanguage: Language
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        displayName: data.displayName,
        language: data.language === 'hi' ? 'hi' : 'en',
        demoMode: Boolean(data.demoMode),
        activeBusinessId: data.activeBusinessId || '',
      };
    }

    const safeName = truncate(displayName || 'Business Owner', 120) || 'Business Owner';
    await setDoc(ref, {
      uid: sanitizeId(uid),
      displayName: safeName,
      language: preferredLanguage,
      demoMode: false,
      activeBusinessId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid,
      displayName: safeName,
      language: preferredLanguage,
      demoMode: false,
      activeBusinessId: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserLanguage(uid: string, language: Language): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      language,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserDemoMode(uid: string, demoMode: boolean): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      demoMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserActiveBusiness(uid: string, activeBusinessId: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activeBusinessId: sanitizeId(activeBusinessId),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Subscriptions (Only attach when authenticated!) ---

export function subscribeUserBusinesses(
  uid: string,
  onData: (businesses: BusinessProfile[]) => void
): Unsubscribe {
  const path = 'businesses';
  const q = query(collection(db, 'businesses'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items: BusinessProfile[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          onboardingStatus: (data.onboardingStatus as OnboardingStatus) || 'completed',
          onboardingStep: typeof data.onboardingStep === 'number' ? data.onboardingStep : 16,
          name: data.name || '',
          category: data.category || '',
          locality: data.locality || '',
          city: data.city || '',
          isRegistered: (data.isRegistered as RegistrationStatus) || '',
          registrationNumber: data.registrationNumber || '',
          revenueBand: (data.revenueBand as RevenueBand) || '',
          segment: (data.segment as BusinessSegment) || revenueBandToSegment((data.revenueBand as RevenueBand) || ''),
          growthGoal12m: data.growthGoal12m || data.mainGoal || '',
          hasWebsite: data.hasWebsite !== undefined ? Boolean(data.hasWebsite) : Boolean(data.websiteUrl),
          websiteUrl: data.websiteUrl || '',
          gbpLinkOrName: data.gbpLinkOrName || '',
          socialLinks: data.socialLinks || '',
          runsAds: Boolean(data.runsAds),
          adsDetails: data.adsDetails || '',
          bestCustomers: data.bestCustomers || data.idealCustomer || '',
          topCompetitors: data.topCompetitors || '',
          whatMakesUsSpecial: data.whatMakesUsSpecial || '',
          contactChannels: Array.isArray(data.contactChannels) ? data.contactChannels : [],
          weeklyMarketingTime: data.weeklyMarketingTime || '',
          brandToneWords: Array.isArray(data.brandToneWords) ? data.brandToneWords : [],
          whatsappNumber: data.whatsappNumber || '',
          brandVoice: data.brandVoice || '',
          idealCustomer: data.idealCustomer || '',
          mainGoal: data.mainGoal || '',
          streakCount: typeof data.streakCount === 'number' ? data.streakCount : 0,
          lastActiveWeek: typeof data.lastActiveWeek === 'string' ? data.lastActiveWeek : '',
          activeWeeks: Array.isArray(data.activeWeeks) ? data.activeWeeks : [],
          publishedSiteId: typeof data.publishedSiteId === 'string' ? data.publishedSiteId : '',
        };
      });
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

function mapScoreDoc(id: string, data: Record<string, unknown>): RathaScoreSnapshot {
  return {
    id,
    ownerId: String(data.ownerId || ''),
    businessId: String(data.businessId || ''),
    periodLabel: String(data.periodLabel || ''),
    isLatest: Boolean(data.isLatest),
    rathaScore: Number(data.rathaScore || 0),
    foundScore: Number(data.foundScore || 0),
    chosenScore: Number(data.chosenScore || 0),
    contactedScore: Number(data.contactedScore || 0),
    spokes: data.spokes as SpokesMap,
    groundingFound: typeof data.groundingFound === 'boolean' ? data.groundingFound : undefined,
    groundingNotice: typeof data.groundingNotice === 'string' ? data.groundingNotice : undefined,
    spokeDetails:
      data.spokeDetails && typeof data.spokeDetails === 'object'
        ? (data.spokeDetails as Partial<Record<SpokeKey, SpokeAuditDetail>>)
        : undefined,
    topFixes: Array.isArray(data.topFixes) ? (data.topFixes as TopFix[]) : undefined,
    competitors: Array.isArray(data.competitors)
      ? (data.competitors as CompetitorBenchmark[])
      : undefined,
    sources: Array.isArray(data.sources) ? (data.sources as GroundingSource[]) : undefined,
  };
}

export function subscribeBusinessScores(
  uid: string,
  businessId: string,
  onData: (scores: RathaScoreSnapshot[]) => void
): Unsubscribe {
  const path = `businesses/${businessId}/scores`;
  const q = query(
    collection(db, 'businesses', businessId, 'scores'),
    where('ownerId', '==', uid),
    where('businessId', '==', businessId),
    orderBy('createdAt', 'desc')
  );
  let fallbackUnsub: Unsubscribe | null = null;
  const mainUnsub = onSnapshot(
    q,
    (snap) => {
      const items: RathaScoreSnapshot[] = snap.docs.map((d) =>
        mapScoreDoc(d.id, d.data() as Record<string, unknown>)
      );
      onData(items);
    },
    (error) => {
      // Fallback query without composite orderBy if index is building
      if (error instanceof Error && error.message.includes('index')) {
        const fallbackQ = query(
          collection(db, 'businesses', businessId, 'scores'),
          where('ownerId', '==', uid),
          where('businessId', '==', businessId)
        );
        fallbackUnsub = onSnapshot(
          fallbackQ,
          (snap) => {
            const items = snap.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                const created = raw.createdAt as { seconds?: number } | undefined;
                return {
                  sortSec: typeof created?.seconds === 'number' ? created.seconds : 0,
                  doc: mapScoreDoc(d.id, raw),
                };
              })
              .sort((a, b) => Number(b.doc.isLatest) - Number(a.doc.isLatest) || b.sortSec - a.sortSec)
              .map((x) => x.doc);
            onData(items);
          },
          (fallbackErr) => handleFirestoreError(fallbackErr, OperationType.LIST, path)
        );
        return;
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
  return () => {
    mainUnsub();
    fallbackUnsub?.();
  };
}

export function subscribeBusinessTasks(
  uid: string,
  businessId: string,
  onData: (tasks: AgentTask[]) => void
): Unsubscribe {
  const path = `businesses/${businessId}/tasks`;
  const q = query(
    collection(db, 'businesses', businessId, 'tasks'),
    where('ownerId', '==', uid),
    where('businessId', '==', businessId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: AgentTask[] = snap.docs
        .map((d) => {
          const data = d.data();
          const createdSec =
            data.createdAt && typeof data.createdAt.seconds === 'number'
              ? data.createdAt.seconds
              : 0;
          return {
            _sort: createdSec,
            task: {
              id: d.id,
              ownerId: data.ownerId,
              businessId: data.businessId,
              status: data.status as TaskStatus,
              agentId: (data.agentId as AgentId) || undefined,
              agentName: data.agentName,
              agentRole: data.agentRole,
              spokeKey: data.spokeKey as SpokeKey,
              wheelKey: data.wheelKey as WheelKey,
              expectedLift: typeof data.expectedLift === 'number' ? data.expectedLift : 4,
              actionChannel: (data.actionChannel as ActionChannel) || undefined,
              title: data.title,
              reason: data.reason,
              content: data.content,
              language: data.language === 'hi' ? 'hi' : 'en',
              faqJsonLd: typeof data.faqJsonLd === 'string' ? data.faqJsonLd : undefined,
              websitePreview:
                data.websitePreview && typeof data.websitePreview === 'object'
                  ? (data.websitePreview as WebsitePreviewData)
                  : undefined,
              shareableSiteId:
                typeof data.shareableSiteId === 'string' ? data.shareableSiteId : undefined,
              imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
              imageDisclosure:
                typeof data.imageDisclosure === 'string' ? data.imageDisclosure : undefined,
              imageAttribution:
                typeof data.imageAttribution === 'string' ? data.imageAttribution : undefined,
              complianceNote:
                typeof data.complianceNote === 'string' ? data.complianceNote : undefined,
            } as AgentTask,
          };
        })
        .sort((a, b) => b._sort - a._sort)
        .map((x) => x.task);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeBusinessPersonas(
  uid: string,
  businessId: string,
  onData: (personas: CustomerPersona[]) => void
): Unsubscribe {
  const path = `businesses/${businessId}/personas`;
  const q = query(
    collection(db, 'businesses', businessId, 'personas'),
    where('ownerId', '==', uid),
    where('businessId', '==', businessId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: CustomerPersona[] = snap.docs
        .map((d) => {
          const data = d.data();
          const createdSec =
            data.createdAt && typeof data.createdAt.seconds === 'number'
              ? data.createdAt.seconds
              : 0;
          return {
            _sort: createdSec,
            persona: {
              id: d.id,
              ownerId: data.ownerId,
              businessId: data.businessId,
              name: data.name,
              age: typeof data.age === 'number' ? data.age : undefined,
              ageRange: data.ageRange,
              roleTag: typeof data.roleTag === 'string' ? data.roleTag : undefined,
              photoDescription:
                typeof data.photoDescription === 'string' ? data.photoDescription : undefined,
              neighbourhood: data.neighbourhood || '',
              dayInLife: typeof data.dayInLife === 'string' ? data.dayInLife : undefined,
              summary: data.summary,
              searches: Array.isArray(data.searches) ? (data.searches as string[]) : undefined,
              goals: data.goals,
              hesitations: data.hesitations,
              channels: Array.isArray(data.channels) ? (data.channels as string[]) : undefined,
              preferredChannel: data.preferredChannel,
              sayThis: Array.isArray(data.sayThis) ? (data.sayThis as string[]) : undefined,
              neverSayThis: Array.isArray(data.neverSayThis)
                ? (data.neverSayThis as string[])
                : undefined,
              evidence: typeof data.evidence === 'string' ? data.evidence : undefined,
              generatedByAi: Boolean(data.generatedByAi),
            } as CustomerPersona,
          };
        })
        .sort((a, b) => a._sort - b._sort)
        .map((x) => x.persona);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

// --- Writes (Strictly matching firebase-blueprint.json & firestore.rules) ---

export interface CreateBusinessWithCheckInput {
  ownerId: string;
  name: string;
  category: string;
  locality: string;
  city: string;
  revenueBand: RevenueBand;
  whatsappNumber?: string;
  websiteUrl?: string;
  brandVoice?: string;
  whatMakesUsSpecial?: string;
  idealCustomer?: string;
  mainGoal?: string;
  spokes: SpokesMap;
  periodLabel: string;
  language: Language;
  starterTasks?: Array<{
    agentName: string;
    agentRole: string;
    spokeKey: SpokeKey;
    wheelKey: WheelKey;
    title: string;
    reason: string;
    content: string;
  }>;
  starterPersonas?: Array<{
    name: string;
    ageRange: string;
    neighbourhood: string;
    summary: string;
    goals: string;
    hesitations: string;
    preferredChannel: string;
  }>;
}

export async function createBusinessWithInitialRatha(
  input: CreateBusinessWithCheckInput
): Promise<string> {
  const businessId = makeDocId('biz');
  const bizPath = `businesses/${businessId}`;

  try {
    // 1. Create parent business first so Master Gate exists() succeeds for subcollections
    await setDoc(doc(db, 'businesses', businessId), {
      ownerId: sanitizeId(input.ownerId),
      name: truncate(input.name, 120),
      category: truncate(input.category, 60),
      locality: truncate(input.locality, 100),
      city: truncate(input.city, 80),
      revenueBand: input.revenueBand,
      whatsappNumber: truncate(input.whatsappNumber, 24),
      websiteUrl: truncate(input.websiteUrl, 240),
      brandVoice: truncate(input.brandVoice, 240),
      whatMakesUsSpecial: truncate(input.whatMakesUsSpecial, 400),
      idealCustomer: truncate(input.idealCustomer, 400),
      mainGoal: truncate(input.mainGoal, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2. Write initial score snapshot, starter draft tasks, and starter personas in a batch
    const batch = writeBatch(db);
    const calc = computeWheelAndRathaScores(input.spokes);
    const scoreId = makeDocId('score');

    batch.set(doc(db, 'businesses', businessId, 'scores', scoreId), {
      ownerId: sanitizeId(input.ownerId),
      businessId,
      periodLabel: truncate(input.periodLabel, 40),
      isLatest: true,
      rathaScore: calc.rathaScore,
      foundScore: calc.foundScore,
      chosenScore: calc.chosenScore,
      contactedScore: calc.contactedScore,
      spokes: calc.spokes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const task of input.starterTasks ?? []) {
      const taskId = makeDocId('task');
      batch.set(doc(db, 'businesses', businessId, 'tasks', taskId), {
        ownerId: sanitizeId(input.ownerId),
        businessId,
        status: 'draft',
        agentName: truncate(task.agentName, 80) || 'MapSaarthi Agent',
        agentRole: truncate(task.agentRole, 100) || 'Digital Growth Helper',
        spokeKey: task.spokeKey,
        wheelKey: task.wheelKey,
        title: truncate(task.title, 160) || 'Weekly local growth draft',
        reason: truncate(task.reason, 400) || 'Helps lift your Digital Ratha score this week.',
        content: truncate(task.content, 4500) || 'Draft ready for your review and approval.',
        language: input.language,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const persona of input.starterPersonas ?? []) {
      const personaId = makeDocId('persona');
      batch.set(doc(db, 'businesses', businessId, 'personas', personaId), {
        ownerId: sanitizeId(input.ownerId),
        businessId,
        name: truncate(persona.name, 100) || 'Local Customer',
        ageRange: truncate(persona.ageRange, 40) || '25–45',
        neighbourhood: truncate(persona.neighbourhood, 100),
        summary: truncate(persona.summary, 400) || 'Nearby customer searching on mobile.',
        goals: truncate(persona.goals, 380) || 'Trustworthy local service with clear timings.',
        hesitations: truncate(persona.hesitations, 380) || 'Unclear pricing or long waiting time.',
        preferredChannel: truncate(persona.preferredChannel, 60) || 'WhatsApp',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    await updateUserActiveBusiness(input.ownerId, businessId);
    return businessId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, bizPath);
  }
}

export async function recordNewScoreSnapshot(
  ownerId: string,
  businessId: string,
  spokes: SpokesMap,
  periodLabel: string,
  previousLatestId?: string
): Promise<void> {
  const scoreId = makeDocId('score');
  const path = `businesses/${businessId}/scores/${scoreId}`;
  try {
    const batch = writeBatch(db);
    if (previousLatestId) {
      batch.update(doc(db, 'businesses', businessId, 'scores', previousLatestId), {
        isLatest: false,
        updatedAt: serverTimestamp(),
      });
    }
    const calc = computeWheelAndRathaScores(spokes);
    batch.set(doc(db, 'businesses', businessId, 'scores', scoreId), {
      ownerId: sanitizeId(ownerId),
      businessId: sanitizeId(businessId),
      periodLabel: ensureMinLen(periodLabel, 2, 'Current', 40),
      isLatest: true,
      rathaScore: calc.rathaScore,
      foundScore: calc.foundScore,
      chosenScore: calc.chosenScore,
      contactedScore: calc.contactedScore,
      spokes: calc.spokes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function sanitizeWebsitePreview(site: WebsitePreviewData): WebsitePreviewData {
  return {
    businessName: ensureMinLen(site.businessName, 1, 'Local Business', 120),
    category: truncate(site.category, 60),
    locality: truncate(site.locality, 100),
    city: truncate(site.city, 80),
    heroHeadline: ensureMinLen(site.heroHeadline, 2, 'Welcome', 180),
    heroSubheadline: ensureMinLen(site.heroSubheadline, 2, 'Trusted local service', 320),
    ctaLabel: ensureMinLen(site.ctaLabel, 1, 'WhatsApp', 60),
    services: (site.services || []).slice(0, 8).map((s) => ({
      name: truncate(s.name, 80),
      description: truncate(s.description, 200),
      priceNote: truncate(s.priceNote, 60),
    })),
    reviewHighlights: (site.reviewHighlights || []).slice(0, 6).map((r) => ({
      author: truncate(r.author, 80),
      quote: truncate(r.quote, 240),
    })),
    faqs: (site.faqs || []).slice(0, 8).map((f) => ({
      question: truncate(f.question, 140),
      answer: truncate(f.answer, 260),
    })),
    hoursNote: truncate(site.hoursNote, 160),
    addressNote: truncate(site.addressNote, 240),
    whatsappNumber: truncate(site.whatsappNumber, 24),
    whatsappMessage: truncate(site.whatsappMessage, 240),
    mapQuery: truncate(site.mapQuery, 200),
  };
}

export async function createDraftTask(
  ownerId: string,
  businessId: string,
  task: {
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
    imageUrl?: string;
    imageDisclosure?: string;
    imageAttribution?: string;
    complianceNote?: string;
  }
): Promise<string> {
  const taskId = makeDocId('task');
  const path = `businesses/${businessId}/tasks/${taskId}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: sanitizeId(ownerId),
      businessId: sanitizeId(businessId),
      status: 'draft',
      agentName: ensureMinLen(task.agentName, 2, 'AI Agent', 80),
      agentRole: ensureMinLen(task.agentRole, 2, 'Assistant', 100),
      spokeKey: task.spokeKey,
      wheelKey: task.wheelKey,
      title: ensureMinLen(task.title, 3, 'New Draft', 160),
      reason: ensureMinLen(task.reason, 5, 'Suggested action to grow your Digital Ratha score.', 400),
      content: ensureMinLen(task.content, 5, 'Draft content ready for review.', 4500),
      language: task.language,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (task.agentId) payload.agentId = task.agentId;
    if (typeof task.expectedLift === 'number') {
      payload.expectedLift = Math.max(0, Math.min(25, Math.round(task.expectedLift)));
    }
    if (task.actionChannel) payload.actionChannel = task.actionChannel;
    if (task.faqJsonLd) payload.faqJsonLd = truncate(task.faqJsonLd, 8000);
    if (task.websitePreview) payload.websitePreview = sanitizeWebsitePreview(task.websitePreview);
    const safeImgUrl = safePersistableImageUrl(task.imageUrl);
    if (safeImgUrl) payload.imageUrl = safeImgUrl;
    if (task.imageDisclosure) payload.imageDisclosure = truncate(task.imageDisclosure, 400);
    if (task.imageAttribution) payload.imageAttribution = truncate(task.imageAttribution, 240);
    if (task.complianceNote) payload.complianceNote = truncate(task.complianceNote, 320);

    await setDoc(doc(db, 'businesses', businessId, 'tasks', taskId), payload);
    return taskId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDraftTaskContent(
  businessId: string,
  taskId: string,
  content: string
): Promise<void> {
  const path = `businesses/${businessId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId, 'tasks', taskId), {
      content: ensureMinLen(content, 5, 'Updated draft content.', 4500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function decideTaskStatus(
  businessId: string,
  taskId: string,
  status: 'approved' | 'rejected',
  editedContent?: string
): Promise<void> {
  const path = `businesses/${businessId}/tasks/${taskId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (editedContent !== undefined) {
      payload.content = ensureMinLen(editedContent, 5, 'Updated draft content.', 4500);
    }
    await updateDoc(doc(db, 'businesses', businessId, 'tasks', taskId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function approveTaskWithEffects(input: {
  ownerId: string;
  business: BusinessProfile;
  task: AgentTask;
  latestScore?: RathaScoreSnapshot | null;
  editedContent?: string;
}): Promise<{ shareableSiteId?: string }> {
  const { ownerId, business, task, latestScore, editedContent } = input;
  const path = `businesses/${business.id}/tasks/${task.id}`;
  try {
    const batch = writeBatch(db);
    let shareableSiteId: string | undefined;

    // 1. If Website Agent task, publish the approved one-page preview to /publicSites/{siteId}
    if (task.websitePreview) {
      shareableSiteId = makeDocId('site');
      batch.set(doc(db, 'publicSites', shareableSiteId), {
        ownerId: sanitizeId(ownerId),
        businessId: sanitizeId(business.id),
        language: task.language,
        site: sanitizeWebsitePreview(task.websitePreview),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 2. Mark task approved (plus any inline edit & shareableSiteId)
    const taskUpdate: Record<string, unknown> = {
      status: 'approved',
      updatedAt: serverTimestamp(),
    };
    if (editedContent !== undefined) {
      taskUpdate.content = ensureMinLen(editedContent, 5, task.content || 'Approved draft content.', 4500);
    }
    if (shareableSiteId) {
      taskUpdate.shareableSiteId = shareableSiteId;
    }
    batch.update(doc(db, 'businesses', business.id, 'tasks', task.id), taskUpdate);

    // 3. Raise the target spoke score by expectedLift on the latest Ratha score snapshot
    const lift = Math.max(0, Math.min(25, Math.round(task.expectedLift ?? 4)));
    if (latestScore && lift > 0) {
      const nextSpokes: SpokesMap = {
        ...latestScore.spokes,
        [task.spokeKey]: Math.min(100, (latestScore.spokes[task.spokeKey] ?? 0) + lift),
      };
      const calc = computeWheelAndRathaScores(nextSpokes);
      batch.update(doc(db, 'businesses', business.id, 'scores', latestScore.id), {
        spokes: calc.spokes,
        rathaScore: calc.rathaScore,
        foundScore: calc.foundScore,
        chosenScore: calc.chosenScore,
        contactedScore: calc.contactedScore,
        updatedAt: serverTimestamp(),
      });
    }

    // 4. Record active week for Weekly Streak (and publishedSiteId if Website Agent)
    const nextStreak = recordActiveWeek(business.activeWeeks || []);
    const bizUpdate: Record<string, unknown> = {
      streakCount: nextStreak.streakCount,
      lastActiveWeek: nextStreak.lastActiveWeek,
      activeWeeks: nextStreak.activeWeeks,
      updatedAt: serverTimestamp(),
    };
    if (shareableSiteId) {
      bizUpdate.publishedSiteId = shareableSiteId;
    }
    batch.update(doc(db, 'businesses', business.id), bizUpdate);

    await batch.commit();
    return { shareableSiteId };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getPublicSiteById(siteId: string): Promise<PublicSiteRecord | null> {
  const cleanId = sanitizeId(siteId);
  if (!cleanId) return null;
  const path = `publicSites/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'publicSites', cleanId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      ownerId: String(data.ownerId || ''),
      businessId: String(data.businessId || ''),
      language: data.language === 'hi' ? 'hi' : 'en',
      site: data.site as WebsitePreviewData,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface CreatePersonaPayload {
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

function buildPersonaFirestoreDoc(
  ownerId: string,
  businessId: string,
  persona: CreatePersonaPayload
): Record<string, unknown> {
  const cleanChannels = (persona.channels || [])
    .map((c) => truncate(c, 60))
    .filter(Boolean)
    .slice(0, 8);
  const cleanSearches = (persona.searches || [])
    .map((s) => truncate(s, 160))
    .filter(Boolean)
    .slice(0, 6);
  const cleanSayThis = (persona.sayThis || [])
    .map((s) => truncate(s, 220))
    .filter(Boolean)
    .slice(0, 5);
  const cleanNeverSayThis = (persona.neverSayThis || [])
    .map((s) => truncate(s, 220))
    .filter(Boolean)
    .slice(0, 5);

  const preferredChannel = ensureMinLen(
    persona.preferredChannel || cleanChannels.join(' + '),
    2,
    'WhatsApp',
    100
  );

  const payload: Record<string, unknown> = {
    ownerId: sanitizeId(ownerId),
    businessId: sanitizeId(businessId),
    name: ensureMinLen(persona.name, 2, 'Local Customer', 100),
    ageRange: ensureMinLen(persona.ageRange, 1, '25–45', 40),
    neighbourhood: truncate(persona.neighbourhood, 100),
    summary: ensureMinLen(persona.summary || persona.dayInLife, 2, 'Local customer', 400),
    goals: ensureMinLen(persona.goals, 3, 'Reliable local service', 400),
    hesitations: ensureMinLen(persona.hesitations, 3, 'Unclear pricing or timing', 400),
    preferredChannel,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (typeof persona.age === 'number' && Number.isFinite(persona.age)) {
    payload.age = Math.max(10, Math.min(100, Math.round(persona.age)));
  }
  if (persona.roleTag) payload.roleTag = truncate(persona.roleTag, 100);
  if (persona.photoDescription) payload.photoDescription = truncate(persona.photoDescription, 280);
  if (persona.dayInLife) payload.dayInLife = truncate(persona.dayInLife, 600);
  if (cleanSearches.length > 0) payload.searches = cleanSearches;
  if (cleanChannels.length > 0) payload.channels = cleanChannels;
  if (cleanSayThis.length > 0) payload.sayThis = cleanSayThis;
  if (cleanNeverSayThis.length > 0) payload.neverSayThis = cleanNeverSayThis;
  if (persona.evidence) payload.evidence = truncate(persona.evidence, 500);
  if (typeof persona.generatedByAi === 'boolean') payload.generatedByAi = persona.generatedByAi;

  return payload;
}

export async function createCustomerPersona(
  ownerId: string,
  businessId: string,
  persona: CreatePersonaPayload
): Promise<string> {
  const personaId = makeDocId('persona');
  const path = `businesses/${businessId}/personas/${personaId}`;
  try {
    await setDoc(
      doc(db, 'businesses', businessId, 'personas', personaId),
      buildPersonaFirestoreDoc(ownerId, businessId, persona)
    );
    return personaId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function replaceGeneratedPersonas(
  ownerId: string,
  businessId: string,
  deletePersonaIds: string[],
  newPersonas: CreatePersonaPayload[]
): Promise<void> {
  const path = `businesses/${businessId}/personas`;
  try {
    const batch = writeBatch(db);
    for (const oldId of deletePersonaIds) {
      if (oldId) {
        batch.delete(doc(db, 'businesses', businessId, 'personas', oldId));
      }
    }
    for (let i = 0; i < newPersonas.slice(0, 3).length; i++) {
      const p = newPersonas[i];
      const personaId = makeDocId(`persona_${i + 1}`);
      batch.set(
        doc(db, 'businesses', businessId, 'personas', personaId),
        buildPersonaFirestoreDoc(ownerId, businessId, { ...p, generatedByAi: true })
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Incremental 16-Question Onboarding Persistence & Resume ---

function sanitizeOnboardingPatch(patch: Partial<OnboardingDraftData>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (patch.name !== undefined) out.name = truncate(patch.name, 120);
  if (patch.category !== undefined) out.category = truncate(patch.category, 60);
  if (patch.locality !== undefined) out.locality = truncate(patch.locality, 100);
  if (patch.city !== undefined) out.city = truncate(patch.city, 80);
  if (patch.isRegistered !== undefined) out.isRegistered = patch.isRegistered;
  if (patch.registrationNumber !== undefined) {
    out.registrationNumber = truncate(patch.registrationNumber, 40);
  }
  if (patch.revenueBand !== undefined) {
    out.revenueBand = patch.revenueBand;
    out.segment = patch.segment ?? revenueBandToSegment(patch.revenueBand);
  } else if (patch.segment !== undefined) {
    out.segment = patch.segment;
  }
  if (patch.growthGoal12m !== undefined) {
    out.growthGoal12m = truncate(patch.growthGoal12m, 400);
    out.mainGoal = truncate(patch.growthGoal12m, 300);
  }
  if (patch.hasWebsite !== undefined) out.hasWebsite = Boolean(patch.hasWebsite);
  if (patch.websiteUrl !== undefined) out.websiteUrl = truncate(patch.websiteUrl, 240);
  if (patch.gbpLinkOrName !== undefined) out.gbpLinkOrName = truncate(patch.gbpLinkOrName, 240);
  if (patch.socialLinks !== undefined) out.socialLinks = truncate(patch.socialLinks, 400);
  if (patch.runsAds !== undefined) out.runsAds = Boolean(patch.runsAds);
  if (patch.adsDetails !== undefined) out.adsDetails = truncate(patch.adsDetails, 300);
  if (patch.bestCustomers !== undefined) {
    out.bestCustomers = truncate(patch.bestCustomers, 400);
    out.idealCustomer = truncate(patch.bestCustomers, 400);
  }
  if (patch.topCompetitors !== undefined) {
    out.topCompetitors = truncate(patch.topCompetitors, 300);
  }
  if (patch.whatMakesUsSpecial !== undefined) {
    out.whatMakesUsSpecial = truncate(patch.whatMakesUsSpecial, 400);
  }
  if (patch.contactChannels !== undefined) {
    out.contactChannels = patch.contactChannels
      .map((c) => truncate(c, 60))
      .filter(Boolean)
      .slice(0, 8);
  }
  if (patch.weeklyMarketingTime !== undefined) {
    out.weeklyMarketingTime = truncate(patch.weeklyMarketingTime, 80);
  }
  if (patch.brandToneWords !== undefined) {
    const cleanWords = patch.brandToneWords
      .map((w) => truncate(w, 60))
      .filter(Boolean)
      .slice(0, 3);
    out.brandToneWords = cleanWords;
    out.brandVoice = truncate(cleanWords.join(', '), 240);
  }
  return out;
}

export async function saveOnboardingStep(
  ownerId: string,
  existingBusinessId: string | null,
  patch: Partial<OnboardingDraftData>,
  nextStep: number
): Promise<string> {
  const safeStep = Math.max(0, Math.min(16, Math.round(nextStep)));
  const cleanPatch = sanitizeOnboardingPatch(patch);

  if (!existingBusinessId) {
    const businessId = makeDocId('biz');
    const path = `businesses/${businessId}`;
    try {
      await setDoc(doc(db, 'businesses', businessId), {
        ownerId: sanitizeId(ownerId),
        onboardingStatus: 'in_progress',
        onboardingStep: safeStep,
        name: '',
        category: '',
        locality: '',
        city: '',
        isRegistered: '',
        registrationNumber: '',
        revenueBand: '',
        segment: '',
        growthGoal12m: '',
        hasWebsite: true,
        websiteUrl: '',
        gbpLinkOrName: '',
        socialLinks: '',
        runsAds: false,
        adsDetails: '',
        bestCustomers: '',
        topCompetitors: '',
        whatMakesUsSpecial: '',
        contactChannels: [],
        weeklyMarketingTime: '',
        brandToneWords: [],
        whatsappNumber: '',
        brandVoice: '',
        idealCustomer: '',
        mainGoal: '',
        ...cleanPatch,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateUserActiveBusiness(ownerId, businessId);
      return businessId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const path = `businesses/${existingBusinessId}`;
  try {
    await updateDoc(doc(db, 'businesses', existingBusinessId), {
      ...cleanPatch,
      onboardingStatus: 'in_progress',
      onboardingStep: safeStep,
      updatedAt: serverTimestamp(),
    });
    return existingBusinessId;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function estimateSpokesFromOnboarding(data: OnboardingDraftData): SpokesMap {
  const hasGbp = Boolean(data.gbpLinkOrName.trim());
  const hasWeb = data.hasWebsite && Boolean(data.websiteUrl.trim());
  const hasSocial = Boolean(data.socialLinks.trim());
  const usesWhatsapp = data.contactChannels.includes('whatsapp');
  const hasEdge = Boolean(data.whatMakesUsSpecial.trim());
  const hasTone = data.brandToneWords.length >= 2;

  return {
    gbp: hasGbp ? 62 : 28,
    seo: hasWeb ? 46 : 20,
    aeo: hasWeb && hasEdge ? 34 : 18,
    reviews: hasGbp ? 55 : 30,
    website: hasWeb ? 58 : 12,
    content: hasSocial && hasTone ? 48 : 26,
    whatsapp: usesWhatsapp ? 70 : 38,
    social: hasSocial ? 54 : 24,
  };
}

export async function completeOnboardingAndSeedRatha(
  ownerId: string,
  existingBusinessId: string | null,
  data: OnboardingDraftData,
  language: Language,
  skipInitialScore = false
): Promise<string> {
  const cleanAll = sanitizeOnboardingPatch(data);
  const displayName = truncate(data.name || (language === 'hi' ? 'मेरा बिज़नेस' : 'My Business'), 120);
  const displayCategory = truncate(data.category || (language === 'hi' ? 'लोकल बिज़नेस' : 'Local Business'), 60);
  const displayLocality = truncate(data.locality || (language === 'hi' ? 'मेरा इलाका' : 'Local Area'), 100);
  const displayCity = truncate(data.city || (language === 'hi' ? 'भारत' : 'India'), 80);

  let businessId = existingBusinessId;
  if (!businessId) {
    businessId = await saveOnboardingStep(ownerId, null, data, 16);
  }

  const bizPath = `businesses/${businessId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId), {
      ...cleanAll,
      name: displayName,
      category: displayCategory,
      locality: displayLocality,
      city: displayCity,
      onboardingStatus: 'completed',
      onboardingStep: 16,
      updatedAt: serverTimestamp(),
    });

    const batch = writeBatch(db);
    if (!skipInitialScore) {
      const calc = computeWheelAndRathaScores(estimateSpokesFromOnboarding(data));
      const scoreId = makeDocId('score');
      const nowLabel = new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
        month: 'short',
        year: 'numeric',
      });

      batch.set(doc(db, 'businesses', businessId, 'scores', scoreId), {
        ownerId: sanitizeId(ownerId),
        businessId,
        periodLabel: truncate(nowLabel, 40),
        isLatest: true,
        rathaScore: calc.rathaScore,
        foundScore: calc.foundScore,
        chosenScore: calc.chosenScore,
        contactedScore: calc.contactedScore,
        spokes: calc.spokes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Starter Draft Task 1 (Found / GBP)
    const task1Id = makeDocId('task');
    batch.set(doc(db, 'businesses', businessId, 'tasks', task1Id), {
      ownerId: sanitizeId(ownerId),
      businessId,
      status: 'draft',
      agentName: language === 'hi' ? 'खोज' : 'Khoj',
      agentRole: language === 'hi' ? 'गूगल प्रोफ़ाइल सहायक' : 'Google Profile Helper',
      spokeKey: 'gbp',
      wheelKey: 'found',
      title: truncate(
        language === 'hi'
          ? `${displayName} के लिए पहला गूगल अपडेट`
          : `First Google Business update for ${displayName}`,
        160
      ),
      reason: truncate(
        language === 'hi'
          ? 'सही समय और ख़ासियत लिखने से आस-पास के ग्राहक गूगल मैप्स पर आपको जल्दी चुनते हैं।'
          : 'A warm local update with your locality and edge helps nearby customers find you on Maps.',
        400
      ),
      content: truncate(
        language === 'hi'
          ? `नमस्ते ${displayLocality}, ${displayCity}! ${displayName} में आपका स्वागत है। ${data.whatMakesUsSpecial || 'हमारी विश्वसनीय सेवा के लिए आज ही संपर्क करें।'}`
          : `Namaste ${displayLocality}, ${displayCity}! Welcome to ${displayName}. ${data.whatMakesUsSpecial || 'Visit or message us today for friendly, reliable local service.'}`,
        2000
      ),
      language,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Starter Draft Task 2 (Contacted / WhatsApp)
    const task2Id = makeDocId('task');
    batch.set(doc(db, 'businesses', businessId, 'tasks', task2Id), {
      ownerId: sanitizeId(ownerId),
      businessId,
      status: 'draft',
      agentName: language === 'hi' ? 'सेतु' : 'Setu',
      agentRole: language === 'hi' ? 'व्हाट्सएप सहायक' : 'WhatsApp Helper',
      spokeKey: 'whatsapp',
      wheelKey: 'contacted',
      title: truncate(
        language === 'hi'
          ? 'नए ग्राहकों के लिए स्वागत व्हाट्सएप संदेश'
          : 'Warm WhatsApp greeting for new enquiries',
        160
      ),
      reason: truncate(
        language === 'hi'
          ? 'तेज़ और आत्मीय जवाब से पहली बार संदेश भेजने वाले ग्राहक तुरंत भरोसा करते हैं।'
          : 'A clear, friendly first WhatsApp reply turns enquiries into bookings faster.',
        400
      ),
      content: truncate(
        language === 'hi'
          ? `नमस्ते जी! ${displayName} (${displayLocality}) से संपर्क करने के लिए धन्यवाद। कृपया बताएँ हम आज आपकी कैसे मदद कर सकते हैं?`
          : `Namaste! Thank you for messaging ${displayName} in ${displayLocality}. How can we help you today?`,
        2000
      ),
      language,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Starter Customer Persona from Q11
    if (data.bestCustomers.trim().length >= 3) {
      const personaId = makeDocId('persona');
      batch.set(doc(db, 'businesses', businessId, 'personas', personaId), {
        ownerId: sanitizeId(ownerId),
        businessId,
        name: ensureMinLen(
          language === 'hi' ? `${displayLocality} के मुख्य ग्राहक` : `Core ${displayLocality} Customer`,
          2,
          'Local Customer',
          100
        ),
        ageRange: '25–55',
        neighbourhood: truncate(`${displayLocality}, ${displayCity}`, 100),
        summary: ensureMinLen(data.bestCustomers, 2, 'Local customers nearby', 400),
        goals: ensureMinLen(
          data.growthGoal12m,
          3,
          language === 'hi' ? 'भरोसेमंद और आसान लोकल सेवा' : 'Reliable, easy local service',
          300
        ),
        hesitations: ensureMinLen(
          language === 'hi' ? 'सही दाम, गुणवत्ता और समय की स्पष्टता' : 'Clarity on price, trust, and timings',
          3,
          'Clarity on price and timings',
          300
        ),
        preferredChannel: ensureMinLen(
          data.contactChannels.length > 0 ? data.contactChannels.join(', ') : 'WhatsApp & Calls',
          2,
          'WhatsApp & Calls',
          60
        ),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    await updateUserActiveBusiness(ownerId, businessId);
    return businessId;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, bizPath);
  }
}

export async function saveGroundedRathaCheckSnapshot(
  ownerId: string,
  businessId: string,
  audit: RathaCheckAuditPayload,
  periodLabel: string,
  previousLatestIds: string[] = []
): Promise<string> {
  const scoreId = makeDocId('score');
  const path = `businesses/${businessId}/scores/${scoreId}`;
  try {
    const batch = writeBatch(db);
    for (const prevId of previousLatestIds) {
      if (prevId) {
        batch.update(doc(db, 'businesses', businessId, 'scores', prevId), {
          isLatest: false,
          updatedAt: serverTimestamp(),
        });
      }
    }

    const calc = computeWheelAndRathaScores(audit.spokes);
    batch.set(doc(db, 'businesses', businessId, 'scores', scoreId), {
      ownerId: sanitizeId(ownerId),
      businessId: sanitizeId(businessId),
      periodLabel: ensureMinLen(periodLabel, 2, 'Current', 40),
      isLatest: true,
      rathaScore: calc.rathaScore,
      foundScore: calc.foundScore,
      chosenScore: calc.chosenScore,
      contactedScore: calc.contactedScore,
      spokes: calc.spokes,
      groundingFound: Boolean(audit.groundingFound),
      groundingNotice: truncate(audit.groundingNotice, 400),
      spokeDetails: audit.spokeDetails || {},
      topFixes: (audit.topFixes || []).slice(0, 5),
      competitors: (audit.competitors || []).slice(0, 6),
      sources: (audit.sources || []).slice(0, 15),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return scoreId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
