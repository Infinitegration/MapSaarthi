import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Box,
  CheckCircle2,
  Compass,
  ExternalLink,
  Flame,
  History,
  MapPin,
  Maximize2,
  Minimize2,
  RefreshCw,
  ShieldCheck,
  Star,
  Trophy,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  AgentId,
  AgentTask,
  BusinessProfile,
  CustomerPersona,
  Language,
  RathaScoreSnapshot,
  SPOKE_ORDER,
  SpokeKey,
  WHEEL_COLORS,
  WHEEL_SPOKES,
  WheelKey,
} from '../types/ratha';
import { tCopy } from '../data/i18n';
import { getDemoSpokeInsight } from '../data/demoData';
import { computeWeeklyStreak } from '../utils/streak';
import { RathaWheelSvg } from './RathaWheelSvg';
import { TaskActionCard } from './TaskActionCard';
import { PersonaCard, getPersonaInitials } from './PersonaCard';
import { SpokeSparkline } from './SpokeSparkline';
import { AgentTeamStatusPanel } from './AgentTeamStatusPanel';
import { Storefront3DTile } from './Storefront3DTile';
import type { CreatedAgentDraftPayload } from './AgentTeamPanel';

interface HomeTabProps {
  language: Language;
  business: BusinessProfile;
  scores: RathaScoreSnapshot[];
  tasks: AgentTask[];
  personas: CustomerPersona[];
  isDemo: boolean;
  onDraftForSpoke: (spoke: SpokeKey) => void;
  onRunAgentFromStatus: (agentId: Exclude<AgentId, 'quick_draft'>, spokeKey: SpokeKey) => void;
  onRunRathaCheck: () => void;
  onApproveTask: (task: AgentTask, editedContent?: string) => Promise<void>;
  onRejectTask: (taskId: string) => Promise<void>;
  onSaveTaskEdit: (taskId: string, content: string) => Promise<void>;
  onOpenTasksTab: () => void;
  onOpenPersonasTab: (personaId?: string) => void;
  onOpenSitePreview?: (siteId: string) => void;
  onCreateDraft?: (draft: CreatedAgentDraftPayload) => Promise<void>;
  initialHubView?: 'wheel' | 'storefront3d';
}

