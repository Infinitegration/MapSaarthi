import { useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  BusinessProfile,
  Language,
  RathaCheckAuditPayload,
  SPOKE_ORDER,
  WHEEL_COLORS,
} from '../types/ratha';
import { tCopy } from '../data/i18n';
import { AiErrorBanner } from './AiErrorBanner';

interface RathaBuildingScreenProps {
  language: Language;
  business: BusinessProfile;
  isDemo: boolean;
  onComplete: (audit: RathaCheckAuditPayload) => Promise<void>;
  onCancel?: () => void;
  demoAuditFallback?: () => RathaCheckAuditPayload;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

const STEP_CAPTIONS: Array<{ en: string; hi: string }> = [
  {
    en: 'Looking up your Google Business Profile on Maps...',
    hi: 'गूगल मैप्स पर आपकी बिज़नेस प्रोफ़ाइल खोजी जा रही है...',
  },
  {
    en: 'Checking how easily nearby customers find you in Search...',
    hi: 'लोकल गूगल सर्च में आपकी मौजूदगी जाँची जा रही है...',
  },
  {
    en: 'Testing whether AI assistants recognise your business...',
    hi: 'जाँचा जा रहा है कि एआई उत्तरों में आपका नाम आता है या नहीं...',
  },
  {
    en: 'Checking customer reviews and public trust signals...',
    hi: 'ग्राहक रिव्यू और भरोसे के संकेत देखे जा रहे हैं...',
  },
  {
    en: 'Inspecting your website readiness for mobile phones...',
    hi: 'मोबाइल पर आपकी वेबसाइट की तैयारी जाँची जा रही है...',
  },
  {
    en: 'Evaluating your local content and brand voice...',
    hi: 'आपके लोकल कंटेंट और ब्रांड अंदाज़ का आकलन हो रहा है...',
  },
  {
    en: 'Checking how smoothly customers can reach you on WhatsApp...',
    hi: 'व्हाट्सएप और सीधे संपर्क की सुगमता जाँची जा रही है...',
  },
  {
    en: 'Benchmarking your social links and nearby competitors...',
    hi: 'सोशल लिंक और आस-पास के प्रतिस्पर्धियों से तुलना हो रही है...',
  },
];

export function RathaBuildingScreen({
  language,
  business,
  isDemo,
  onComplete,
  onCancel,
  demoAuditFallback,
}: RathaBuildingScreenProps) {
  const copy = tCopy(language);
  const isHi = language === 'hi';

  const [prefersReducedMotion] = useState(() => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });

