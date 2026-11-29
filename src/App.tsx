import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookOpen,
  CheckSquare,
  Compass,
  Home,
  Info,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { auth, signInWithGooglePopup, signOutUser } from './firebase/firebase';
import {
  approveTaskWithEffects,
  completeOnboardingAndSeedRatha,
  createBusinessWithInitialRatha,
  createCustomerPersona,
  createDraftTask,
  decideTaskStatus,
  ensureUserProfile,
  getPublicSiteById,
  recordNewScoreSnapshot,
  replaceGeneratedPersonas,
  saveGroundedRathaCheckSnapshot,
  saveOnboardingStep,
  subscribeBusinessPersonas,
  subscribeBusinessScores,
  subscribeBusinessTasks,
  subscribeUserBusinesses,
  updateDraftTaskContent,
  updateUserDemoMode,
  updateUserLanguage,
  type CreatePersonaPayload,
} from './firebase/firestoreService';
import {
  AcademyActionTarget,
  AgentTask,
  BusinessProfile,
  CustomerPersona,
  DashboardTab,
  Language,
  PublicSiteRecord,
  RathaCheckAuditPayload,
  RathaScoreSnapshot,
  SpokeKey,
  SpokesMap,
  WebsitePreviewData,
  computeWheelAndRathaScores,
  revenueBandToSegment,
} from './types/ratha';
import {
  DEMO_BUSINESS_EN,
  DEMO_BUSINESS_HI,
  getDemoAuditPayload,
  getDemoPersonas,
  getDemoScores,
  getDemoTasks,
  getDemoWebsitePreview,
} from './data/demoData';
import { tCopy } from './data/i18n';
import { getDemoActiveWeeks, recordActiveWeek } from './utils/streak';
import { LandingScreen } from './components/LandingScreen';
import { LanguageToggle } from './components/LanguageToggle';
import { HomeTab } from './components/HomeTab';
import { TasksTab } from './components/TasksTab';
import { PersonasTab } from './components/PersonasTab';
import { LearnTab } from './components/LearnTab';
import { AboutTab } from './components/AboutTab';
import { GovernanceTab } from './components/GovernanceTab';
import { RathaCheckModal, RathaCheckSubmission } from './components/RathaCheckModal';
import { OnboardingDraftData, OnboardingFlow } from './components/OnboardingFlow';
import { RathaBuildingScreen } from './components/RathaBuildingScreen';
import { WebsitePreviewView } from './components/WebsitePreviewView';
import type { CreatedAgentDraftPayload } from './components/AgentTeamPanel';

