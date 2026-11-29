import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import {
  Language,
  RevenueBand,
  SPOKE_ORDER,
  SpokeKey,
  SpokesMap,
  WHEEL_COLORS,
  computeWheelAndRathaScores,
} from '../types/ratha';
import { tCopy } from '../data/i18n';
import { AiErrorBanner } from './AiErrorBanner';

export interface RathaCheckSubmission {
  name: string;
  category: string;
  locality: string;
  city: string;
  revenueBand: RevenueBand;
  whatsappNumber: string;
  websiteUrl: string;
  whatMakesUsSpecial: string;
  idealCustomer: string;
  mainGoal: string;
  spokes: SpokesMap;
  starterTasks?: Array<{
    agentName: string;
    agentRole: string;
    spokeKey: SpokeKey;
    wheelKey: 'found' | 'chosen' | 'contacted';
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

interface RathaCheckModalProps {
  language: Language;
  mode: 'create_business' | 'update_scores';
  initialBusinessName?: string;
  initialSpokes?: SpokesMap;
  onClose: () => void;
  onSubmitBusiness: (data: RathaCheckSubmission) => Promise<void>;
  onSubmitScoreUpdate: (spokes: SpokesMap) => Promise<void>;
}

const DEFAULT_SPOKES: SpokesMap = {
  gbp: 60,
  seo: 40,
  aeo: 25,
  reviews: 65,
  website: 45,
  content: 35,
  whatsapp: 70,
  social: 50,
};

export function RathaCheckModal({
  language,
  mode,
  initialBusinessName,
  initialSpokes,
  onClose,
  onSubmitBusiness,
  onSubmitScoreUpdate,
}: RathaCheckModalProps) {
  const copy = tCopy(language);
  const [step, setStep] = useState<1 | 2 | 3>(mode === 'update_scores' ? 3 : 1);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(copy.categories[0]);
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('');
  const [revenueBand, setRevenueBand] = useState<RevenueBand>('under_50L');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');

  const [whatMakesUsSpecial, setWhatMakesUsSpecial] = useState('');
  const [idealCustomer, setIdealCustomer] = useState('');
  const [mainGoal, setMainGoal] = useState('');

  const [spokes, setSpokes] = useState<SpokesMap>(initialSpokes || DEFAULT_SPOKES);
  const [aiTasks, setAiTasks] = useState<RathaCheckSubmission['starterTasks']>(undefined);
  const [aiPersonas, setAiPersonas] = useState<RathaCheckSubmission['starterPersonas']>(undefined);

  const [auditing, setAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const liveCalc = computeWheelAndRathaScores(spokes);

  async function handleAiAudit() {
    setAuditing(true);
    setAuditError(null);
    try {
      const response = await fetch('/api/ai/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: name || initialBusinessName || 'Local Business',
          category,
          locality,
          city: city || 'India',
          whatMakesUsSpecial,
          idealCustomer,
          mainGoal,
          language,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Strategy audit unavailable right now.');
      }

      if (data.spokes) {
        setSpokes({
          gbp: Number(data.spokes.gbp ?? 55),
          seo: Number(data.spokes.seo ?? 40),
          aeo: Number(data.spokes.aeo ?? 30),
          reviews: Number(data.spokes.reviews ?? 60),
          website: Number(data.spokes.website ?? 45),
          content: Number(data.spokes.content ?? 35),
          whatsapp: Number(data.spokes.whatsapp ?? 65),
          social: Number(data.spokes.social ?? 45),
        });
      }

      if (Array.isArray(data.starterTasks)) {
        const validSpokes = new Set<string>(SPOKE_ORDER.map((s) => s.key));
        setAiTasks(
          data.starterTasks
            .filter((t: Record<string, unknown>) => validSpokes.has(String(t.spokeKey)))
            .slice(0, 3)
            .map((t: Record<string, unknown>) => {
              const sKey = String(t.spokeKey) as SpokeKey;
              const wheel = SPOKE_ORDER.find((s) => s.key === sKey)?.wheel || 'found';
              return {
                agentName: language === 'hi' ? 'सारथी' : 'Saarthi',
                agentRole: language === 'hi' ? 'रणनीति सहायक' : 'Growth Helper',
                spokeKey: sKey,
                wheelKey: wheel,
                title: String(t.title || 'Starter Draft'),
                reason: String(t.reason || 'Suggested from your Ratha Check.'),
                content: String(t.content || ''),
              };
            })
        );
      }

      if (Array.isArray(data.personas)) {
        setAiPersonas(
          data.personas.slice(0, 3).map((p: Record<string, unknown>) => ({
            name: String(p.name || 'Local Customer'),
            ageRange: String(p.ageRange || '25–45'),
            neighbourhood: String(p.neighbourhood || locality || city || 'Nearby'),
            summary: String(p.summary || ''),
            goals: String(p.goals || ''),
            hesitations: String(p.hesitations || ''),
            preferredChannel: String(p.preferredChannel || 'WhatsApp'),
          }))
        );
      }
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Unable to run AI audit.');
    } finally {
      setAuditing(false);
    }
  }

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (mode === 'update_scores') {
        await onSubmitScoreUpdate(spokes);
      } else {
        const defaultStarterTask = {
          agentName: language === 'hi' ? 'खोज' : 'Khoj',
          agentRole: language === 'hi' ? 'गूगल प्रोफ़ाइल सहायक' : 'Google Profile Helper',
          spokeKey: 'gbp' as SpokeKey,
          wheelKey: 'found' as const,
          title:
            language === 'hi'
              ? `${name} के लिए साप्ताहिक गूगल अपडेट`
              : `Weekly Google update for ${name}`,
          reason:
            language === 'hi'
              ? 'नियमित गूगल पोस्ट से आस-पास के ग्राहक आपको जल्दी खोज पाते हैं।'
              : 'Fresh weekly posts help nearby customers discover you on Google Maps.',
          content:
            language === 'hi'
              ? `नमस्ते ${locality} वासियों! ${name} में आपका स्वागत है। ${whatMakesUsSpecial || 'हमारी विश्वसनीय सेवा के लिए आज ही संपर्क करें।'}`
              : `Namaste ${locality}! Visit ${name} for ${whatMakesUsSpecial || 'friendly, trustworthy local service'}. Message us on WhatsApp for quick timings.`,
        };

        await onSubmitBusiness({
          name: name.trim(),
          category,
          locality: locality.trim(),
          city: city.trim(),
          revenueBand,
          whatsappNumber: whatsappNumber.trim(),
          websiteUrl: websiteUrl.trim(),
          whatMakesUsSpecial: whatMakesUsSpecial.trim(),
          idealCustomer: idealCustomer.trim(),
          mainGoal: mainGoal.trim(),
          spokes,
          starterTasks: aiTasks && aiTasks.length > 0 ? aiTasks : [defaultStarterTask],
          starterPersonas: aiPersonas,
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-[#151C33]/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-[#FCF9F4] border border-[#E4DAC9] rounded-t-3xl sm:rounded-2xl p-5 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C2590A]">
              {mode === 'update_scores'
                ? initialBusinessName
                : step === 1
                ? copy.onboarding.step1
                : step === 2
                ? copy.onboarding.step2
                : copy.onboarding.step3}
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#1C2541] mt-0.5">
              {copy.onboarding.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#434E6B] mt-1">{copy.onboarding.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.onboarding.cancel}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#5E6882] hover:bg-[#EFE8DA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFinish} className="space-y-5">
          {step === 1 && mode === 'create_business' && (
            <div className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1C2541]">{copy.onboarding.bizName}</span>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={copy.onboarding.bizNamePh}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {copy.onboarding.category}
                  </span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                  >
                    {copy.categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {copy.onboarding.revenue}
                  </span>
                  <select
                    value={revenueBand}
                    onChange={(e) => setRevenueBand(e.target.value as RevenueBand)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                  >
                    <option value="under_50L">{copy.onboarding.revUnder50L}</option>
                    <option value="50L_2Cr">{copy.onboarding.rev50L2Cr}</option>
                    <option value="2Cr_10Cr">{copy.onboarding.rev2Cr10Cr}</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {copy.onboarding.locality}
                  </span>
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder={copy.onboarding.localityPh}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1C2541]">{copy.onboarding.city}</span>
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={copy.onboarding.cityPh}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {copy.onboarding.whatsapp}
                  </span>
                  <input
                    maxLength={24}
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1C2541]">
                    {copy.onboarding.website}
                  </span>
                  <input
                    maxLength={240}
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="yourbusiness.in"
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 2 && mode === 'create_business' && (
            <div className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1C2541]">
                  {copy.onboarding.special}
                </span>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={whatMakesUsSpecial}
                  onChange={(e) => setWhatMakesUsSpecial(e.target.value)}
                  placeholder={copy.onboarding.specialPh}
                  className="w-full p-3 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1C2541]">{copy.onboarding.ideal}</span>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={idealCustomer}
                  onChange={(e) => setIdealCustomer(e.target.value)}
                  placeholder={copy.onboarding.idealPh}
                  className="w-full p-3 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1C2541]">{copy.onboarding.goal}</span>
                <input
                  maxLength={300}
                  value={mainGoal}
                  onChange={(e) => setMainGoal(e.target.value)}
                  placeholder={copy.onboarding.goalPh}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
                />
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9]">
                <div>
                  <p className="text-xs text-[#5E6882]">{copy.rathaScore}</p>
                  <p className="font-display text-2xl font-bold text-[#1C2541] tabular-nums">
                    {liveCalc.rathaScore} <span className="text-sm font-normal text-[#5E6882]">/ 100</span>
                  </p>
                </div>

                <button
                  type="button"
                  disabled={auditing}
                  onClick={handleAiAudit}
                  aria-label={copy.onboarding.aiAuditBtn}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FCF9F4] border border-[#A84906]/40 text-xs sm:text-sm font-semibold text-[#A84906] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{auditing ? copy.onboarding.auditing : copy.onboarding.aiAuditBtn}</span>
                </button>
              </div>

              {auditError && (
                <AiErrorBanner
                  language={language}
                  whatFailed={
                    language === 'hi'
                      ? 'AI रणनीति ऑडिट विफल रहा'
                      : 'AI strategy audit failed'
                  }
                  detail={auditError}
                  onRetry={handleAiAudit}
                  retrying={auditing}
                />
              )}

              <p className="text-xs sm:text-sm text-[#46506B]">{copy.onboarding.slidersIntro}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {SPOKE_ORDER.map((meta) => {
                  const val = spokes[meta.key];
                  const color = WHEEL_COLORS[meta.wheel].hex;
                  return (
                    <label
                      key={meta.key}
                      className="block p-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-semibold text-[#1C2541]">
                          {copy.spokes[meta.key].label}
                        </span>
                        <span className="font-bold tabular-nums" style={{ color }}>
                          {val}/100
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={val}
                        aria-label={`${copy.spokes[meta.key].full} score`}
                        onChange={(e) =>
                          setSpokes((prev) => ({
                            ...prev,
                            [meta.key]: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#A84906] cursor-pointer"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#EFE8DA]">
            {step > 1 && mode === 'create_business' ? (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
                className="min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold text-[#384466] hover:bg-[#EFE8DA] cursor-pointer"
              >
                {copy.onboarding.back}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold text-[#384466] hover:bg-[#EFE8DA] cursor-pointer"
              >
                {copy.onboarding.cancel}
              </button>
            )}

            {step < 3 && mode === 'create_business' ? (
              <button
                type="button"
                disabled={step === 1 && (!name.trim() || !locality.trim() || !city.trim())}
                onClick={() => setStep((prev) => (prev === 1 ? 2 : 3))}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#C2590A] text-white text-sm font-semibold hover:bg-[#9A4407] disabled:opacity-50 cursor-pointer"
              >
                {copy.onboarding.next}
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#C2590A] text-white text-sm font-semibold hover:bg-[#9A4407] disabled:opacity-60 cursor-pointer"
              >
                {saving ? copy.onboarding.saving : copy.onboarding.saveAndOpen}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
