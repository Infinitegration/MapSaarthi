import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  FileSearch,
  Lightbulb,
  Loader2,
  MapPin,
  MessageSquareQuote,
  Radio,
  Search,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  AgentTask,
  BusinessProfile,
  CustomerPersona,
  Language,
  PersonaAskResponse,
} from '../types/ratha';
import { AiErrorBanner } from './AiErrorBanner';

interface PersonaCardProps {
  persona: CustomerPersona;
  index: number;
  business: BusinessProfile;
  language: Language;
  recentDrafts?: AgentTask[];
}

const PERSONA_ACCENTS = [
  { hex: '#0D665F', softBg: '#E6F4F1', border: 'border-[#0D665F]/25' },
  { hex: '#A84906', softBg: '#FFF3E3', border: 'border-[#A84906]/25' },
  { hex: '#3730A3', softBg: '#ECEBFF', border: 'border-[#3730A3]/25' },
];

export function getPersonaInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  const second = parts[1].toLowerCase() === 'ji' || parts[1] === 'जी' ? '' : parts[1].slice(0, 1);
  return `${parts[0].slice(0, 1)}${second}`.toUpperCase();
}

export function PersonaCard({
  persona,
  index,
  business,
  language,
  recentDrafts = [],
}: PersonaCardProps) {
  const isHi = language === 'hi';
  const accent = PERSONA_ACCENTS[index % PERSONA_ACCENTS.length];

  const [draftInput, setDraftInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [askResult, setAskResult] = useState<PersonaAskResponse | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const channelsList =
    persona.channels && persona.channels.length > 0
      ? persona.channels
      : persona.preferredChannel
      ? persona.preferredChannel
          .split(/[+,/]/)
          .map((c) => c.trim())
          .filter(Boolean)
      : [];

  const ageDisplay = persona.age
    ? isHi
      ? `${persona.age} वर्ष`
      : `${persona.age} yrs`
    : persona.ageRange;

  async function runAskPersona() {
    const trimmed = draftInput.trim();
    if (trimmed.length < 5) {
      setAskError(
        isHi
          ? 'कृपया कोई पोस्ट, व्हाट्सएप संदेश या रिव्यू जवाब यहाँ पेस्ट करें।'
          : 'Please paste a post, WhatsApp message, or reply to test.'
      );
      return;
    }

    setAsking(true);
    setAskError(null);
    setAskResult(null);

    try {
      const res = await fetch('/api/personas/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          persona,
          business: {
            name: business.name,
            category: business.category,
            locality: business.locality,
            city: business.city,
            whatMakesUsSpecial: business.whatMakesUsSpecial,
          },
          draft: trimmed,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not get a reaction right now.');
      }
      setAskResult(data as PersonaAskResponse);
    } catch (err) {
      setAskError(
        err instanceof Error
          ? err.message
          : isHi
          ? 'अभी प्रतिक्रिया नहीं मिल सकी। कृपया दोबारा कोशिश करें।'
          : 'Could not get a reaction right now. Please try again.'
      );
    } finally {
      setAsking(false);
    }
  }

  async function handleAskPersona(e: React.FormEvent) {
    e.preventDefault();
    await runAskPersona();
  }

  async function handleCopyImproved() {
    if (!askResult?.improvedSnippet) return;
    try {
      await navigator.clipboard.writeText(askResult.improvedSnippet);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <article className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl overflow-hidden">
      {/* Header: Monogram Avatar (NO real photos) + Name, Age, Role, Locality */}
      <div className="p-5 sm:p-6 border-b border-[#EFE8DA] space-y-4">
        <div className="flex items-start gap-4">
          <div
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border ${accent.border} flex flex-col items-center justify-center shrink-0`}
            style={{ backgroundColor: accent.softBg }}
            aria-hidden="true"
          >
            <span
              className="font-display text-xl sm:text-2xl font-bold leading-none"
              style={{ color: accent.hex }}
            >
              {getPersonaInitials(persona.name)}
            </span>
            {persona.age && (
              <span
                className="text-[11px] font-semibold mt-1 tabular-nums"
                style={{ color: accent.hex }}
              >
                {persona.age}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C2541]">
                {persona.name}
              </h2>
              <span className="text-sm font-semibold tabular-nums" style={{ color: accent.hex }}>
                {ageDisplay}
              </span>
              {persona.roleTag && (
                <>
                  <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
                  <span className="text-sm font-medium text-[#384466]">{persona.roleTag}</span>
                </>
              )}
            </div>

            {persona.neighbourhood && (
              <p className="text-xs text-[#5E6882] inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{persona.neighbourhood}</span>
              </p>
            )}

            <p className="text-sm text-[#384466] leading-relaxed pt-0.5">{persona.summary}</p>
          </div>
        </div>

        {/* One-line Photo Description (explicitly text-only, no real photos) */}
        {persona.photoDescription && (
          <div className="rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] px-3.5 py-2.5 flex items-start gap-2.5">
            <Eye className="w-4 h-4 text-[#C2590A] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-[#384466] leading-relaxed">
              <span className="font-semibold text-[#1C2541]">
                {isHi ? 'चित्रण (असली फ़ोटो नहीं): ' : 'Portrait sketch (no real photo): '}
              </span>
              <span className="italic">{persona.photoDescription}</span>
            </div>
          </div>
        )}
      </div>

      {/* Main Body Sections */}
      <div className="p-5 sm:p-6 space-y-6">
        {/* 1. A Day in Their Life */}
        {persona.dayInLife && (
          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6882] inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#C2590A]" />
              <span>{isHi ? 'उनके दिन की एक झलक' : 'A day in their life'}</span>
            </h3>
            <p className="text-sm text-[#1C2541] leading-relaxed">{persona.dayInLife}</p>
          </section>
        )}

        {/* 2. What They Search For (in their own words, Hinglish where natural) */}
        {persona.searches && persona.searches.length > 0 && (
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6882] inline-flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>
                {isHi
                  ? 'वे अपने शब्दों में क्या सर्च करते हैं'
                  : 'What they search for (in their own words)'}
              </span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {persona.searches.map((q, idx) => (
                <div
                  key={`${persona.id}_q_${idx}`}
                  className="px-3.5 py-2.5 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] flex items-center gap-2 text-sm text-[#1C2541]"
                >
                  <Search className="w-3.5 h-3.5 text-[#5E6882] shrink-0" />
                  <span className="font-medium break-words">“{q}”</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. What They Want & What They Fear */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl bg-[#E6F4F1]/55 border border-[#0F766E]/20 p-4 space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#0F766E]">
              {isHi ? 'वे क्या चाहते हैं' : 'What they want'}
            </h3>
            <p className="text-sm text-[#1C2541] leading-relaxed">{persona.goals}</p>
          </div>

          <div className="rounded-xl bg-[#FBECE8]/60 border border-[#B8432E]/20 p-4 space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#B8432E]">
              {isHi ? 'उन्हें किस बात का डर है' : 'What they fear'}
            </h3>
            <p className="text-sm text-[#1C2541] leading-relaxed">{persona.hesitations}</p>
          </div>
        </section>

        {/* 4. Channels They Use */}
        {channelsList.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6882] inline-flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#3730A3]" />
              <span>{isHi ? 'वे किन माध्यमों का उपयोग करते हैं' : 'Channels they use'}</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {channelsList.map((ch, idx) => (
                <span
                  key={`${persona.id}_ch_${idx}`}
                  className="px-3 py-1.5 rounded-lg bg-[#ECEBFF]/70 border border-[#3730A3]/20 text-xs sm:text-sm font-medium text-[#1C2541]"
                >
                  {ch}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* 5. "Say this" and "Never say this" Brand Lines */}
        {((persona.sayThis && persona.sayThis.length > 0) ||
          (persona.neverSayThis && persona.neverSayThis.length > 0)) && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {persona.sayThis && persona.sayThis.length > 0 && (
              <div className="rounded-xl bg-[#FCF9F4] border border-[#0F766E]/25 p-4 space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#0F766E] inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{isHi ? 'यह कहें (Say this)' : 'Say this'}</span>
                </h3>
                <ul className="space-y-2 text-sm text-[#1C2541]">
                  {persona.sayThis.map((line, idx) => (
                    <li
                      key={`${persona.id}_say_${idx}`}
                      className="flex items-start gap-2 leading-relaxed"
                    >
                      <span className="text-[#0F766E] font-bold shrink-0">✓</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {persona.neverSayThis && persona.neverSayThis.length > 0 && (
              <div className="rounded-xl bg-[#FCF9F4] border border-[#B8432E]/25 p-4 space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#B8432E] inline-flex items-center gap-1.5">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>{isHi ? 'यह कभी न कहें (Never say this)' : 'Never say this'}</span>
                </h3>
                <ul className="space-y-2 text-sm text-[#1C2541]">
                  {persona.neverSayThis.map((line, idx) => (
                    <li
                      key={`${persona.id}_never_${idx}`}
                      className="flex items-start gap-2 leading-relaxed"
                    >
                      <span className="text-[#B8432E] font-bold shrink-0">✕</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* 6. Evidence (which review themes or search patterns this persona is based on) */}
        {persona.evidence && (
          <section className="rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] px-4 py-3 flex items-start gap-2.5">
            <FileSearch className="w-4 h-4 text-[#5E6882] shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-[#384466] leading-relaxed">
              <strong className="font-semibold text-[#1C2541]">
                {isHi ? 'आधार (Evidence): ' : 'Evidence: '}
              </strong>
              {persona.evidence}
            </p>
          </section>
        )}

        {/* 7. Interactive "Ask [name]" Box */}
        <section
          aria-label={`Ask ${persona.name}`}
          className="rounded-2xl bg-[#F6F1E7] border-2 border-[#E4DAC9] p-4 sm:p-5 space-y-4"
        >
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold text-[#1C2541] inline-flex items-center gap-2">
              <MessageSquareQuote className="w-5 h-5 text-[#C2590A] shrink-0" />
              <span>
                {isHi ? `${persona.name} से पूछें` : `Ask ${persona.name}`}
              </span>
            </h3>
            <p className="text-xs sm:text-sm text-[#434E6B] leading-relaxed">
              {isHi
                ? `अपना कोई भी पोस्ट, व्हाट्सएप संदेश या ऑफर यहाँ पेस्ट करें — ${persona.name} की ईमानदार प्रतिक्रिया और एक ठोस सुधार पाएं।`
                : `Paste any draft (a Google post, WhatsApp message, or offer) to hear ${persona.name}’s honest reaction plus one suggested improvement.`}
            </p>
          </div>

          {/* Optional one-tap fill from existing agent drafts */}
          {recentDrafts.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#5E6882]">
                {isHi ? 'या अपना ड्राफ़्ट चुनें:' : 'Or test a draft:'}
              </span>
              {recentDrafts.slice(0, 3).map((task) => (
                <button
                  key={`${persona.id}_draft_${task.id}`}
                  type="button"
                  onClick={() => {
                    setDraftInput(task.content);
                    setAskResult(null);
                    setAskError(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FCF9F4] border border-[#E4DAC9] text-xs font-medium text-[#1C2541] hover:bg-[#EFE8DA] transition-colors truncate max-w-[220px] cursor-pointer"
                  title={task.title}
                >
                  {task.title}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleAskPersona} className="space-y-3">
            <textarea
              rows={3}
              maxLength={2000}
              value={draftInput}
              onChange={(e) => setDraftInput(e.target.value)}
              placeholder={
                isHi
                  ? 'जैसे: “नमस्ते! इस हफ्ते मुस्कान डेंटल केयर में शाम 8:30 बजे तक अपॉइंटमेंट खुले हैं...”'
                  : 'e.g., “Namaste! Evening slots till 8:30 PM are open this week at Muskaan Dental Care...”'
              }
              className="w-full p-3.5 rounded-xl bg-[#FCF9F4] border border-[#D8CBB6] text-sm text-[#1C2541] placeholder:text-[#7E879E] focus:outline-none focus:border-[#C2590A]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#46506B]">
                {isHi
                  ? 'केवल जाँच के लिए — कुछ भी बाहर पोस्ट नहीं होता।'
                  : 'Private test only — nothing is published.'}
              </span>
              <button
                type="submit"
                disabled={asking || draftInput.trim().length < 5}
                aria-label={isHi ? `${persona.name} की राय लें` : `Ask ${persona.name} for feedback`}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#A84906] text-white text-sm font-semibold hover:bg-[#873A04] disabled:opacity-55 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {asking ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>
                      {isHi ? `${persona.name} पढ़ रहे हैं...` : `${persona.name} is reading...`}
                    </span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {isHi ? `${persona.name} की राय लें` : `Ask ${persona.name}`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>

          {askError && (
            <AiErrorBanner
              language={language}
              whatFailed={
                isHi
                  ? `${persona.name} से प्रतिक्रिया नहीं मिल सकी`
                  : `Could not get feedback from ${persona.name}`
              }
              detail={askError}
              onRetry={draftInput.trim().length >= 5 ? runAskPersona : undefined}
              retrying={asking}
            />
          )}

          {askResult && (
            <div className="rounded-xl bg-[#FCF9F4] border border-[#E4DAC9] p-4 space-y-4">
              {/* Gut check verdict + Honest reaction */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="text-xs font-bold uppercase tracking-wide"
                    style={{ color: accent.hex }}
                  >
                    {isHi ? `${persona.name} की ईमानदार राय` : `${persona.name}’s honest reaction`}
                  </span>
                  <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
                  <span className="text-xs font-semibold text-[#1C2541] bg-[#EFE8DA] px-2.5 py-0.5 rounded-md">
                    {askResult.verdict}
                  </span>
                </div>
                <blockquote className="text-sm text-[#1C2541] leading-relaxed pl-3.5 border-l-2 border-[#C2590A]">
                  “{askResult.honestReaction}”
                </blockquote>
              </div>

              {/* One Suggested Improvement */}
              <div className="rounded-xl bg-[#FFF7ED] border border-[#E68A1E]/30 p-3.5 space-y-1.5">
                <p className="text-xs font-semibold text-[#9A4407] inline-flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 shrink-0" />
                  <span>{isHi ? 'एक सुझाया गया सुधार' : 'One suggested improvement'}</span>
                </p>
                <p className="text-sm text-[#1C2541] leading-relaxed">{askResult.oneImprovement}</p>
              </div>

              {/* Improved Draft Snippet with Copy */}
              {askResult.improvedSnippet && (
                <div className="space-y-2 pt-2 border-t border-[#EFE8DA]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F766E] inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{isHi ? 'सुधरा हुआ ड्राफ़्ट' : 'Improved version'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyImproved}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedSnippet ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>{isHi ? 'कॉपी हुआ' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{isHi ? 'कॉपी करें' : 'Copy'}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm text-[#1C2541] whitespace-pre-wrap bg-[#F6F1E7] border border-[#E4DAC9] rounded-xl p-3 leading-relaxed">
                    {askResult.improvedSnippet}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </article>
  );
}