function readInitialLanguage(): Language {
  try {
    return localStorage.getItem('mapsaarthi_lang') === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [language, setLanguage] = useState<Language>(readInitialLanguage);
  const [savingLang, setSavingLang] = useState(false);

  // Demo mode state (works both signed-out and signed-in)
  const [demoMode, setDemoMode] = useState(false);
  const [showPublicAbout, setShowPublicAbout] = useState(false);
  const [showPublicGovernance, setShowPublicGovernance] = useState(false);
  const [activeTab, setActiveTab] = useState<DashboardTab>('home');
  const [initialHomeHubView, setInitialHomeHubView] = useState<'wheel' | 'storefront3d'>('wheel');
  const [preselectedSpoke, setPreselectedSpoke] = useState<SpokeKey | null>(null);
  const [preselectedAction, setPreselectedAction] = useState<AcademyActionTarget | null>(null);
  const [focusedPersonaId, setFocusedPersonaId] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Listen for Google Maps Platform quota events (Tier 1 & Tier 2 demo-key guard)
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Live Firestore business state
  const [businesses, setBusinesses] = useState<BusinessProfile[]>([]);
  const [businessesLoaded, setBusinessesLoaded] = useState(false);
  const [activeBusinessId, setActiveBusinessId] = useState<string>('');
  const [liveScores, setLiveScores] = useState<RathaScoreSnapshot[]>([]);
  const [liveTasks, setLiveTasks] = useState<AgentTask[]>([]);
  const [livePersonas, setLivePersonas] = useState<CustomerPersona[]>([]);

  // Local mutable Demo state so approvals, edits, drafts, and personas all work interactively
  const [demoTasksByLang, setDemoTasksByLang] = useState<Record<Language, AgentTask[]>>(() => ({
    en: getDemoTasks('en'),
    hi: getDemoTasks('hi'),
  }));
  const [demoPersonasByLang, setDemoPersonasByLang] = useState<Record<Language, CustomerPersona[]>>(
    () => ({
      en: getDemoPersonas('en'),
      hi: getDemoPersonas('hi'),
    })
  );
  const [demoScoresByLang, setDemoScoresByLang] = useState<
    Record<Language, RathaScoreSnapshot[] | null>
  >({ en: null, hi: null });
  const [demoActiveWeeks, setDemoActiveWeeks] = useState<string[]>(() => getDemoActiveWeeks());
  const [demoSitesById, setDemoSitesById] = useState<Record<string, WebsitePreviewData>>({});

  // Shareable one-page website preview route (?site=<siteId>)
  const [viewingSiteId, setViewingSiteId] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('site');
    } catch {
      return null;
    }
  });
  const [loadedPublicSite, setLoadedPublicSite] = useState<PublicSiteRecord | null>(null);
  const [loadingPublicSite, setLoadingPublicSite] = useState(false);

  // Ratha Check modal & live grounded audit screen state
  const [rathaModalMode, setRathaModalMode] = useState<'create_business' | 'update_scores' | null>(
    null
  );
  const [runningRathaCheck, setRunningRathaCheck] = useState(false);
  const [pendingAuditBusiness, setPendingAuditBusiness] = useState<BusinessProfile | null>(null);

  // 0. Load shareable one-page website preview if ?site=<siteId> is open
  useEffect(() => {
    if (!viewingSiteId) {
      setLoadedPublicSite(null);
      return;
    }
    let cancelled = false;

    async function loadSite(siteId: string) {
      // Check in-memory demo sites or localStorage first
      if (demoSitesById[siteId]) {
        setLoadedPublicSite({
          id: siteId,
          ownerId: 'demo_owner',
          businessId: 'demo_muskaan_dental',
          language,
          site: demoSitesById[siteId],
        });
        return;
      }
      if (siteId.startsWith('demo_site_')) {
        try {
          const cached = localStorage.getItem(`mapsaarthi_site_${siteId}`);
          if (cached) {
            setLoadedPublicSite({
              id: siteId,
              ownerId: 'demo_owner',
              businessId: 'demo_muskaan_dental',
              language,
              site: JSON.parse(cached) as WebsitePreviewData,
            });
            return;
          }
        } catch {
          // ignore
        }
        setLoadedPublicSite({
          id: siteId,
          ownerId: 'demo_owner',
          businessId: 'demo_muskaan_dental',
          language,
          site: getDemoWebsitePreview(language),
        });
        return;
      }

      setLoadingPublicSite(true);
      try {
        const record = await getPublicSiteById(siteId);
        if (!cancelled) {
          setLoadedPublicSite(record);
        }
      } catch (err) {
        console.error('Could not load public site preview:', err);
        if (!cancelled) {
          setLoadedPublicSite(null);
        }
      } finally {
        if (!cancelled) {
          setLoadingPublicSite(false);
        }
      }
    }

    loadSite(viewingSiteId);
    return () => {
      cancelled = true;
    };
  }, [viewingSiteId, demoSitesById, language]);

  // 1. Firebase Auth listener + load stored user language preference
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const profile = await ensureUserProfile(
            firebaseUser.uid,
            firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Business Owner',
            readInitialLanguage()
          );
          setLanguage(profile.language);
          localStorage.setItem('mapsaarthi_lang', profile.language);
          if (profile.activeBusinessId) {
            setActiveBusinessId(profile.activeBusinessId);
          }
          if (profile.demoMode) {
            setDemoMode(true);
          }
        } catch (err) {
          console.error('Failed loading user profile:', err);
        }
      } else {
        setBusinesses([]);
        setBusinessesLoaded(false);
        setActiveBusinessId('');
        setLiveScores([]);
        setLiveTasks([]);
        setLivePersonas([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // 2. Subscribe to user's businesses only when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    setBusinessesLoaded(false);
    const unsub = subscribeUserBusinesses(user.uid, (list) => {
      setBusinesses(list);
      setActiveBusinessId((prev) => {
        if (prev && list.some((b) => b.id === prev)) return prev;
        return list[0]?.id || '';
      });
      setBusinessesLoaded(true);
    });
    return () => unsub();
  }, [authReady, user]);

  // 3. Subscribe to scores, tasks, and personas for active real business
  useEffect(() => {
    if (!authReady || !user || !activeBusinessId) {
      setLiveScores([]);
      setLiveTasks([]);
      setLivePersonas([]);
      return;
    }

    const unsubScores = subscribeBusinessScores(user.uid, activeBusinessId, setLiveScores);
    const unsubTasks = subscribeBusinessTasks(user.uid, activeBusinessId, setLiveTasks);
    const unsubPersonas = subscribeBusinessPersonas(user.uid, activeBusinessId, setLivePersonas);

    return () => {
      unsubScores();
      unsubTasks();
      unsubPersonas();
    };
  }, [authReady, user, activeBusinessId]);

  const copy = tCopy(language);

  async function handleLanguageChange(nextLang: Language) {
    setLanguage(nextLang);
    try {
      localStorage.setItem('mapsaarthi_lang', nextLang);
    } catch {
      // Ignore storage failures
    }
    if (user) {
      setSavingLang(true);
      try {
        await updateUserLanguage(user.uid, nextLang);
      } finally {
        setSavingLang(false);
      }
    }
  }

  async function handleToggleDemoMode(nextDemo: boolean) {
    setDemoMode(nextDemo);
    if (user) {
      try {
        await updateUserDemoMode(user.uid, nextDemo);
      } catch (err) {
        console.error('Could not save demoMode toggle:', err);
      }
    }
  }

  async function handleGoogleSignIn(openCheckAfter = false) {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGooglePopup();
      setDemoMode(false);
      if (openCheckAfter) {
        // After sign-in, if they have no business they will see the quick start / modal
        setActiveTab('home');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(
          language === 'hi'
            ? 'गूगल साइन-इन पूरा नहीं हो सका। कृपया पॉपअप की अनुमति दें और दोबारा प्रयास करें।'
            : 'Google Sign-In could not finish. Please allow popups and try again.'
        );
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOutUser();
    setDemoMode(false);
    setActiveTab('home');
  }

  // Resolve displayed data: Demo Mode vs Live Firestore
  const activeRealBusiness = businesses.find((b) => b.id === activeBusinessId) || businesses[0];
  const currentBusiness: BusinessProfile | null = demoMode
    ? {
        ...(language === 'hi' ? DEMO_BUSINESS_HI : DEMO_BUSINESS_EN),
        activeWeeks: demoActiveWeeks,
      }
    : activeRealBusiness || null;

  const currentScores: RathaScoreSnapshot[] = demoMode
    ? demoScoresByLang[language] || getDemoScores(language)
    : liveScores;

  const currentTasks: AgentTask[] = demoMode ? demoTasksByLang[language] : liveTasks;
  const currentPersonas: CustomerPersona[] = demoMode ? demoPersonasByLang[language] : livePersonas;

  function openSitePreview(siteId: string) {
    setViewingSiteId(siteId);
    try {
      const nextUrl = `${window.location.pathname}?site=${encodeURIComponent(siteId)}`;
      window.history.pushState({}, '', nextUrl);
    } catch {
      // ignore history errors inside iframe
    }
  }

  function closeSitePreview() {
    setViewingSiteId(null);
    try {
      window.history.pushState({}, '', window.location.pathname);
    } catch {
      // ignore
    }
  }

  // Task handlers (Approve raises the spoke score, records weekly streak, and publishes Website preview if present)
  async function handleApproveTask(task: AgentTask, editedContent?: string) {
    const lift = typeof task.expectedLift === 'number' && task.expectedLift > 0 ? task.expectedLift : 4;

    if (demoMode) {
      let shareableSiteId: string | undefined;
      if (task.websitePreview) {
        shareableSiteId = `demo_site_${Date.now()}`;
        setDemoSitesById((prev) => ({ ...prev, [shareableSiteId!]: task.websitePreview! }));
        try {
          localStorage.setItem(
            `mapsaarthi_site_${shareableSiteId}`,
            JSON.stringify(task.websitePreview)
          );
        } catch {
          // ignore storage quota
        }
      }

      setDemoTasksByLang((prev) => {
        const updateList = (list: AgentTask[], applyEditedText: boolean) =>
          list.map((t) =>
            t.id === task.id
              ? {
                  ...t,
                  status: 'approved' as const,
                  content: applyEditedText && editedContent !== undefined ? editedContent : t.content,
                  shareableSiteId: shareableSiteId ?? t.shareableSiteId,
                }
              : t
          );
        return {
          en: updateList(prev.en, language === 'en'),
          hi: updateList(prev.hi, language === 'hi'),
        };
      });

      // Raise target spoke score on Demo Ratha Wheel immediately in both EN and HI views
      setDemoScoresByLang((prev) => {
        const liftForLang = (langKey: Language): RathaScoreSnapshot[] => {
          const baseScores = prev[langKey] || getDemoScores(langKey);
          const latestSnap = baseScores.find((s) => s.isLatest) || baseScores[0];
          if (!latestSnap) return baseScores;
          const nextSpokes: SpokesMap = {
            ...latestSnap.spokes,
            [task.spokeKey]: Math.min(100, (latestSnap.spokes[task.spokeKey] ?? 0) + lift),
          };
          const calc = computeWheelAndRathaScores(nextSpokes);
          return baseScores.map((s) => (s.id === latestSnap.id ? { ...s, ...calc } : s));
        };
        return {
          en: liftForLang('en'),
          hi: liftForLang('hi'),
        };
      });

      // Record weekly streak activity
      const nextStreak = recordActiveWeek(demoActiveWeeks);
      setDemoActiveWeeks(nextStreak.activeWeeks);
      return;
    }

    if (!user || !activeRealBusiness) return;
    const latestSnap = liveScores.find((s) => s.isLatest) || liveScores[0] || null;
    await approveTaskWithEffects({
      ownerId: user.uid,
      business: activeRealBusiness,
      task,
      latestScore: latestSnap,
      editedContent,
    });
  }

  async function handleRejectTask(taskId: string) {
    if (demoMode) {
      setDemoTasksByLang((prev) => ({
        en: prev.en.map((t) => (t.id === taskId ? { ...t, status: 'rejected' } : t)),
        hi: prev.hi.map((t) => (t.id === taskId ? { ...t, status: 'rejected' } : t)),
      }));
      return;
    }
    if (!activeRealBusiness) return;
    await decideTaskStatus(activeRealBusiness.id, taskId, 'rejected');
  }

  async function handleSaveTaskEdit(taskId: string, content: string) {
    if (demoMode) {
      setDemoTasksByLang((prev) => ({
        ...prev,
        [language]: prev[language].map((t) => (t.id === taskId ? { ...t, content } : t)),
      }));
      return;
    }
    if (!activeRealBusiness) return;
    await updateDraftTaskContent(activeRealBusiness.id, taskId, content);
  }

  async function handleCreateDraftTask(draft: CreatedAgentDraftPayload) {
    if (demoMode) {
      const newDemoTask: AgentTask = {
        id: `demo_task_${Date.now()}`,
        ownerId: 'demo_owner',
        businessId: 'demo_muskaan_dental',
        status: 'draft',
        ...draft,
      };
      setDemoTasksByLang((prev) => ({
        ...prev,
        [language]: [newDemoTask, ...prev[language]],
      }));
      return;
    }
    if (!user || !activeRealBusiness) return;
    await createDraftTask(user.uid, activeRealBusiness.id, draft);
  }

  async function handleAddPersona(persona: CreatePersonaPayload) {
    if (demoMode) {
      const newPersona: CustomerPersona = {
        id: `demo_persona_${Date.now()}`,
        ownerId: 'demo_owner',
        businessId: 'demo_muskaan_dental',
        ...persona,
      };
      setDemoPersonasByLang((prev) => ({
        ...prev,
        [language]: [...prev[language], newPersona],
      }));
      return;
    }
    if (!user || !activeRealBusiness) return;
    await createCustomerPersona(user.uid, activeRealBusiness.id, persona);
  }

  async function handleReplacePersonas(newPersonas: CreatePersonaPayload[]) {
    if (demoMode) {
      const mapped: CustomerPersona[] = newPersonas.slice(0, 3).map((p, idx) => ({
        id: `demo_ai_persona_${Date.now()}_${idx}`,
        ownerId: 'demo_owner',
        businessId: 'demo_muskaan_dental',
        ...p,
        generatedByAi: true,
      }));
      setDemoPersonasByLang((prev) => ({
        ...prev,
        [language]: mapped,
      }));
      return;
    }
    if (!user || !activeRealBusiness) return;
    const oldIds = livePersonas.map((p) => p.id);
    await replaceGeneratedPersonas(user.uid, activeRealBusiness.id, oldIds, newPersonas);
  }

  function handleResetDemoPersonas() {
    setDemoPersonasByLang((prev) => ({
      ...prev,
      [language]: getDemoPersonas(language),
    }));
  }

  function handleOpenPersonasTab(personaId?: string) {
    if (personaId) {
      setFocusedPersonaId(personaId);
    }
    setActiveTab('personas');
  }

  async function handleCreateBusiness(data: RathaCheckSubmission) {
    if (!user) return;
    const nowLabel = new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
      month: 'short',
      year: 'numeric',
    });
    const bizId = await createBusinessWithInitialRatha({
      ownerId: user.uid,
      ...data,
      periodLabel: nowLabel,
      language,
    });
    setActiveBusinessId(bizId);
    setDemoMode(false);
    setActiveTab('home');
  }

  async function handleUpdateScores(spokes: SpokesMap) {
    const nowLabel = new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
      month: 'short',
      year: 'numeric',
    });
    if (demoMode) {
      const calc = computeWheelAndRathaScores(spokes);
      setDemoScoresByLang((prev) => {
        const appendForLang = (langKey: Language): RathaScoreSnapshot[] => {
          const baseHistory = (prev[langKey] || getDemoScores(langKey)).map((s) => ({
            ...s,
            isLatest: false,
          }));
          const label = new Date().toLocaleDateString(langKey === 'hi' ? 'hi-IN' : 'en-IN', {
            month: 'short',
            year: 'numeric',
          });
          return [
            {
              id: `demo_score_${Date.now()}`,
              ownerId: 'demo_owner',
              businessId: 'demo_muskaan_dental',
              periodLabel: `${label} (${langKey === 'hi' ? 'अपडेट' : 'Updated'})`,
              isLatest: true,
              ...calc,
            },
            ...baseHistory,
          ];
        };
        return {
          en: appendForLang('en'),
          hi: appendForLang('hi'),
        };
      });
      return;
    }
    if (!user || !activeRealBusiness) return;
    const prevLatest = liveScores.find((s) => s.isLatest)?.id;
    await recordNewScoreSnapshot(user.uid, activeRealBusiness.id, spokes, nowLabel, prevLatest);
  }

  async function handleSaveOnboardingStep(
    patch: Partial<OnboardingDraftData>,
    nextStep: number
  ) {
    if (!user) return;
    const existingId = activeRealBusiness?.id || activeBusinessId || null;
    const savedId = await saveOnboardingStep(user.uid, existingId, patch, nextStep);
    if (savedId && savedId !== activeBusinessId) {
      setActiveBusinessId(savedId);
    }
  }

  async function handleCompleteOnboarding(finalData: OnboardingDraftData) {
    if (!user) return;
    const existingId = activeRealBusiness?.id || activeBusinessId || null;
    const savedId = await completeOnboardingAndSeedRatha(
      user.uid,
      existingId,
      finalData,
      language,
      true
    );
    const immediateBusiness: BusinessProfile = {
      id: savedId,
      ownerId: user.uid,
      name: finalData.name || (language === 'hi' ? 'मेरा बिज़नेस' : 'My Business'),
      category: finalData.category || (language === 'hi' ? 'लोकल बिज़नेस' : 'Local Business'),
      locality: finalData.locality || (language === 'hi' ? 'मेरा इलाका' : 'Local Area'),
      city: finalData.city || (language === 'hi' ? 'भारत' : 'India'),
      revenueBand: finalData.revenueBand || 'under_1Cr',
      segment: finalData.segment || revenueBandToSegment(finalData.revenueBand),
      isRegistered: finalData.isRegistered,
      registrationNumber: finalData.registrationNumber,
      growthGoal12m: finalData.growthGoal12m,
      hasWebsite: finalData.hasWebsite,
      websiteUrl: finalData.websiteUrl,
      gbpLinkOrName: finalData.gbpLinkOrName,
      socialLinks: finalData.socialLinks,
      runsAds: finalData.runsAds,
      adsDetails: finalData.adsDetails,
      bestCustomers: finalData.bestCustomers,
      topCompetitors: finalData.topCompetitors,
      whatMakesUsSpecial: finalData.whatMakesUsSpecial,
      contactChannels: finalData.contactChannels,
      weeklyMarketingTime: finalData.weeklyMarketingTime,
      brandToneWords: finalData.brandToneWords,
      brandVoice: finalData.brandToneWords.join(', '),
      idealCustomer: finalData.bestCustomers,
      mainGoal: finalData.growthGoal12m,
      onboardingStatus: 'completed',
      onboardingStep: 16,
    };
    setActiveBusinessId(savedId);
    setPendingAuditBusiness(immediateBusiness);
    setDemoMode(false);
    setRunningRathaCheck(true);
  }

  async function handleCompleteGroundedRathaCheck(audit: RathaCheckAuditPayload) {
    const baseMonth = new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
      month: 'short',
      year: 'numeric',
    });
    const existingHistory = demoMode
      ? demoScoresByLang[language] || getDemoScores(language)
      : liveScores;
    const sameMonthCount = existingHistory.filter((s) =>
      s.periodLabel.startsWith(baseMonth)
    ).length;
    const periodLabel =
      sameMonthCount > 0 ? `${baseMonth} · #${sameMonthCount + 1}` : baseMonth;

    if (demoMode) {
      const calc = computeWheelAndRathaScores(audit.spokes);
      const scoreId = `demo_score_${Date.now()}`;
      setDemoScoresByLang((prev) => {
        const buildForLang = (langKey: Language): RathaScoreSnapshot[] => {
          const priorHistory = (prev[langKey] || getDemoScores(langKey)).map((s) => ({
            ...s,
            isLatest: false,
          }));
          const langAudit = langKey === language ? audit : getDemoAuditPayload(langKey);
          const langMonth = new Date().toLocaleDateString(langKey === 'hi' ? 'hi-IN' : 'en-IN', {
            month: 'short',
            year: 'numeric',
          });
          const langCount = priorHistory.filter((s) => s.periodLabel.startsWith(langMonth)).length;
          const langLabel = langCount > 0 ? `${langMonth} · #${langCount + 1}` : langMonth;
          return [
            {
              id: scoreId,
              ownerId: 'demo_owner',
              businessId: 'demo_muskaan_dental',
              periodLabel: langLabel,
              isLatest: true,
              ...calc,
              groundingFound: langAudit.groundingFound,
              groundingNotice: langAudit.groundingNotice,
              spokeDetails: langAudit.spokeDetails,
              topFixes: langAudit.topFixes,
              competitors: langAudit.competitors,
              sources: langAudit.sources,
            },
            ...priorHistory,
          ];
        };
        return {
          en: buildForLang('en'),
          hi: buildForLang('hi'),
        };
      });
      setRunningRathaCheck(false);
      setPendingAuditBusiness(null);
      setActiveTab('home');
      return;
    }

    const targetBiz = pendingAuditBusiness || activeRealBusiness;
    if (!user || !targetBiz) {
      setRunningRathaCheck(false);
      setPendingAuditBusiness(null);
      return;
    }

    const prevLatestIds = liveScores.filter((s) => s.isLatest).map((s) => s.id);
    await saveGroundedRathaCheckSnapshot(
      user.uid,
      targetBiz.id,
      audit,
      periodLabel,
      prevLatestIds
    );
    setRunningRathaCheck(false);
    setPendingAuditBusiness(null);
    setActiveTab('home');

    // Automatically generate 3 rich personas from onboarding + Ratha Check in background if not yet generated
    const alreadyHasAiPersonas = livePersonas.filter((p) => p.generatedByAi).length >= 3;
    if (!alreadyHasAiPersonas) {
      const calc = computeWheelAndRathaScores(audit.spokes);
      fetch('/api/personas/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business: targetBiz,
          scoreSnapshot: {
            rathaScore: calc.rathaScore,
            spokes: calc.spokes,
            groundingFound: audit.groundingFound,
            groundingNotice: audit.groundingNotice,
            spokeDetails: audit.spokeDetails,
            topFixes: audit.topFixes,
            competitors: audit.competitors,
          },
          language,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.personas) && data.personas.length > 0) {
            const oldIds = livePersonas.map((p) => p.id);
            return replaceGeneratedPersonas(
              user.uid,
              targetBiz.id,
              oldIds,
              data.personas as CreatePersonaPayload[]
            );
          }
          return undefined;
        })
        .catch(() => {
          // Owner can also trigger generation manually from the Personas tab
        });
    }
  }

  // Standalone shareable one-page website preview (?site=<siteId>)
  if (viewingSiteId) {
    if (loadingPublicSite) {
      return (
        <div className="min-h-screen bg-[#F6F1E7] text-[#1C2541] flex items-center justify-center p-6">
          <div className="text-center space-y-2">
            <Compass className="w-8 h-8 text-[#C2590A] mx-auto animate-spin" />
            <p className="font-display text-lg font-semibold">
              {language === 'hi' ? 'वेबसाइट प्रीव्यू खुल रहा है...' : 'Opening website preview...'}
            </p>
          </div>
        </div>
      );
    }

    if (loadedPublicSite) {
      return (
        <WebsitePreviewView
          site={loadedPublicSite.site}
          language={loadedPublicSite.language || language}
          standalone
          onBackToApp={closeSitePreview}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#F6F1E7] text-[#1C2541] flex items-center justify-center p-6">
        <div className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-6 sm:p-8 max-w-md text-center space-y-4">
          <h1 className="font-display text-xl font-semibold">
            {language === 'hi' ? 'प्रीव्यू लिंक नहीं मिला' : 'Preview link not found'}
          </h1>
          <p className="text-sm text-[#434E6B]">
            {language === 'hi'
              ? 'यह वन-पेज वेबसाइट प्रीव्यू उपलब्ध नहीं है या हटा दिया गया है।'
              : 'This one-page website preview could not be found.'}
          </p>
          <button
            type="button"
            onClick={closeSitePreview}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#C2590A] text-white text-sm font-semibold hover:bg-[#9A4407] cursor-pointer"
          >
            {language === 'hi' ? 'MapSaarthi पर लौटें' : 'Back to MapSaarthi'}
          </button>
        </div>
      </div>
    );
  }

  // Initial auth or businesses loading screen
  if (!authReady || (user && !demoMode && !businessesLoaded)) {
    return (
      <div className="min-h-screen bg-[#F6F1E7] text-[#1C2541] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <Compass className="w-8 h-8 text-[#C2590A] mx-auto animate-spin" />
          <p className="font-display text-lg font-semibold">{copy.brand}</p>
        </div>
      </div>
    );
  }

  // Show Landing Screen (or public About / Governance page) when signed out and not in Demo Mode
  if (!user && !demoMode) {
    if (showPublicGovernance) {
      return (
        <div className="min-h-screen bg-[#F6F1E7] text-[#1C2541]">
          <header className="sticky top-0 z-30 bg-[#F6F1E7]/95 backdrop-blur-md border-b border-[#E4DAC9]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-[3.75rem] py-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowPublicGovernance(false)}
                aria-label={language === 'hi' ? 'MapSaarthi होम पेज पर लौटें' : 'Return to MapSaarthi home'}
                className="font-display text-lg font-bold text-[#1C2541] cursor-pointer"
              >
                {copy.brand}
              </button>
              <div className="flex items-center gap-2.5">
                <LanguageToggle
                  language={language}
                  onChange={handleLanguageChange}
                  saving={savingLang}
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowPublicGovernance(false);
                    setDemoMode(true);
                    setActiveTab('home');
                  }}
                  aria-label={copy.ctaDemo}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#A84906] text-white text-xs font-semibold hover:bg-[#873A04] cursor-pointer"
                >
                  {copy.demoMode}
                </button>
              </div>
            </div>
          </header>
          <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
            <GovernanceTab
              language={language}
              onBack={() => setShowPublicGovernance(false)}
              backLabel={language === 'hi' ? 'मुख्य पृष्ठ पर वापस जाएँ' : 'Back to MapSaarthi'}
            />
          </main>
        </div>
      );
    }

    if (showPublicAbout) {
      return (
        <div className="min-h-screen bg-[#F6F1E7] text-[#1C2541]">
          <header className="sticky top-0 z-30 bg-[#F6F1E7]/95 backdrop-blur-md border-b border-[#E4DAC9]">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 min-h-[3.75rem] py-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowPublicAbout(false)}
                aria-label={language === 'hi' ? 'MapSaarthi होम पेज पर लौटें' : 'Return to MapSaarthi home'}
                className="font-display text-lg font-bold text-[#1C2541] cursor-pointer"
              >
                {copy.brand}
              </button>
              <div className="flex items-center gap-2.5">
                <LanguageToggle
                  language={language}
                  onChange={handleLanguageChange}
                  saving={savingLang}
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowPublicAbout(false);
                    setDemoMode(true);
                    setActiveTab('home');
                  }}
                  aria-label={copy.ctaDemo}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#A84906] text-white text-xs font-semibold hover:bg-[#873A04] cursor-pointer"
                >
                  {copy.demoMode}
                </button>
              </div>
            </div>
          </header>
          <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
            <AboutTab
              language={language}
              onBack={() => setShowPublicAbout(false)}
              backLabel={language === 'hi' ? 'मुख्य पृष्ठ पर वापस जाएँ' : 'Back to MapSaarthi'}
              onOpenGovernance={() => {
                setShowPublicAbout(false);
                setShowPublicGovernance(true);
              }}
            />
          </main>
        </div>
      );
    }

    return (
      <LandingScreen
        language={language}
        onLanguageChange={handleLanguageChange}
        onStartRathaCheck={() => handleGoogleSignIn(true)}
        onTryDemo={(open3D = false) => {
          setInitialHomeHubView(open3D ? 'storefront3d' : 'wheel');
          setDemoMode(true);
          setActiveTab('home');
        }}
        onOpenAbout={() => setShowPublicAbout(true)}
        onOpenGovernance={() => setShowPublicGovernance(true)}
        authLoading={authLoading}
        authError={authError}
      />
    );
  }

  // 20–30 second "Building your chariot" live grounded Ratha Check screen
  const auditBusiness = demoMode
    ? currentBusiness
    : pendingAuditBusiness || activeRealBusiness || null;

  if (runningRathaCheck && auditBusiness) {
    return (
      <RathaBuildingScreen
        language={language}
        business={auditBusiness}
        isDemo={demoMode}
        demoAuditFallback={() => getDemoAuditPayload(language)}
        onComplete={handleCompleteGroundedRathaCheck}
        onCancel={() => {
          setRunningRathaCheck(false);
          setPendingAuditBusiness(null);
        }}
      />
    );
  }

  // Automatic 16-question onboarding after sign-in (and resumes where owner left off)
  const needsOnboarding =
    Boolean(user) &&
    !demoMode &&
    businessesLoaded &&
    (!activeRealBusiness || activeRealBusiness.onboardingStatus === 'in_progress');

  if (needsOnboarding) {
    return (
      <OnboardingFlow
        language={language}
        onLanguageChange={handleLanguageChange}
        initialBusiness={activeRealBusiness || null}
        savingLang={savingLang}
        onSaveStep={handleSaveOnboardingStep}
        onComplete={handleCompleteOnboarding}
        onSwitchToDemo={() => handleToggleDemoMode(true)}
      />
    );
  }

  const pendingDraftCount = currentTasks.filter((t) => t.status === 'draft').length;

  const governanceLabel = language === 'hi' ? 'गवर्नेंस' : 'Governance';
  const aboutLabel = language === 'hi' ? 'परिचय' : 'About';
  const navItems: Array<{ id: DashboardTab; label: string; icon: typeof Home; count?: number }> = [
    { id: 'home', label: copy.tabs.home, icon: Home },
    { id: 'tasks', label: copy.tabs.tasks, icon: CheckSquare, count: pendingDraftCount },
    { id: 'personas', label: copy.tabs.personas, icon: Users },
    { id: 'learn', label: copy.tabs.learn, icon: BookOpen },
    { id: 'governance', label: governanceLabel, icon: ShieldCheck },
    { id: 'about', label: aboutLabel, icon: Info },
  ];

  const mobileNavItems = navItems.filter(
    (item) => item.id !== 'about' && item.id !== 'governance'
  );

  const quotaBanner = gmpQuotaExceeded ? (
    <div
      role="alert"
      className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm w-full"
    >
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  return (
    <div className="min-h-screen bg-[#F6F1E7] text-[#1C2541] flex flex-col">
      {quotaBanner}
      <div className="flex-1 flex flex-col lg:flex-row">
      {/* Skip to Main Content Link for Keyboard & Screen-Reader Users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#1C2541] focus:text-[#FCF9F4] focus:text-sm focus:font-semibold"
      >
        {language === 'hi' ? 'मुख्य सामग्री पर जाएँ' : 'Skip to main content'}
      </a>

      {/* Desktop Left Sidebar (visible >1024px / lg+) */}
      <aside
        aria-label={language === 'hi' ? 'साइडबार नेविगेशन' : 'Sidebar navigation'}
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#FCF9F4] border-r border-[#E4DAC9] sticky top-0 h-screen"
      >
        <div className="p-6 border-b border-[#EFE8DA]">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            aria-label={`${copy.brand} — ${copy.tabs.home}`}
            className="text-left cursor-pointer"
          >
            <span className="font-display text-xl font-bold text-[#1C2541] block">
              {copy.brand}
            </span>
            <span className="text-xs font-semibold text-[#A84906]">{copy.tagline}</span>
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                aria-label={
                  item.count
                    ? `${item.label} (${item.count} ${language === 'hi' ? 'बाकी' : 'pending'})`
                    : item.label
                }
                className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EFE8DA] text-[#1C2541]'
                    : 'text-[#384466] hover:bg-[#F6F1E7] hover:text-[#1C2541]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      active ? 'text-[#A84906]' : 'text-[#46506B]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.count ? (
                  <span className="text-xs font-bold tabular-nums text-[#A84906]">
                    {item.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Demo Mode Toggle + User Footer */}
        <div className="p-4 border-t border-[#EFE8DA] space-y-3">
          <button
            type="button"
            role="switch"
            aria-checked={demoMode}
            aria-label={copy.demoMode}
            onClick={() => handleToggleDemoMode(!demoMode)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] flex items-center justify-between text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] transition-colors cursor-pointer"
          >
            <span>{copy.demoMode}</span>
            <span
              className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                demoMode ? 'bg-[#A84906] justify-end' : 'bg-[#CFC1AA] justify-start'
              }`}
              aria-hidden="true"
            >
              <span className="w-4 h-4 rounded-full bg-white block" />
            </span>
          </button>

          {user ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1C2541] truncate">
                  {user.displayName || user.email}
                </p>
                <p className="text-[11px] text-[#46506B] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                title={copy.signOut}
                aria-label={copy.signOut}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#46506B] hover:bg-[#EFE8DA] hover:text-[#1C2541] cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleGoogleSignIn(true)}
              disabled={authLoading}
              aria-label={copy.signIn}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#1C2541] text-[#FCF9F4] text-xs font-semibold hover:bg-[#151C33] transition-colors cursor-pointer"
            >
              {authLoading ? copy.signingIn : copy.signIn}
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Top Bar (flexible min-height so text stays readable at large font sizes) */}
        <header className="sticky top-0 z-30 min-h-[3.5rem] py-1.5 bg-[#F6F1E7]/95 backdrop-blur-md border-b border-[#E4DAC9] px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-lg font-bold text-[#1C2541] whitespace-nowrap shrink-0">
              {copy.brand}
            </span>
            <span className="hidden lg:inline text-sm font-semibold text-[#384466] truncate">
              {navItems.find((i) => i.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* Mobile Governance button */}
            <button
              type="button"
              onClick={() => setActiveTab('governance')}
              aria-current={activeTab === 'governance' ? 'page' : undefined}
              aria-label={
                language === 'hi'
                  ? 'यूनिवर्सल गवर्नेंस कोर इंजन खोलें'
                  : 'Open Universal Governance Core Engine'
              }
              className={`lg:hidden min-h-[38px] min-w-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                activeTab === 'governance'
                  ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                  : 'bg-[#FCF9F4] text-[#384466] border-[#E4DAC9]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{governanceLabel}</span>
            </button>

            {/* Mobile About button */}
            <button
              type="button"
              onClick={() => setActiveTab('about')}
              aria-current={activeTab === 'about' ? 'page' : undefined}
              aria-label={language === 'hi' ? 'MapSaarthi के बारे में पेज खोलें' : 'Open About MapSaarthi page'}
              className={`lg:hidden min-h-[38px] min-w-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                activeTab === 'about'
                  ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                  : 'bg-[#FCF9F4] text-[#384466] border-[#E4DAC9]'
              }`}
            >
              <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{aboutLabel}</span>
            </button>

            {/* Mobile Demo Mode quick switch */}
            <button
              type="button"
              role="switch"
              aria-checked={demoMode}
              aria-label={copy.demoMode}
              onClick={() => handleToggleDemoMode(!demoMode)}
              className={`lg:hidden min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                demoMode
                  ? 'bg-[#A84906] text-white border-[#A84906]'
                  : 'bg-[#FCF9F4] text-[#384466] border-[#E4DAC9]'
              }`}
            >
              {copy.demoMode}
            </button>

            <LanguageToggle
              language={language}
              onChange={handleLanguageChange}
              saving={savingLang}
            />

            {!user ? (
              <button
                type="button"
                onClick={() => handleGoogleSignIn(true)}
                aria-label={copy.signIn}
                className="lg:hidden min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1C2541] text-[#FCF9F4] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {language === 'hi' ? 'साइन इन' : 'Sign in'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                aria-label={copy.signOut}
                className="lg:hidden min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#384466] hover:bg-[#EFE8DA] cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        {/* Quiet inline Demo Mode info strip (not sticky, scrolls naturally) */}
        {demoMode && (
          <div className="bg-[#EFE8DA] border-b border-[#E4DAC9] px-4 sm:px-6 py-2.5">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#384466]">{copy.demoActiveBanner}</span>
              <button
                type="button"
                onClick={() => {
                  if (user) {
                    handleToggleDemoMode(false);
                  } else {
                    handleGoogleSignIn(true);
                  }
                }}
                aria-label={copy.switchToReal}
                className="font-semibold text-[#A84906] hover:underline whitespace-nowrap cursor-pointer"
              >
                {copy.switchToReal}
              </button>
            </div>
          </div>
        )}

        {/* Main Scrollable Content Area */}
        <main
          id="main-content"
          className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12"
        >
          {activeTab === 'governance' ? (
            <GovernanceTab language={language} />
          ) : activeTab === 'about' ? (
            <AboutTab
              language={language}
              onOpenGovernance={() => setActiveTab('governance')}
            />
          ) : !currentBusiness ? (
            /* Empty state for newly signed-in user before first Ratha Check */
            <div className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-6 sm:p-10 max-w-2xl mx-auto text-center space-y-5 mt-4">
              <div className="w-14 h-14 rounded-2xl bg-[#EFE8DA] flex items-center justify-center mx-auto">
                <Compass className="w-7 h-7 text-[#A84906]" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541]">
                  {copy.noBusinessTitle}
                </h1>
                <p className="text-sm sm:text-base text-[#46506B] leading-relaxed">
                  {copy.noBusinessBody}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRathaModalMode('create_business')}
                  aria-label={copy.ctaStart}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#A84906] text-white text-sm font-semibold hover:bg-[#873A04] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{copy.ctaStart}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleDemoMode(true)}
                  aria-label={copy.switchToDemo}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#F6F1E7] border border-[#1C2541]/25 text-[#1C2541] text-sm font-semibold hover:bg-[#EFE8DA] cursor-pointer"
                >
                  {copy.switchToDemo}
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'home' && (
                <HomeTab
                  language={language}
                  business={currentBusiness}
                  scores={currentScores}
                  tasks={currentTasks}
                  personas={currentPersonas}
                  isDemo={demoMode}
                  onDraftForSpoke={(spoke) => {
                    setPreselectedAction(null);
                    setPreselectedSpoke(spoke);
                    setActiveTab('tasks');
                  }}
                  onRunAgentFromStatus={(agentId, spokeKey) => {
                    setPreselectedSpoke(null);
                    setPreselectedAction({ agentId, spokeKey });
                    setActiveTab('tasks');
                  }}
                  onRunRathaCheck={() => setRunningRathaCheck(true)}
                  onApproveTask={handleApproveTask}
                  onRejectTask={handleRejectTask}
                  onSaveTaskEdit={handleSaveTaskEdit}
                  onOpenTasksTab={() => setActiveTab('tasks')}
                  onOpenPersonasTab={handleOpenPersonasTab}
                  onOpenSitePreview={openSitePreview}
                  onCreateDraft={handleCreateDraftTask}
                  initialHubView={initialHomeHubView}
                />
              )}

              {activeTab === 'tasks' && (
                <TasksTab
                  language={language}
                  business={currentBusiness}
                  scores={currentScores}
                  tasks={currentTasks}
                  isDemo={demoMode}
                  preselectedSpoke={preselectedSpoke}
                  preselectedAction={preselectedAction}
                  onClearPreselectedSpoke={() => setPreselectedSpoke(null)}
                  onClearPreselectedAction={() => setPreselectedAction(null)}
                  onApprove={handleApproveTask}
                  onReject={handleRejectTask}
                  onSaveEdit={handleSaveTaskEdit}
                  onCreateDraft={handleCreateDraftTask}
                  onOpenSitePreview={openSitePreview}
                />
              )}

              {activeTab === 'personas' && (
                <PersonasTab
                  language={language}
                  business={currentBusiness}
                  scores={currentScores}
                  tasks={currentTasks}
                  personas={currentPersonas}
                  isDemo={demoMode}
                  focusedPersonaId={focusedPersonaId}
                  onClearFocusedPersona={() => setFocusedPersonaId(null)}
                  onAddPersona={handleAddPersona}
                  onReplacePersonas={handleReplacePersonas}
                  onResetDemoPersonas={handleResetDemoPersonas}
                />
              )}

              {activeTab === 'learn' && (
                <LearnTab
                  language={language}
                  onDoItNow={(action) => {
                    setPreselectedSpoke(null);
                    setPreselectedAction(action);
                    setActiveTab('tasks');
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Tab Bar (flexible height for large fonts, hidden on lg+) */}
      <nav
        aria-label={language === 'hi' ? 'मोबाइल टैब नेविगेशन' : 'Mobile tabs'}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FCF9F4]/95 backdrop-blur-md border-t border-[#E4DAC9] pb-safe"
      >
        <div className="grid grid-cols-4 min-h-[4rem] py-1">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                aria-label={
                  item.count
                    ? `${item.label} (${item.count} ${language === 'hi' ? 'बाकी' : 'pending'})`
                    : item.label
                }
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 transition-colors cursor-pointer ${
                  active ? 'text-[#A84906]' : 'text-[#46506B]'
                }`}
              >
                <span className="relative">
                  <Icon
                    className="w-[22px] h-[22px]"
                    strokeWidth={active ? 2.4 : 1.9}
                    aria-hidden="true"
                  />
                  {item.count ? (
                    <span className="absolute -top-1.5 -right-2.5 text-[10px] font-bold tabular-nums text-[#A84906]">
                      {item.count}
                    </span>
                  ) : null}
                </span>
                <span className="text-[11px] font-semibold tracking-tight leading-tight text-center">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Ratha Check Onboarding / Score Update Modal */}
      {rathaModalMode && (
        <RathaCheckModal
          language={language}
          mode={rathaModalMode}
          initialBusinessName={currentBusiness?.name}
          initialSpokes={currentScores[0]?.spokes}
          onClose={() => setRathaModalMode(null)}
          onSubmitBusiness={handleCreateBusiness}
          onSubmitScoreUpdate={handleUpdateScores}
        />
      )}
      </div>
    </div>
  );
}
