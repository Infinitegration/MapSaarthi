import { useEffect, useState } from 'react';
import {
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  AgentTask,
  BusinessProfile,
  CustomerPersona,
  Language,
  RathaScoreSnapshot,
} from '../types/ratha';
import { tCopy } from '../data/i18n';
import type { CreatePersonaPayload } from '../firebase/firestoreService';
import { PersonaCard, getPersonaInitials } from './PersonaCard';
import { AiErrorBanner } from './AiErrorBanner';

interface PersonasTabProps {
  language: Language;
  business: BusinessProfile;
  scores: RathaScoreSnapshot[];
  tasks: AgentTask[];
  personas: CustomerPersona[];
  isDemo: boolean;
  focusedPersonaId?: string | null;
  onClearFocusedPersona?: () => void;
  onAddPersona: (persona: CreatePersonaPayload) => Promise<void>;
  onReplacePersonas: (newPersonas: CreatePersonaPayload[]) => Promise<void>;
  onResetDemoPersonas?: () => void;
}

export function PersonasTab({
  language,
  business,
  scores,
  tasks,
  personas,
  isDemo,
  focusedPersonaId,
  onClearFocusedPersona,
  onAddPersona,
  onReplacePersonas,
  onResetDemoPersonas,
}: PersonasTabProps) {
  const copy = tCopy(language);
  const isHi = language === 'hi';

  const [selectedId, setSelectedId] = useState<string>('all');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  // Manual add form fields
  const [name, setName] = useState('');
  const [age, setAge] = useState('34');
  const [roleTag, setRoleTag] = useState('');
  const [neighbourhood, setNeighbourhood] = useState(
    [business.locality, business.city].filter(Boolean).join(', ')
  );
  const [photoDescription, setPhotoDescription] = useState('');
  const [dayInLife, setDayInLife] = useState('');
  const [searchesText, setSearchesText] = useState('');
  const [goals, setGoals] = useState('');
  const [hesitations, setHesitations] = useState('');
  const [channelsText, setChannelsText] = useState('Google Maps, WhatsApp');
  const [sayThisText, setSayThisText] = useState('');
  const [neverSayThisText, setNeverSayThisText] = useState('');
  const [evidence, setEvidence] = useState('');

  useEffect(() => {
    if (focusedPersonaId && personas.some((p) => p.id === focusedPersonaId)) {
      setSelectedId(focusedPersonaId);
      onClearFocusedPersona?.();
    }
  }, [focusedPersonaId, personas, onClearFocusedPersona]);

  const latestScore = scores.find((s) => s.isLatest) || scores[0] || null;
  const recentDrafts = tasks.filter((t) => t.status === 'draft' || t.status === 'approved').slice(0, 4);

  const hasRichPersonas =
    personas.length >= 3 && personas.some((p) => Boolean(p.dayInLife || p.searches?.length));

  const isCustomDemo =
    isDemo && !personas.some((p) => p.id === 'demo_persona_priya');

  async function handleGeneratePersonas() {
    setGenerating(true);
    setGenError(null);
    try {
      const res = await fetch('/api/personas/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business,
          scoreSnapshot: latestScore || undefined,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate customer personas.');
      }
      if (!Array.isArray(data.personas) || data.personas.length === 0) {
        throw new Error('No personas were returned. Please try again.');
      }
      await onReplacePersonas(data.personas as CreatePersonaPayload[]);
      setSelectedId('all');
    } catch (err) {
      setGenError(
        err instanceof Error
          ? err.message
          : isHi
          ? 'ग्राहक प्रोफ़ाइल तैयार नहीं हो सकी। कृपया दोबारा प्रयास करें।'
          : 'Could not generate customer personas right now. Please try again.'
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !goals.trim()) return;
    setSaving(true);
    try {
      const numericAge = Number(age);
      const validAge =
        Number.isFinite(numericAge) && numericAge >= 12 && numericAge <= 95
          ? Math.round(numericAge)
          : undefined;
      const searches = searchesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5);
      const channels = channelsText
        .split(/[,+]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);
      const sayThis = sayThisText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4);
      const neverSayThis = neverSayThisText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4);

      await onAddPersona({
        name: name.trim(),
        age: validAge,
        ageRange: validAge ? (isHi ? `${validAge} वर्ष` : `${validAge} yrs`) : '25–45',
        roleTag: roleTag.trim() || undefined,
        photoDescription: photoDescription.trim() || undefined,
        neighbourhood: neighbourhood.trim() || [business.locality, business.city].filter(Boolean).join(', '),
        dayInLife: dayInLife.trim() || undefined,
        summary: (dayInLife.trim() || goals.trim()).slice(0, 380),
        searches,
        goals: goals.trim(),
        hesitations: hesitations.trim() || (isHi ? 'फ़ीस और समय की स्पष्टता' : 'Price clarity and wait time'),
        channels,
        preferredChannel: channels.slice(0, 3).join(' + ') || 'WhatsApp',
        sayThis,
        neverSayThis,
        evidence: evidence.trim() || undefined,
        generatedByAi: false,
      });

      setName('');
      setRoleTag('');
      setPhotoDescription('');
      setDayInLife('');
      setSearchesText('');
      setGoals('');
      setHesitations('');
      setSayThisText('');
      setNeverSayThisText('');
      setEvidence('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  const visiblePersonas =
    selectedId === 'all' ? personas : personas.filter((p) => p.id === selectedId);

  return (
    <div className="space-y-6">
      {/* Header + Generate / Add Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#C2590A]">
            {isHi
              ? 'ऑनबोर्डिंग जवाबों + रथ चेक पर आधारित 3 ग्राहक प्रोफ़ाइल'
              : '3 target customers built from your onboarding + Ratha Check'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541]">
            {copy.personas.title}
          </h1>
          <p className="text-sm text-[#434E6B]">{copy.personas.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            disabled={generating}
            onClick={handleGeneratePersonas}
            aria-label={
              hasRichPersonas
                ? isHi
                  ? 'AI से नए 3 ग्राहक प्रोफ़ाइल बनाएँ'
                  : 'Regenerate 3 customer personas with Gemini'
                : isHi
                ? 'AI से 3 ग्राहक प्रोफ़ाइल बनाएँ'
                : 'Generate 3 customer personas with Gemini'
            }
            className="min-h-[46px] px-4 sm:px-5 py-2.5 rounded-xl bg-[#A84906] text-white text-sm font-semibold hover:bg-[#873A04] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                <span>{isHi ? '3 ग्राहक तैयार हो रहे हैं...' : 'Generating 3 personas...'}</span>
              </>
            ) : (
              <>
                {hasRichPersonas ? (
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {hasRichPersonas
                    ? isHi
                      ? 'AI से नए 3 ग्राहक बनाएँ'
                      : 'Regenerate 3 personas'
                    : isHi
                    ? 'AI से 3 ग्राहक बनाएँ'
                    : 'Generate 3 personas'}
                </span>
              </>
            )}
          </button>

          {isCustomDemo && onResetDemoPersonas && (
            <button
              type="button"
              onClick={() => {
                onResetDemoPersonas();
                setSelectedId('all');
              }}
              aria-label={isHi ? 'सैंपल ग्राहक वापस लाएँ' : 'Restore sample 3 personas'}
              className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#FCF9F4] border border-[#E4DAC9] text-xs sm:text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-[#A84906]" aria-hidden="true" />
              <span>{isHi ? 'सैंपल ग्राहक वापस लाएँ' : 'Restore sample 3'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            aria-expanded={showForm}
            aria-label={isHi ? 'स्वयं ग्राहक प्रोफ़ाइल जोड़ें' : 'Add a custom customer persona'}
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#FCF9F4] border border-[#E4DAC9] text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#A84906] shrink-0" aria-hidden="true" />
            <span>{isHi ? 'स्वयं जोड़ें' : 'Add custom'}</span>
          </button>
        </div>
      </div>

      {genError && (
        <AiErrorBanner
          language={language}
          whatFailed={
            isHi
              ? 'ग्राहक प्रोफ़ाइल (Personas) तैयार नहीं हो सकी'
              : 'Generating customer personas failed'
          }
          detail={genError}
          onRetry={handleGeneratePersonas}
          retrying={generating}
        />
      )}

      {/* Prompt Banner if Live Business only has 0 or basic starter persona */}
      {!isDemo && !hasRichPersonas && !generating && (
        <section className="bg-[#FFF7ED] border border-[#E68A1E]/35 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#1C2541]">
              {isHi
                ? `${business.name} के लिए 3 विस्तृत ग्राहक प्रोफ़ाइल बनाएँ`
                : `Build 3 detailed customer personas for ${business.name}`}
            </h2>
            <p className="text-sm text-[#434E6B] leading-relaxed">
              {isHi
                ? 'जेमिनी आपके ऑनबोर्डिंग जवाबों और रथ चेक के आधार पर 3 स्थानीय ग्राहक बनाएगा — उनके हिंग्लिश सर्च, डर, “यह कहें / यह न कहें” लाइनें और “उनसे पूछें” बॉक्स के साथ।'
                : 'Gemini will use your onboarding answers and Ratha Check to create 3 local customers — with Hinglish search phrases, wants & fears, “say this / never say this” lines, and an “Ask [name]” draft tester.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleGeneratePersonas}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#C2590A] text-white text-sm font-semibold hover:bg-[#9A4407] inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{isHi ? 'अभी बनाएँ' : 'Generate now'}</span>
          </button>
        </section>
      )}

      {/* Collapsible Manual Add Persona Form */}
      {showForm && (
        <form
          onSubmit={handleManualSubmit}
          className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1C2541]">
              {copy.personas.addBtn}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label={isHi ? 'फ़ॉर्म बंद करें' : 'Close custom persona form'}
              className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#46506B] hover:bg-[#EFE8DA] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1C2541]">{copy.personas.formName}</span>
              <input
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isHi ? 'जैसे: सुनीता जी' : 'e.g., Sunita ji'}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1C2541]">
                {isHi ? 'उम्र' : 'Age'}
              </span>
              <input
                type="number"
                min={14}
                max={90}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1C2541]">
                {isHi ? 'पहचान / भूमिका' : 'Role (short)'}
              </span>
              <input
                maxLength={100}
                value={roleTag}
                onChange={(e) => setRoleTag(e.target.value)}
                placeholder={isHi ? 'जैसे: कॉलेज छात्रा' : 'e.g., School teacher'}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1C2541]">{copy.personas.formArea}</span>
              <input
                maxLength={100}
                value={neighbourhood}
                onChange={(e) => setNeighbourhood(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1C2541]">
                {isHi ? 'एक-लाइन चित्रण (कोई असली फ़ोटो नहीं)' : 'One-line photo description (no real photo)'}
              </span>
              <input
                maxLength={260}
                value={photoDescription}
                onChange={(e) => setPhotoDescription(e.target.value)}
                placeholder={
                  isHi
                    ? 'जैसे: सुबह स्कूल के बाद फ़ोन पर रिव्यू पढ़ती माँ'
                    : 'e.g., Busy parent checking Google Maps reviews on her phone after work'
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#1C2541]">
              {isHi ? 'उनके दिन की झलक' : 'A day in their life'}
            </span>
            <textarea
              rows={2}
              maxLength={580}
              value={dayInLife}
              onChange={(e) => setDayInLife(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1C2541]">{copy.personas.formGoals}</span>
              <input
                required
                minLength={3}
                maxLength={380}
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1C2541]">
                {copy.personas.formHesitations}
              </span>
              <input
                required
                minLength={3}
                maxLength={380}
                value={hesitations}
                onChange={(e) => setHesitations(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1C2541]">
                {isHi ? 'वे क्या सर्च करते हैं (हर लाइन में एक)' : 'What they search for (one per line)'}
              </span>
              <textarea
                rows={2}
                value={searchesText}
                onChange={(e) => setSearchesText(e.target.value)}
                placeholder="best clinic near me"
                className="w-full p-3 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1C2541]">
                {isHi ? 'माध्यम (कॉमा से अलग करें)' : 'Channels they use (comma separated)'}
              </span>
              <input
                value={channelsText}
                onChange={(e) => setChannelsText(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#0F766E]">
                {isHi ? '“यह कहें” लाइनें (हर लाइन में एक)' : '“Say this” lines (one per line)'}
              </span>
              <textarea
                rows={2}
                value={sayThisText}
                onChange={(e) => setSayThisText(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#B8432E]">
                {isHi ? '“यह कभी न कहें” लाइनें (हर लाइन में एक)' : '“Never say this” lines (one per line)'}
              </span>
              <textarea
                rows={2}
                value={neverSayThisText}
                onChange={(e) => setNeverSayThisText(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#1C2541]">
              {isHi ? 'आधार (रिव्यू या सर्च पैटर्न)' : 'Evidence (review themes or search patterns)'}
            </span>
            <input
              maxLength={480}
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-sm text-[#1C2541]"
            />
          </label>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#434E6B] hover:bg-[#EFE8DA] cursor-pointer"
            >
              {copy.tasks.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#C2590A] text-white text-sm font-semibold hover:bg-[#9A4407] disabled:opacity-60 cursor-pointer"
            >
              {saving ? copy.onboarding.saving : copy.personas.savePersona}
            </button>
          </div>
        </form>
      )}

      {/* Quick Filter / Switcher Chips across Personas */}
      {personas.length > 1 && (
        <div
          role="tablist"
          aria-label="Customer personas"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedId === 'all'}
            onClick={() => setSelectedId('all')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
              selectedId === 'all'
                ? 'bg-[#1C2541] text-[#FCF9F4] border-[#1C2541]'
                : 'bg-[#FCF9F4] text-[#384466] border-[#E4DAC9] hover:bg-[#EFE8DA]'
            }`}
          >
            {isHi ? `सभी (${personas.length})` : `All (${personas.length})`}
          </button>

          {personas.map((p) => {
            const active = selectedId === p.id;
            return (
              <button
                key={`tab_${p.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedId(p.id)}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors inline-flex items-center gap-2 cursor-pointer ${
                  active
                    ? 'bg-[#C2590A] text-white border-[#C2590A]'
                    : 'bg-[#FCF9F4] text-[#1C2541] border-[#E4DAC9] hover:bg-[#EFE8DA]'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center ${
                    active ? 'bg-white/20 text-white' : 'bg-[#EFE8DA] text-[#C2590A]'
                  }`}
                >
                  {getPersonaInitials(p.name)}
                </span>
                <span>{p.name}</span>
                {p.age && (
                  <span className={`text-xs tabular-nums ${active ? 'text-white/85' : 'text-[#5E6882]'}`}>
                    · {p.age}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Personas Feed */}
      {personas.length === 0 ? (
        <div className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EFE8DA] flex items-center justify-center mx-auto">
            <Users className="w-7 h-7 text-[#C2590A]" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display text-lg font-semibold text-[#1C2541]">
              {copy.personas.emptyTitle}
            </h3>
            <p className="text-sm text-[#434E6B] max-w-md mx-auto">
              {isHi
                ? 'आपके ऑनबोर्डिंग जवाबों और रथ चेक से 3 लोकल ग्राहक प्रोफ़ाइल तैयार करने के लिए नीचे टैप करें।'
                : 'Tap below to generate 3 realistic target customer personas from your onboarding answers and Ratha Check.'}
            </p>
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={handleGeneratePersonas}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#C2590A] text-white text-sm font-semibold hover:bg-[#9A4407] inline-flex items-center gap-2 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{isHi ? 'AI से 3 ग्राहक बनाएँ' : 'Generate 3 personas with Gemini'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {visiblePersonas.map((persona) => {
            const origIndex = personas.findIndex((x) => x.id === persona.id);
            return (
              <PersonaCard
                key={persona.id}
                persona={persona}
                index={origIndex >= 0 ? origIndex : 0}
                business={business}
                language={language}
                recentDrafts={recentDrafts}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