export function HomeTab({
  language,
  business,
  scores,
  tasks,
  personas,
  isDemo,
  onDraftForSpoke,
  onRunAgentFromStatus,
  onRunRathaCheck,
  onApproveTask,
  onRejectTask,
  onSaveTaskEdit,
  onOpenTasksTab,
  onOpenPersonasTab,
  onOpenSitePreview,
  onCreateDraft,
  initialHubView = 'wheel',
}: HomeTabProps) {
  const copy = tCopy(language);
  const isHi = language === 'hi';
  const [expanded3D, setExpanded3D] = useState(initialHubView === 'storefront3d');
  const [storefrontLoading, setStorefrontLoading] = useState(true);
  const [selectedSpoke, setSelectedSpoke] = useState<SpokeKey>('gbp');
  const [activePersonaModalId, setActivePersonaModalId] = useState<string | null>(null);
  // Track recently approved task IDs during this session so they stay visible in "This week's 3 tasks" with Copy / Open buttons
  const [recentlyApprovedIds, setRecentlyApprovedIds] = useState<string[]>([]);

  useEffect(() => {
    setExpanded3D(initialHubView === 'storefront3d');
  }, [initialHubView]);

  // Brief architectural placeholder hydration when switching businesses or entering Home
  useEffect(() => {
    setStorefrontLoading(true);
    const timer = window.setTimeout(() => {
      setStorefrontLoading(false);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [business.id, isDemo]);

  const latest = scores.find((s) => s.isLatest) || scores[0];
  const previous = scores.length > 1 ? scores.find((s) => s.id !== latest?.id) || null : null;

  // Empty state if user has a business profile but hasn't completed their first Ratha Check yet
  if (!latest) {
    return (
      <div className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-6 sm:p-10 max-w-2xl mx-auto text-center space-y-5 mt-4">
        <div className="w-14 h-14 rounded-2xl bg-[#EFE8DA] flex items-center justify-center mx-auto">
          <Compass className="w-7 h-7 text-[#C2590A]" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#5E6882]">
            {business.name} · {business.locality}, {business.city}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541]">
            {isHi ? 'अपना पहला रथ चेक चलाएँ' : 'Run your first Ratha Check'}
          </h1>
          <p className="text-sm sm:text-base text-[#434E6B] leading-relaxed">
            {isHi
              ? 'हम गूगल सर्च और मैप्स पर आपका बिज़नेस, वेबसाइट और प्रतिस्पर्धी जाँचकर आपकी 8 तीलियों का स्कोर तैयार करेंगे।'
              : 'We will look up your business on Google Search and Maps, check your website and links, and build your 8-spoke chariot score.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onRunRathaCheck}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#C2590A] text-white text-sm font-semibold hover:bg-[#9A4407] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4 shrink-0" />
          <span>{isHi ? 'रथ चेक शुरू करें' : 'Start Ratha Check'}</span>
        </button>
      </div>
    );
  }

  const selectedWheel: WheelKey =
    (['found', 'chosen', 'contacted'] as WheelKey[]).find((w) =>
      WHEEL_SPOKES[w].includes(selectedSpoke)
    ) || 'found';
  const selectedScore = latest.spokes[selectedSpoke];
  const prevSelectedScore = previous ? previous.spokes[selectedSpoke] : null;
  const spokeDelta = prevSelectedScore !== null ? selectedScore - prevSelectedScore : null;
  const rathaDelta = previous ? latest.rathaScore - previous.rathaScore : null;

  const selectedDetail = latest.spokeDetails?.[selectedSpoke];
  const bestCompScore =
    typeof selectedDetail?.bestCompetitorScore === 'number'
      ? Math.max(0, Math.min(100, Math.round(selectedDetail.bestCompetitorScore)))
      : null;
  const subChecks = selectedDetail?.subChecks || [];

  const wheelCards: Array<{ key: WheelKey; score: number }> = [
    { key: 'found', score: latest.foundScore },
    { key: 'chosen', score: latest.chosenScore },
    { key: 'contacted', score: latest.contactedScore },
  ];

  const insightText = isDemo
    ? getDemoSpokeInsight(selectedSpoke, language)
    : isHi
    ? `आपकी "${copy.spokes[selectedSpoke].full}" तीली अभी ${selectedScore}/100 पर है। नीचे दिए गए अधूरे बिंदुओं में से एक सुधारने पर यह स्कोर तेज़ी से बढ़ेगा।`
    : `Your ${copy.spokes[selectedSpoke].full} spoke is at ${selectedScore}/100. Fixing one failed check below is the fastest way to lift it.`;

  const competitors = latest.competitors || [];
  const topFixes = latest.topFixes || [];
  const sources = latest.sources || [];

  // Build sorted Competitor Race entries (User + Named Competitors)
  const raceEntries = [
    {
      id: 'self',
      name: business.name,
      isSelf: true,
      rathaScore: latest.rathaScore,
      estimatedRating: null as number | null,
      estimatedReviewCount: null as number | null,
      profileCompleteness: isHi ? 'आपका बिज़नेस' : 'Your business',
      grounded: true,
    },
    ...competitors.map((comp, idx) => ({
      id: `comp_${idx}`,
      name: comp.name,
      isSelf: false,
      rathaScore: comp.rathaScore,
      estimatedRating: comp.estimatedRating,
      estimatedReviewCount: comp.estimatedReviewCount,
      profileCompleteness: comp.profileCompleteness,
      grounded: Boolean(comp.grounded),
    })),
  ].sort((a, b) => b.rathaScore - a.rathaScore);

  const streak = computeWeeklyStreak(business.activeWeeks || []);

  // Pick "This week's 3 tasks": pending drafts + tasks just approved in this session (up to 3 total)
  const weeklyCandidates = tasks.filter(
    (t) => t.status === 'draft' || recentlyApprovedIds.includes(t.id)
  );
  const fallbackApproved =
    weeklyCandidates.length < 3
      ? tasks.filter(
          (t) =>
            t.status === 'approved' &&
            !weeklyCandidates.some((w) => w.id === t.id)
        )
      : [];
  const weeklyThreeTasks = [...weeklyCandidates, ...fallbackApproved].slice(0, 3);

  async function handleHomeApprove(task: AgentTask, editedContent?: string) {
    setRecentlyApprovedIds((prev) => (prev.includes(task.id) ? prev : [task.id, ...prev]));
    await onApproveTask(task, editedContent);
  }

  return (
    <div className="space-y-6">
      {/* Business Title Strip + Re-check Button */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#46506B]">
            <span>{business.category}</span>
            {business.segment && (
              <>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span className="font-semibold text-[#A84906]">{business.segment}</span>
              </>
            )}
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 inline shrink-0" aria-hidden="true" />
              {business.locality}, {business.city}
            </span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541]">
            {business.name}
          </h1>
        </div>

        <button
          type="button"
          onClick={onRunRathaCheck}
          aria-label={copy.updateCheckBtn}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FCF9F4] border border-[#E4DAC9] text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] transition-colors inline-flex items-center justify-center gap-2 self-start sm:self-auto whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className="w-4 h-4 text-[#A84906] shrink-0" aria-hidden="true" />
          <span>{copy.updateCheckBtn}</span>
        </button>
      </div>

      {/* Main Digital Ratha & 3D Storefront Hero Stage: Prominent Side-by-Side Cards */}
      <div
        className={
          expanded3D
            ? 'grid grid-cols-1 gap-6 items-stretch'
            : 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch'
        }
      >
        {/* Left Prominent Card: Digital Ratha Wheel & Tapped Spoke Detail */}
        <section
          aria-label={isHi ? 'डिजिटल रथ चक्र और तीली स्कोर' : 'Digital Ratha Wheel and Spoke Health'}
          className={`${
            expanded3D ? 'order-2' : 'xl:col-span-6'
          } bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-6`}
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#EFE8DA]">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#A84906]">
                  {isHi
                    ? 'आपका डिजिटल रथ · 8 तीलियाँ, 3 पहिए'
                    : 'Your Digital Ratha · 8 spokes, 3 wheels'}
                </p>
                <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C2541]">
                  {isHi ? 'डिजिटल रथ चक्र और तीली स्कोर' : 'Digital Ratha Wheel & Spoke Health'}
                </h2>
              </div>
              <div className="text-right">
                <span className="font-display text-2xl sm:text-3xl font-bold text-[#1C2541] tabular-nums">
                  {latest.rathaScore}
                </span>
                <span className="text-xs font-medium text-[#5E6882] tabular-nums ml-1">
                  {copy.outOf100}
                </span>
              </div>
            </div>

            {/* 8-Spoke SVG Wheel */}
            <div className="flex flex-col items-center">
              <RathaWheelSvg
                spokes={latest.spokes}
                rathaScore={latest.rathaScore}
                language={language}
                selectedSpoke={selectedSpoke}
                onSelectSpoke={setSelectedSpoke}
              />
              <p className="text-xs text-[#5E6882] text-center mt-2">{copy.tapSpokeHint}</p>

              {/* Ratha Summary Line beneath wheel */}
              <div className="w-full mt-4 pt-3.5 border-t border-[#EFE8DA] flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#1C2541]">
                  {copy.rathaScore}:{' '}
                  <strong className="tabular-nums">{latest.rathaScore}/100</strong>
                </span>
                <p className="text-xs font-semibold text-[#C2590A]">
                  {latest.periodLabel}
                  {rathaDelta !== null && (
                    <>
                      <span aria-hidden="true" className="mx-1.5 text-[#CFC1AA]">·</span>
                      <span className="tabular-nums text-[#0F766E]">
                        {rathaDelta >= 0 ? `+${rathaDelta}` : rathaDelta}{' '}
                        {isHi ? 'पिछली जाँच से' : 'vs last check'}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Tapped Spoke Detail Panel */}
            <div className="pt-4 border-t border-[#EFE8DA] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p
                  className="text-xs font-semibold"
                  style={{ color: WHEEL_COLORS[selectedWheel].hex }}
                >
                  {copy.wheels[selectedWheel].name}
                  <span aria-hidden="true" className="mx-1.5 text-[#CFC1AA]">·</span>
                  <span className="text-[#5E6882]">
                    {isHi ? 'तीली विवरण' : 'Spoke detail'}
                  </span>
                </p>
                {spokeDelta !== null && (
                  <span className="text-xs font-medium text-[#5E6882] tabular-nums">
                    {spokeDelta >= 0 ? `+${spokeDelta}` : spokeDelta} {isHi ? 'अंक' : 'pts'}
                  </span>
                )}
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-lg sm:text-xl font-semibold text-[#1C2541]">
                  {copy.spokes[selectedSpoke].full}
                </h3>
                <span
                  className="font-display text-2xl font-bold tabular-nums"
                  style={{ color: WHEEL_COLORS[selectedWheel].hex }}
                >
                  {selectedScore}
                  <span className="text-xs font-normal text-[#5E6882]">/100</span>
                </span>
              </div>

              {/* Progress Bar with Best Competitor Marker */}
              <div className="space-y-2 pt-1">
                <div className="relative h-3 w-full rounded-full bg-[#EFE8DA]">
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{
                      width: `${selectedScore}%`,
                      backgroundColor: WHEEL_COLORS[selectedWheel].hex,
                    }}
                  />
                  {bestCompScore !== null && (
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                      style={{ left: `${bestCompScore}%` }}
                      title={
                        isHi
                          ? `शीर्ष प्रतिस्पर्धी: ${bestCompScore}/100`
                          : `Best competitor: ${bestCompScore}/100`
                      }
                    >
                      <span className="w-1 h-5 rounded-full bg-[#1C2541] ring-2 ring-[#FCF9F4]" />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#434E6B] tabular-nums">
                  <span>
                    <strong className="text-[#1C2541]">{isHi ? 'आप:' : 'You:'}</strong>{' '}
                    {selectedScore}/100
                  </span>
                  {bestCompScore !== null && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C2541]">
                      <span className="w-2 h-2 rounded-full bg-[#1C2541] inline-block" />
                      {isHi ? 'शीर्ष प्रतिस्पर्धी:' : 'Best competitor:'} {bestCompScore}/100
                    </span>
                  )}
                </div>
              </div>

              {/* 2–4 Sub-checks List (Passed / Failed + one-line reason) */}
              {subChecks.length > 0 ? (
                <div className="pt-3 border-t border-[#EFE8DA] space-y-2">
                  <p className="text-xs font-semibold text-[#5E6882]">
                    {isHi ? 'जाँच के बिंदु' : 'What we checked'}
                  </p>
                  <ul className="divide-y divide-[#EFE8DA]">
                    {subChecks.map((check, idx) => (
                      <li key={`${selectedSpoke}_chk_${idx}`} className="py-2 first:pt-0 last:pb-0">
                        <div className="flex items-start gap-2.5">
                          {check.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 text-[#B8432E] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="text-sm font-semibold text-[#1C2541]">
                                {check.label}
                              </span>
                              <span
                                className={`text-xs font-semibold ${
                                  check.passed ? 'text-[#0F766E]' : 'text-[#B8432E]'
                                }`}
                              >
                                {check.passed
                                  ? isHi
                                    ? 'पास'
                                    : 'Passed'
                                  : isHi
                                  ? 'सुधार ज़रूरी'
                                  : 'Needs work'}
                              </span>
                            </div>
                            <p className="text-xs text-[#434E6B] leading-relaxed">
                              {check.reason}
                            </p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-[#384466] leading-relaxed pt-1">{insightText}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onDraftForSpoke(selectedSpoke)}
            aria-label={`${copy.draftTaskForSpoke}: ${copy.spokes[selectedSpoke].full}`}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#A84906] text-white text-sm font-semibold hover:bg-[#873A04] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{copy.draftTaskForSpoke}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </section>

        {/* Right Prominent Card: Interactive 3D Storefront & Map Tile right next to the Ratha Wheel */}
        <section
          aria-label={isHi ? '3D दुकान दृश्य' : '3D Storefront View'}
          className={`${
            expanded3D ? 'order-1' : 'xl:col-span-6'
          } bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EFE8DA]">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-semibold text-[#A84906] inline-flex items-center gap-1.5">
                <Box className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isHi
                    ? '3D रथ दृश्य · आधुनिक मैप्स व एआई खोज झलक'
                    : '3D Chariot View · Spatial Maps & AI Discovery'}
                </span>
              </p>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C2541]">
                {isHi ? '3D दुकान दृश्य (Interactive 3D Studio)' : '3D Storefront View'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setExpanded3D((prev) => !prev)}
              aria-pressed={expanded3D}
              aria-label={
                expanded3D
                  ? isHi
                    ? 'साइड-बाई-साइड दृश्य पर लौटें'
                    : 'Return 3D storefront to side-by-side view'
                  : isHi
                  ? '3D स्टूडियो को पूरी चौड़ाई में खोलें'
                  : 'Expand 3D storefront studio full width'
              }
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              {expanded3D ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-[#A84906]" aria-hidden="true" />
                  <span>{isHi ? 'कॉम्पैक्ट दृश्य' : 'Side-by-side'}</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-[#A84906]" aria-hidden="true" />
                  <span>{isHi ? 'बड़ा दृश्य' : 'Expand 3D'}</span>
                </>
              )}
            </button>
          </div>

          <Storefront3DTile
            language={language}
            business={business}
            spokes={latest.spokes}
            rathaScore={latest.rathaScore}
            isDemo={isDemo}
            isLoading={storefrontLoading}
            compact={!expanded3D}
            onDraftForSpoke={onDraftForSpoke}
            onSaveTileAsDraft={onCreateDraft}
            onOpenTasksTab={onOpenTasksTab}
          />
        </section>
      </div>

      {/* Full-Width Score Trend Sparklines for all 8 Spokes */}
      <section
        aria-label={isHi ? 'सभी 8 तीलियों का स्कोर और रुझान' : 'All 8 spoke scores and trends'}
        className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-4"
      >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-base sm:text-lg font-semibold text-[#1C2541]">
                {isHi ? 'सभी 8 तीलियों का स्कोर और रुझान' : 'All 8 spoke scores & trends'}
              </h3>
              <p className="text-xs text-[#46506B]">
                {isHi
                  ? 'किसी भी तीली पर टैप करें — हर स्कोर संख्या और ट्रेंड लाइन के साथ दिखता है।'
                  : 'Tap any spoke to inspect its checks — every score is shown as a number with its trend.'}
              </p>
            </div>
            <span className="text-xs font-medium text-[#46506B] tabular-nums">
              {scores.length}{' '}
              {isHi
                ? 'जाँच का इतिहास'
                : scores.length === 1
                ? 'check recorded'
                : 'checks recorded'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SPOKE_ORDER.map((meta) => {
              const palette = WHEEL_COLORS[meta.wheel];
              const isActive = selectedSpoke === meta.key;
              const currentVal = latest.spokes[meta.key];
              // Chronological series oldest -> newest
              const historyValues = [...scores]
                .reverse()
                .map((snap) => snap.spokes[meta.key] ?? 0);
              const firstVal = historyValues[0] ?? currentVal;
              const delta = currentVal - firstVal;

              return (
                <button
                  key={`spark_${meta.key}`}
                  type="button"
                  onClick={() => setSelectedSpoke(meta.key)}
                  aria-pressed={isActive}
                  aria-label={`${copy.spokes[meta.key].full}: ${currentVal} ${copy.outOf100}${
                    scores.length > 1
                      ? `, ${delta >= 0 ? `+${delta}` : delta} ${isHi ? 'बदलाव' : 'change'}`
                      : ''
                  }`}
                  className={`p-3.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-2 cursor-pointer ${
                    isActive
                      ? 'bg-[#EFE8DA] border-[#A84906]'
                      : 'bg-[#F6F1E7] border-[#E4DAC9] hover:bg-[#EFE8DA]/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1C2541] leading-snug">
                      {copy.spokes[meta.key].label}
                    </span>
                    <span
                      className="text-sm font-bold tabular-nums shrink-0"
                      style={{ color: palette.hex }}
                    >
                      {currentVal}/100
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <SpokeSparkline
                      values={historyValues}
                      color={palette.hex}
                      label={copy.spokes[meta.key].full}
                      language={language}
                    />
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        delta > 0
                          ? 'text-[#0D665F]'
                          : delta < 0
                          ? 'text-[#A63824]'
                          : 'text-[#46506B]'
                      }`}
                    >
                      {scores.length > 1
                        ? delta >= 0
                          ? `+${delta}`
                          : `${delta}`
                        : isHi
                        ? 'ताज़ा'
                        : 'New'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
      </section>

      {/* Weekly Streak Counter Strip (1 Rest Week Protected) */}
      <section
        aria-label="Weekly marketing streak"
        className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#FFF3E3] border border-[#E68A1E]/25 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 text-[#C2590A]" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-xl sm:text-2xl font-bold text-[#1C2541] tabular-nums">
                {streak.streakCount}
              </span>
              <span className="text-sm font-semibold text-[#1C2541]">
                {isHi
                  ? 'सप्ताह की नियमित लय (Weekly Streak)'
                  : streak.streakCount === 1
                  ? 'week streak'
                  : 'week streak'}
              </span>
              {streak.activeThisWeek && (
                <span className="text-xs font-semibold text-[#0F766E]">
                  · {isHi ? 'इस सप्ताह पूरा' : 'Active this week'}
                </span>
              )}
            </div>
            <p className="text-xs text-[#434E6B] mt-0.5">
              {streak.streakCount === 0
                ? isHi
                  ? 'नीचे से कोई भी 1 ड्राफ़्ट मंज़ूर करें और अपनी साप्ताहिक लय शुरू करें — 1 रेस्ट वीक की छूट हमेशा साथ रहती है।'
                  : 'Approve 1 draft below to start your weekly streak — you always get 1 rest week without breaking it.'
                : streak.restWeekUsed
                ? isHi
                  ? 'आपके 1 रेस्ट वीक ने आपकी लय बचाए रखी है। इस सप्ताह 1 ड्राफ़्ट मंज़ूर कर लय जारी रखें।'
                  : 'Your 1 rest week protected your streak. Approve 1 task this week to keep it going.'
                : isHi
                ? '1 रेस्ट वीक सुरक्षित है — व्यस्त हफ़्ते में एक सप्ताह आराम लेने पर भी आपकी लय नहीं टूटेगी।'
                : '1 rest week available — taking one week off during a busy festival season won’t break your streak.'}
            </p>
          </div>
        </div>

        <div className="text-xs font-semibold text-[#0F766E] inline-flex items-center gap-1.5 shrink-0">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            {streak.restWeekAvailable
              ? isHi
                ? '1 रेस्ट वीक उपलब्ध'
                : '1 rest week ready'
              : isHi
              ? 'रेस्ट वीक उपयोग में'
              : 'Rest week active'}
          </span>
        </div>
      </section>

      {/* Personas + Desktop Agent Team Status Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section
          aria-label={isHi ? 'आपके लक्षित ग्राहक' : 'Target customer personas'}
          className="lg:col-span-6 bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-4 h-full"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#A84906]">
                {isHi ? 'ड्राफ़्ट जाँचने के लिए टैप करें' : 'Tap any customer to test a draft'}
              </p>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C2541] inline-flex items-center gap-2">
                <Users className="w-4 h-4 text-[#A84906] shrink-0" aria-hidden="true" />
                <span>{isHi ? 'आपके लक्षित ग्राहक' : 'Your target customers'}</span>
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenPersonasTab()}
              aria-label={isHi ? 'सभी ग्राहक प्रोफ़ाइल खोलें' : 'Open all customer personas'}
              className="min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#A84906] hover:bg-[#EFE8DA] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{isHi ? 'सभी देखें' : 'All personas'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {personas.length === 0 ? (
            <button
              type="button"
              onClick={() => onOpenPersonasTab()}
              aria-label={
                isHi
                  ? 'ऑनबोर्डिंग व रथ चेक से 3 ग्राहक प्रोफ़ाइल बनाएँ'
                  : 'Generate 3 customer personas from your Ratha Check'
              }
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs sm:text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-2 cursor-pointer"
            >
              <Users className="w-4 h-4 text-[#A84906]" aria-hidden="true" />
              <span>
                {isHi
                  ? 'ऑनबोर्डिंग व रथ चेक से 3 ग्राहक प्रोफ़ाइल बनाएँ'
                  : 'Generate 3 customer personas from your Ratha Check'}
              </span>
            </button>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {personas.slice(0, 4).map((persona, idx) => {
                const chipColors = [
                  { text: '#0D665F', soft: '#E6F4F1' },
                  { text: '#A84906', soft: '#FFF3E3' },
                  { text: '#3730A3', soft: '#ECEBFF' },
                ][idx % 3];
                return (
                  <button
                    key={persona.id}
                    type="button"
                    onClick={() => setActivePersonaModalId(persona.id)}
                    aria-label={
                      isHi
                        ? `${persona.name} का कार्ड खोलें और ड्राफ़्ट जाँचें`
                        : `Open ${persona.name} persona card and test drafts`
                    }
                    className="w-full min-h-[52px] px-3.5 py-2.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] hover:border-[#A84906]/50 hover:bg-[#EFE8DA] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-lg text-xs font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: chipColors.soft, color: chipColors.text }}
                        aria-hidden="true"
                      >
                        {getPersonaInitials(persona.name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[#1C2541] leading-tight">
                          {persona.name}
                          {persona.age ? (
                            <span className="font-normal text-[#46506B] tabular-nums">
                              {' '}· {persona.age}
                            </span>
                          ) : null}
                        </span>
                        <span className="block text-xs text-[#46506B] truncate">
                          {persona.roleTag || persona.neighbourhood || persona.preferredChannel}
                        </span>
                      </span>
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#A84906] shrink-0" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <div className="lg:col-span-6">
          <AgentTeamStatusPanel
            language={language}
            tasks={tasks}
            onRunAgent={onRunAgentFromStatus}
          />
        </div>
      </div>

      {/* Plain Grounding Status Notice */}
      {latest.groundingNotice && (
        <section
          aria-label="Audit source note"
          className={`rounded-2xl border px-4 py-3.5 sm:px-5 sm:py-4 text-sm ${
            latest.groundingFound === false
              ? 'bg-[#FFF7ED] border-[#FDBA74] text-[#7C2D12]'
              : 'bg-[#FCF9F4] border-[#E4DAC9] text-[#384466]'
          }`}
        >
          <div className="flex items-start gap-3">
            {latest.groundingFound === false ? (
              <AlertCircle className="w-4 h-4 text-[#C2590A] shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
            )}
            <div className="space-y-2 min-w-0 flex-1">
              <p className="leading-relaxed">
                <strong className="font-semibold">
                  {latest.groundingFound === false
                    ? isHi
                      ? 'ऑनलाइन सूची नहीं मिली:'
                      : 'No public listing found:'
                    : isHi
                    ? 'लाइव जाँच सारांश:'
                    : 'Live lookup note:'}
                </strong>{' '}
                {latest.groundingNotice}
              </p>

              {sources.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs">
                  <span className="font-semibold text-[#5E6882]">
                    {isHi ? 'देखे गए स्रोत:' : 'Sources checked:'}
                  </span>
                  {sources.slice(0, 6).map((src, idx) => (
                    <a
                      key={`${src.uri}_${idx}`}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline break-all"
                    >
                      <span>{src.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* This Week's 3 Tasks from the Agent Team Queue */}
      <section aria-label="This week's 3 tasks" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#C2590A]">
              {isHi
                ? 'स्वर्ण नियम: एआई केवल ड्राफ़्ट लिखता है · आप मंज़ूर करते हैं'
                : 'Golden Rule: AI agents only draft · You decide'}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C2541]">
              {isHi ? 'इस सप्ताह के 3 कार्य' : "This week's 3 tasks"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenTasksTab}
            aria-label={isHi ? 'सभी 6 एजेंट और कार्य खोलें' : 'Open 6-Agent Team and approval queue'}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FCF9F4] border border-[#E4DAC9] text-xs sm:text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>{isHi ? 'सभी 6 एजेंट और कार्य खोलें' : 'Open 6-Agent Team & queue'}</span>
            <ArrowRight className="w-4 h-4 text-[#A84906] shrink-0" aria-hidden="true" />
          </button>
        </div>

        {weeklyThreeTasks.length === 0 ? (
          <div className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-6 text-center space-y-3">
            <p className="text-sm text-[#46506B]">
              {isHi
                ? 'अभी कतार में कोई ड्राफ़्ट नहीं है। अपनी 6-एजेंट टीम से नया साप्ताहिक ड्राफ़्ट बनवाएँ।'
                : 'No drafts waiting in your queue right now. Ask your 6-agent team to prepare fresh drafts for this week.'}
            </p>
            <button
              type="button"
              onClick={onOpenTasksTab}
              aria-label={isHi ? 'एजेंट टीम खोलें' : 'Run an AI Agent'}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#A84906] text-white text-sm font-semibold hover:bg-[#873A04] cursor-pointer"
            >
              {isHi ? 'एजेंट टीम खोलें' : 'Run an AI Agent'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {weeklyThreeTasks.map((task) => (
              <TaskActionCard
                key={task.id}
                task={task}
                business={business}
                language={language}
                isDemo={isDemo}
                compact
                onApprove={handleHomeApprove}
                onReject={onRejectTask}
                onSaveEdit={onSaveTaskEdit}
                onOpenSitePreview={onOpenSitePreview}
              />
            ))}
          </div>
        )}
      </section>

      {/* Competitor Race Strip: Your Ratha Score vs Named Competitors */}
      <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#C2590A] shrink-0" />
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C2541]">
              {isHi ? 'प्रतिस्पर्धी दौड़ (Competitor Race)' : 'Competitor race'}
            </h2>
          </div>
          <p className="text-xs text-[#5E6882]">
            {isHi
              ? 'आपका रथ स्कोर बनाम आपके इलाक़े के प्रतिस्पर्धी'
              : 'Your Ratha Score alongside nearby competitors'}
          </p>
        </div>

        {competitors.length === 0 ? (
          <p className="text-sm text-[#434E6B] leading-relaxed">
            {isHi
              ? 'अभी कोई प्रतिस्पर्धी नामित नहीं है। जब आप अपने टॉप 3 प्रतिस्पर्धी जोड़ेंगे, तो यहाँ उनकी रेटिंग, रिव्यू और रथ स्कोर की सीधी तुलना दिखेगी।'
              : 'No competitors were named yet. Add your top 3 local competitors to benchmark your Ratha Score, rating, and profile completeness here.'}
          </p>
        ) : (
          <div className="divide-y divide-[#EFE8DA]">
            {raceEntries.map((entry, idx) => (
              <div
                key={entry.id}
                className={`py-3.5 first:pt-1 last:pb-1 space-y-2 ${
                  entry.isSelf ? 'bg-[#F6F1E7]/70 -mx-3 px-3 rounded-xl' : ''
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <span className="text-xs font-bold text-[#5E6882] tabular-nums w-5 shrink-0">
                      #{idx + 1}
                    </span>
                    <span
                      className={`text-sm sm:text-base font-semibold truncate ${
                        entry.isSelf ? 'text-[#C2590A]' : 'text-[#1C2541]'
                      }`}
                    >
                      {entry.name}
                    </span>
                    {entry.isSelf && (
                      <span className="text-xs font-semibold text-[#C2590A]">
                        · {isHi ? 'आप' : 'You'}
                      </span>
                    )}
                  </div>

                  <span
                    className={`font-display text-lg font-bold tabular-nums ${
                      entry.isSelf ? 'text-[#C2590A]' : 'text-[#1C2541]'
                    }`}
                  >
                    {entry.rathaScore}
                    <span className="text-xs font-normal text-[#5E6882]">/100</span>
                  </span>
                </div>

                {/* Race Progress Bar */}
                <div className="h-2.5 w-full rounded-full bg-[#EFE8DA] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${entry.rathaScore}%`,
                      backgroundColor: entry.isSelf ? '#C2590A' : '#434E6B',
                    }}
                  />
                </div>

                {/* Benchmark Metadata: Rating · Review Count · Profile Completeness */}
                {!entry.isSelf && (
                  <p className="text-xs text-[#434E6B] flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="inline-flex items-center gap-1 font-medium text-[#1C2541] tabular-nums">
                      <Star className="w-3.5 h-3.5 text-[#E68A1E] shrink-0" />
                      {entry.estimatedRating !== null
                        ? `${entry.estimatedRating.toFixed(1)} / 5`
                        : isHi
                        ? 'रेटिंग नहीं मिली'
                        : 'Rating not found'}
                    </span>
                    <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
                    <span className="tabular-nums">
                      {entry.estimatedReviewCount !== null
                        ? isHi
                          ? `${entry.estimatedReviewCount} रिव्यू`
                          : `${entry.estimatedReviewCount} reviews`
                        : isHi
                        ? 'रिव्यू संख्या उपलब्ध नहीं'
                        : 'Reviews not found'}
                    </span>
                    <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
                    <span>
                      {isHi ? 'प्रोफ़ाइल:' : 'Profile:'}{' '}
                      <strong className="font-semibold text-[#1C2541]">
                        {entry.profileCompleteness}
                      </strong>
                    </span>
                    {!entry.grounded && (
                      <>
                        <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
                        <span className="text-[#5E6882]">
                          {isHi ? 'ऑनलाइन डेटा नहीं मिला' : 'Not verified online'}
                        </span>
                      </>
                    )}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Top 3 Fixes Ranked by Impact */}
      {topFixes.length > 0 && (
        <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C2541]">
              {isHi ? 'सबसे बड़े 3 सुधार (असर के क्रम में)' : 'Top 3 fixes, ranked by impact'}
            </h2>
            <p className="text-xs sm:text-sm text-[#434E6B]">
              {isHi
                ? 'पहले इन तीन कामों से शुरुआत करें — हर सुधार के लिए एआई सहायक ड्राफ़्ट लिख सकता है।'
                : 'Start with these three moves in order — tap any fix to have an AI helper draft it for your approval.'}
            </p>
          </div>

          <div className="divide-y divide-[#EFE8DA]">
            {topFixes.slice(0, 3).map((fix, idx) => {
              const wheelKey: WheelKey =
                (['found', 'chosen', 'contacted'] as WheelKey[]).find((w) =>
                  WHEEL_SPOKES[w].includes(fix.spokeKey)
                ) || 'found';
              const palette = WHEEL_COLORS[wheelKey];

              return (
                <div
                  key={`${fix.spokeKey}_${idx}`}
                  className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="font-display text-xl font-bold text-[#C2590A] tabular-nums shrink-0 leading-tight pt-0.5">
                      0{fix.rank || idx + 1}
                    </span>
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-semibold" style={{ color: palette.hex }}>
                        {copy.spokes[fix.spokeKey]?.full || fix.spokeKey}
                        <span aria-hidden="true" className="mx-1.5 text-[#CFC1AA]">·</span>
                        <span className="text-[#0F766E]">{fix.impactLabel}</span>
                      </p>
                      <h3 className="text-base font-semibold text-[#1C2541]">{fix.title}</h3>
                      <p className="text-sm text-[#434E6B] leading-relaxed">{fix.reason}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDraftForSpoke(fix.spokeKey)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs sm:text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                  >
                    <span>{isHi ? 'ड्राफ़्ट बनाएँ' : 'Draft fix'}</span>
                    <ArrowRight className="w-4 h-4 text-[#C2590A] shrink-0" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3 Wheel Cards: Found / Chosen / Contacted */}
      <section aria-label="Three wheels of the Digital Ratha" className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {wheelCards.map(({ key, score }) => {
          const palette = WHEEL_COLORS[key];
          const wheelCopy = copy.wheels[key];
          const wheelSpokes = WHEEL_SPOKES[key];

          return (
            <div
              key={key}
              className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold" style={{ color: palette.hex }}>
                    {wheelSpokes.length} {copy.spokesLabel}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#1C2541]">
                    {wheelCopy.name}
                  </h3>
                  <p className="text-xs text-[#434E6B] leading-relaxed">{wheelCopy.plainDesc}</p>
                </div>

                <div
                  className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center shrink-0"
                  style={{ backgroundColor: palette.softHex }}
                >
                  <span
                    className="font-display text-2xl font-bold tabular-nums leading-none"
                    style={{ color: palette.hex }}
                  >
                    {score}
                  </span>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#EFE8DA]">
                {wheelSpokes.map((spokeKey) => {
                  const val = latest.spokes[spokeKey];
                  const isActive = selectedSpoke === spokeKey;
                  const spokeBestComp = latest.spokeDetails?.[spokeKey]?.bestCompetitorScore;
                  return (
                    <button
                      key={spokeKey}
                      type="button"
                      onClick={() => setSelectedSpoke(spokeKey)}
                      className={`w-full text-left p-2.5 -mx-2.5 rounded-xl transition-colors cursor-pointer ${
                        isActive ? 'bg-[#EFE8DA]' : 'hover:bg-[#F6F1E7]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-sm mb-1.5">
                        <span className="font-medium text-[#1C2541]">
                          {copy.spokes[spokeKey].label}
                        </span>
                        <span
                          className="font-semibold tabular-nums"
                          style={{ color: palette.hex }}
                        >
                          {val}
                        </span>
                      </div>
                      <div className="relative h-2 w-full rounded-full bg-[#E4DAC9]/70">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${val}%`,
                            backgroundColor: palette.hex,
                          }}
                        />
                        {typeof spokeBestComp === 'number' && (
                          <span
                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1 h-3 rounded-full bg-[#1C2541]"
                            style={{ left: `${Math.max(0, Math.min(100, spokeBestComp))}%` }}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      {/* Score History Strip */}
      {scores.length > 0 && (
        <section className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#C2590A] shrink-0" />
              <h3 className="font-display text-lg font-semibold text-[#1C2541]">
                {copy.scoreHistoryTitle}
              </h3>
            </div>
            <span className="text-xs text-[#5E6882] tabular-nums">
              {scores.length} {isHi ? 'जाँच सहेजी गईं' : scores.length === 1 ? 'check saved' : 'checks saved'}
            </span>
          </div>

          <div className="divide-y divide-[#EFE8DA]">
            {scores.slice(0, 8).map((snap) => (
              <div
                key={snap.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="font-medium text-[#1C2541]">
                  {snap.periodLabel}
                  {snap.isLatest && (
                    <span className="ml-2 text-xs font-semibold text-[#C2590A]">
                      · {isHi ? 'ताज़ा' : 'Latest'}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm tabular-nums text-[#434E6B]">
                  <span>
                    <strong className="text-[#1C2541]">{snap.rathaScore}</strong>{' '}
                    {copy.rathaScore}
                  </span>
                  <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
                  <span style={{ color: WHEEL_COLORS.found.hex }}>
                    {copy.wheels.found.name.split(' ')[0]} {snap.foundScore}
                  </span>
                  <span style={{ color: WHEEL_COLORS.chosen.hex }}>
                    {copy.wheels.chosen.name.split(' ')[0]} {snap.chosenScore}
                  </span>
                  <span style={{ color: WHEEL_COLORS.contacted.hex }}>
                    {copy.wheels.contacted.name.split(' ')[0]} {snap.contactedScore}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Persona Card Modal opened from Home Persona Chips */}
      {activePersonaModalId && (() => {
        const modalIndex = personas.findIndex((p) => p.id === activePersonaModalId);
        const modalPersona = modalIndex >= 0 ? personas[modalIndex] : personas[0];
        if (!modalPersona) return null;
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={modalPersona.name}
            className="fixed inset-0 z-50 bg-[#1C2541]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setActivePersonaModalId(null)}
          >
            <div
              className="w-full max-w-3xl max-h-[92vh] bg-[#F6F1E7] border border-[#E4DAC9] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Top Bar with Persona Switcher + Close */}
              <div className="px-4 py-3 sm:px-5 bg-[#FCF9F4] border-b border-[#E4DAC9] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
                  {personas.slice(0, 4).map((p) => {
                    const active = p.id === modalPersona.id;
                    return (
                      <button
                        key={`modal_chip_${p.id}`}
                        type="button"
                        onClick={() => setActivePersonaModalId(p.id)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#C2590A] text-white border-[#C2590A]'
                            : 'bg-[#F6F1E7] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                        }`}
                      >
                        {p.name}
                        {p.age ? ` · ${p.age}` : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const id = modalPersona.id;
                      setActivePersonaModalId(null);
                      onOpenPersonasTab(id);
                    }}
                    className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-[#C2590A] hover:underline cursor-pointer"
                  >
                    <span>{isHi ? 'ग्राहक टैब खोलें' : 'Open Personas tab'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePersonaModalId(null)}
                    aria-label={isHi ? 'बंद करें' : 'Close'}
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#434E6B] hover:bg-[#EFE8DA] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Full Persona Card + Ask [name] Box */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                <PersonaCard
                  key={modalPersona.id}
                  persona={modalPersona}
                  index={modalIndex >= 0 ? modalIndex : 0}
                  business={business}
                  language={language}
                  recentDrafts={tasks.filter((t) => t.status === 'draft' || t.status === 'approved').slice(0, 3)}
                />
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