  // Reveal 1 spoke every 2.75 seconds -> 8 spokes fill in over ~22 seconds (within 20–30s window)
  const [filledCount, setFilledCount] = useState(0);
  const [auditResult, setAuditResult] = useState<RathaCheckAuditPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingResult, setSavingResult] = useState(false);
  const [runNonce, setRunNonce] = useState(0);

  const completedRef = useRef(false);

  // 1. Kick off real server-side Gemini Grounded Ratha Check (or demo refresh)
  useEffect(() => {
    let cancelled = false;
    completedRef.current = false;
    setFilledCount(0);
    setAuditResult(null);
    setError(null);

    async function runAudit() {
      if (isDemo && demoAuditFallback) {
        // Demo mode simulates live timing while returning realistic Muskaan Dental Care data
        await new Promise((resolve) => window.setTimeout(resolve, 4000));
        if (!cancelled) {
          setAuditResult(demoAuditFallback());
        }
        return;
      }

      try {
        const response = await fetch('/api/ai/ratha-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: business.name,
            category: business.category,
            locality: business.locality,
            city: business.city,
            revenueBand: business.revenueBand,
            segment: business.segment || '',
            growthGoal12m: business.growthGoal12m || business.mainGoal || '',
            hasWebsite: business.hasWebsite ?? Boolean(business.websiteUrl),
            websiteUrl: business.websiteUrl || '',
            gbpLinkOrName: business.gbpLinkOrName || '',
            socialLinks: business.socialLinks || '',
            runsAds: Boolean(business.runsAds),
            adsDetails: business.adsDetails || '',
            bestCustomers: business.bestCustomers || business.idealCustomer || '',
            topCompetitors: business.topCompetitors || '',
            whatMakesUsSpecial: business.whatMakesUsSpecial || '',
            contactChannels: business.contactChannels || [],
            weeklyMarketingTime: business.weeklyMarketingTime || '',
            brandToneWords: business.brandToneWords || [],
            language,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Could not complete the Ratha Check audit.');
        }

        if (!cancelled) {
          setAuditResult(data as RathaCheckAuditPayload);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : isHi
              ? 'रथ चेक पूरा नहीं हो सका। कृपया दोबारा प्रयास करें।'
              : 'Could not complete the Ratha Check right now. Please try again.'
          );
        }
      }
    }

    runAudit();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runNonce]);

  // 2. Spoke-by-spoke chariot building timer (~22 seconds across 8 spokes; shorter if reduced motion)
  useEffect(() => {
    if (error) return;
    const stepMs = prefersReducedMotion ? 450 : 2750;
    const interval = window.setInterval(() => {
      setFilledCount((prev) => {
        if (prev >= 8) {
          window.clearInterval(interval);
          return 8;
        }
        return prev + 1;
      });
    }, stepMs);
    return () => window.clearInterval(interval);
  }, [runNonce, error, prefersReducedMotion]);

  // 3. Auto-finish smoothly once all 8 spokes are built AND server result has arrived
  useEffect(() => {
    if (filledCount >= 8 && auditResult && !completedRef.current && !savingResult) {
      completedRef.current = true;
      setSavingResult(true);
      const timer = window.setTimeout(async () => {
        try {
          await onComplete(auditResult);
        } catch (err) {
          completedRef.current = false;
          setSavingResult(false);
          setError(
            err instanceof Error ? err.message : 'Could not save Ratha Check to Firestore.'
          );
        }
      }, 900);
      return () => window.clearTimeout(timer);
    }
  }, [filledCount, auditResult, onComplete, savingResult]);

  async function handleOpenEarly() {
    if (!auditResult || completedRef.current) return;
    completedRef.current = true;
    setSavingResult(true);
    try {
      await onComplete(auditResult);
    } catch (err) {
      completedRef.current = false;
      setSavingResult(false);
      setError(err instanceof Error ? err.message : 'Could not save Ratha Check.');
    }
  }

  const cx = 180;
  const cy = 180;
  const hubR = 38;
  const maxR = 128;

  const activeCaptionIndex = Math.min(7, filledCount);
  const activeCaption =
    filledCount >= 8
      ? isHi
        ? 'आपका डिजिटल रथ स्कोर तैयार हो रहा है...'
        : 'Finalising your Digital Ratha score and top 3 fixes...'
      : isHi
      ? STEP_CAPTIONS[activeCaptionIndex].hi
      : STEP_CAPTIONS[activeCaptionIndex].en;

  return (
    <div className="min-h-screen bg-[#F6F1E7] text-[#1C2541] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-6 sm:p-8 text-center space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#C2590A]">
            {business.name || (isHi ? 'आपका बिज़नेस' : 'Your business')}
            {business.city ? ` · ${business.locality ? `${business.locality}, ` : ''}${business.city}` : ''}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541]">
            {isHi ? 'आपका डिजिटल रथ तैयार हो रहा है' : 'Building your chariot'}
          </h1>
          <p className="text-sm text-[#434E6B] min-h-[2.5rem] flex items-center justify-center">
            {error ? (isHi ? 'जाँच में रुकावट आई' : 'Audit paused') : activeCaption}
          </p>
        </div>

        {/* Animated 8-spoke chariot wheel filling in one by one */}
        <div className="w-full max-w-[340px] mx-auto">
          <svg viewBox="0 0 360 360" className="w-full h-auto" role="img" aria-label="Building your Digital Ratha wheel">
            <circle cx={cx} cy={cy} r={maxR} fill="#F6F1E7" stroke="#E4DAC9" strokeWidth="1.5" />
            {[45, 85].map((r) => (
              <circle
                key={r}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="#E4DAC9"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
            ))}

            {SPOKE_ORDER.map((meta, idx) => {
              const isFilled = idx < filledCount;
              const isCurrent = idx === filledCount && !error;
              const color = WHEEL_COLORS[meta.wheel].hex;

              const targetScore = auditResult?.spokes?.[meta.key] ?? 68;
              const targetR = hubR + 10 + ((maxR - hubR - 14) * targetScore) / 100;
              const currentR = isFilled ? targetR : isCurrent ? hubR + 34 : hubR + 6;

              const startPt = polarToCartesian(cx, cy, hubR + 2, meta.angleDeg);
              const fullPt = polarToCartesian(cx, cy, maxR - 4, meta.angleDeg);
              const endPt = polarToCartesian(cx, cy, currentR, meta.angleDeg);
              const labelPt = polarToCartesian(cx, cy, maxR + 22, meta.angleDeg);

              return (
                <g key={meta.key}>
                  <line
                    x1={startPt.x}
                    y1={startPt.y}
                    x2={fullPt.x}
                    y2={fullPt.y}
                    stroke="#E4DAC9"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <line
                    x1={startPt.x}
                    y1={startPt.y}
                    x2={endPt.x}
                    y2={endPt.y}
                    stroke={isFilled || isCurrent ? color : '#CFC1AA'}
                    strokeWidth={isFilled ? '6.5' : isCurrent ? '5' : '3'}
                    strokeLinecap="round"
                    style={
                      prefersReducedMotion
                        ? undefined
                        : { transition: 'all 650ms cubic-bezier(0.16, 1, 0.3, 1)' }
                    }
                  />
                  {isFilled && (
                    <circle
                      cx={endPt.x}
                      cy={endPt.y}
                      r="5.5"
                      fill={color}
                      style={prefersReducedMotion ? undefined : { transition: 'all 500ms ease' }}
                    />
                  )}
                  <text
                    x={labelPt.x}
                    y={labelPt.y + 4}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight={isFilled || isCurrent ? '700' : '500'}
                    fill={isFilled ? '#1C2541' : '#46506B'}
                  >
                    {copy.spokes[meta.key].label}
                  </text>
                </g>
              );
            })}

            {/* Marigold Hub */}
            <circle cx={cx} cy={cy} r={hubR + 4} fill="#FCF9F4" stroke="#A84906" strokeWidth="2" />
            <circle cx={cx} cy={cy} r={hubR} fill="#E68A1E" stroke="#A84906" strokeWidth="1.5" />
            <text
              x={cx}
              y={cy + 6}
              textAnchor="middle"
              fill="#151C33"
              fontSize="22"
              fontWeight="700"
              className="font-display tabular-nums"
            >
              {filledCount}/8
            </text>
          </svg>
        </div>

        {/* Spoke progress checklist with numeric scores once received */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-left">
          {SPOKE_ORDER.map((meta, idx) => {
            const done = idx < filledCount;
            const numScore = auditResult?.spokes?.[meta.key];
            return (
              <div
                key={meta.key}
                className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-1.5 transition-colors ${
                  done
                    ? 'bg-[#F6F1E7] border-[#CFC1AA] text-[#1C2541]'
                    : 'bg-[#FCF9F4] border-[#EFE8DA] text-[#46506B]'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <CheckCircle2
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: done ? WHEEL_COLORS[meta.wheel].hex : '#CFC1AA' }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium">{copy.spokes[meta.key].label}</span>
                </span>
                {done && typeof numScore === 'number' && (
                  <span
                    className="font-bold tabular-nums shrink-0"
                    style={{ color: WHEEL_COLORS[meta.wheel].hex }}
                  >
                    {numScore}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {error ? (
          <div className="pt-2">
            <AiErrorBanner
              language={language}
              whatFailed={isHi ? 'रथ चेक ऑडिट विफल रहा' : 'Ratha Check audit failed'}
              detail={error}
              onRetry={() => setRunNonce((n) => n + 1)}
              retryLabel={isHi ? 'दोबारा कोशिश करें' : 'Try again'}
              secondaryAction={
                onCancel
                  ? {
                      label: isHi ? 'होम पर वापस जाएँ' : 'Back to Home',
                      onClick: onCancel,
                    }
                  : undefined
              }
            />
          </div>
        ) : (
          <div className="pt-1 flex flex-col items-center gap-2">
            <p className="text-xs text-[#46506B]">
              {isHi
                ? 'हम गूगल सर्च और मैप्स से असली जानकारी जाँच रहे हैं — इसमें लगभग 20–30 सेकंड लगते हैं।'
                : 'Checking Google Search & Maps live — takes about 20–30 seconds.'}
            </p>
            {auditResult && filledCount >= 4 && filledCount < 8 && (
              <button
                type="button"
                disabled={savingResult}
                onClick={handleOpenEarly}
                aria-label={isHi ? 'परिणाम तैयार हैं — अभी देखें' : 'Results ready — open now'}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-[#A84906] hover:bg-[#EFE8DA] transition-colors cursor-pointer"
              >
                {isHi ? 'परिणाम तैयार हैं — अभी देखें' : 'Results ready — open now'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
