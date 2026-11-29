import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AgentTask,
  BusinessProfile,
  Language,
  TaskStatus,
  WHEEL_COLORS,
} from '../types/ratha';
import { tCopy } from '../data/i18n';
import { WebsitePreviewView } from './WebsitePreviewView';

interface TaskActionCardProps {
  task: AgentTask;
  business: BusinessProfile;
  language: Language;
  isDemo: boolean;
  compact?: boolean;
  onApprove: (task: AgentTask, editedContent?: string) => Promise<void>;
  onReject: (taskId: string) => Promise<void>;
  onSaveEdit: (taskId: string, content: string) => Promise<void>;
  onOpenSitePreview?: (siteId: string) => void;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.focus();
      el.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  }
}

export function TaskActionCard({
  task,
  business,
  language,
  isDemo,
  compact = false,
  onApprove,
  onReject,
  onSaveEdit,
  onOpenSitePreview,
}: TaskActionCardProps) {
  const copy = tCopy(language);
  const isHi = language === 'hi';
  const palette = WHEEL_COLORS[task.wheelKey];
  const expectedLift = typeof task.expectedLift === 'number' && task.expectedLift > 0 ? task.expectedLift : 4;

  const [isEditing, setIsEditing] = useState(false);
  const [editBuffer, setEditBuffer] = useState(task.content);
  const [busy, setBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showSchema, setShowSchema] = useState(false);
  const [showSitePreview, setShowSitePreview] = useState(false);

  function statusLabel(status: TaskStatus) {
    if (status === 'approved') return copy.tasks.statusApproved;
    if (status === 'rejected') return copy.tasks.statusRejected;
    return copy.tasks.statusDraft;
  }

  async function handleCopy(key: string, text: string) {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    }
  }

  const shareableUrl = task.shareableSiteId
    ? `${window.location.origin}/?site=${encodeURIComponent(task.shareableSiteId)}`
    : '';

  const gbpUrl = business.gbpLinkOrName?.startsWith('http')
    ? business.gbpLinkOrName
    : 'https://business.google.com/';

  const waDigits = (business.whatsappNumber || '').replace(/[^\d]/g, '');
  const waText = encodeURIComponent(task.content.slice(0, 1200));
  const whatsappUrl =
    waDigits.length >= 8
      ? `https://wa.me/${waDigits}?text=${waText}`
      : `https://wa.me/?text=${waText}`;

  const is3DTileTask = Boolean(
    task.imageUrl && (task.title.includes('3D') || (task.imageDisclosure || '').includes('3D'))
  );
  const showGbpAction =
    task.actionChannel === 'gbp' ||
    task.spokeKey === 'gbp' ||
    task.spokeKey === 'reviews' ||
    task.agentId === 'gbp' ||
    is3DTileTask;
  const showWhatsappAction =
    task.actionChannel === 'whatsapp' ||
    task.spokeKey === 'whatsapp' ||
    task.agentId === 'whatsapp' ||
    is3DTileTask;
  const showInstagramAction =
    !is3DTileTask &&
    (task.actionChannel === 'instagram' ||
      task.spokeKey === 'social' ||
      task.spokeKey === 'content' ||
      task.agentId === 'content');

  return (
    <article className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-4">
      {/* Unboxed Metadata Header: Agent Name · Spoke · Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-[#1C2541]">{task.agentName}</span>
          <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
          <span className="font-semibold" style={{ color: palette.hex }}>
            {copy.spokes[task.spokeKey].full}
          </span>
          <span aria-hidden="true" className="text-[#CFC1AA]">·</span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#0D665F] tabular-nums">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {isHi ? `लगभग +${expectedLift} अंक` : `~+${expectedLift} pts`}
          </span>
        </div>

        <span
          className={`font-semibold ${
            task.status === 'approved'
              ? 'text-[#0D665F]'
              : task.status === 'rejected'
              ? 'text-[#46506B]'
              : 'text-[#A84906]'
          }`}
        >
          {statusLabel(task.status)}
        </span>
      </div>

      {/* Title & Plain Impact Reason */}
      <div className="space-y-1.5">
        <h3 className="font-display text-lg sm:text-xl font-semibold text-[#1C2541]">
          {task.title}
        </h3>
        <p className="text-sm text-[#434E6B] leading-relaxed">
          <span className="font-semibold text-[#1C2541]">
            {isHi
              ? `क्यों ज़रूरी है (${copy.spokes[task.spokeKey].label} को ~+${expectedLift} अंक बढ़ाएगा): `
              : `Why it matters (raises ${copy.spokes[task.spokeKey].label} by ~+${expectedLift} pts): `}
          </span>
          {task.reason}
        </p>
        {task.complianceNote && (
          <p className="text-xs text-[#0F766E] flex items-start gap-1.5 pt-0.5">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{task.complianceNote}</span>
          </p>
        )}
      </div>

      {/* Content Agent: AI-Generated Visual with India Synthetic-Content Label, SynthID/C2PA & Attribution */}
      {(task.imageUrl || task.imageDisclosure) && (
        <div className="rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] p-4 space-y-3">
          {task.imageUrl && (
            <div className="space-y-2.5 max-w-sm">
              <div className="relative rounded-xl overflow-hidden border border-[#E4DAC9] bg-[#EFE8DA]">
                <img
                  src={task.imageUrl}
                  alt={task.title}
                  className="w-full h-auto object-cover block"
                />
                {/* Prominent mandatory India synthetic-content label on the AI image */}
                <div className="absolute top-2.5 left-2.5 bg-[#1C2541]/90 text-[#FCF9F4] text-[11px] font-semibold px-2.5 py-1 rounded-md tracking-tight">
                  {is3DTileTask
                    ? isHi
                      ? 'AI-निर्मित 3D प्रीव्यू · AI-generated'
                      : 'AI-generated 3D preview'
                    : isHi
                    ? 'AI-निर्मित · AI-generated'
                    : 'AI-generated'}
                </div>
              </div>
              <a
                href={task.imageUrl}
                download={`mapsaarthi-${task.spokeKey}-${task.id}.${
                  /\.png(\?|$)|image\/png/i.test(task.imageUrl)
                    ? 'png'
                    : /\.webp(\?|$)|image\/webp/i.test(task.imageUrl)
                    ? 'webp'
                    : 'jpg'
                }`}
                aria-label={`${isHi ? 'तस्वीर डाउनलोड करें' : 'Download image'}: ${task.title}`}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#FCF9F4] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#A84906] shrink-0" aria-hidden="true" />
                <span>{isHi ? 'तस्वीर डाउनलोड करें' : 'Download image'}</span>
              </a>
            </div>
          )}

          {task.imageDisclosure && (
            <p className="text-xs text-[#384466] leading-relaxed flex items-start gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C2590A] shrink-0 mt-0.5" />
              <span>{task.imageDisclosure}</span>
            </p>
          )}
          {task.imageAttribution && (
            <p className="text-xs text-[#5E6882] leading-relaxed">{task.imageAttribution}</p>
          )}
        </div>
      )}

      {/* Editable Inline Draft Content */}
      <div className="rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] p-4">
        {isEditing ? (
          <div className="space-y-3">
            <textarea
              rows={compact ? 5 : 6}
              maxLength={4500}
              value={editBuffer}
              onChange={(e) => setEditBuffer(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#FCF9F4] border border-[#CFC1AA] text-sm text-[#1C2541] leading-relaxed focus:outline-none focus:border-[#C2590A]"
            />
            {editBuffer.trim().length < 5 && (
              <p className="text-xs text-[#B8432E] font-medium">
                {isHi
                  ? 'कृपया कम से कम 5 अक्षर लिखें।'
                  : 'Please enter at least 5 characters before saving.'}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditBuffer(task.content);
                  setIsEditing(false);
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-semibold text-[#434E6B] hover:bg-[#EFE8DA] cursor-pointer"
              >
                {copy.tasks.cancelBtn}
              </button>
              <button
                type="button"
                disabled={busy || editBuffer.trim().length < 5}
                onClick={async () => {
                  const trimmed = editBuffer.trim();
                  if (trimmed.length < 5) return;
                  setBusy(true);
                  try {
                    await onSaveEdit(task.id, trimmed);
                    setIsEditing(false);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#1C2541] text-white text-xs font-semibold hover:bg-[#151C33] cursor-pointer disabled:opacity-60"
              >
                {copy.tasks.saveEditBtn}
              </button>
              {task.status === 'draft' && (
                <button
                  type="button"
                  disabled={busy || editBuffer.trim().length < 5}
                  aria-label={`${isHi ? 'सहेजें और मंज़ूर करें' : 'Save and approve'}: ${task.title}`}
                  onClick={async () => {
                    const trimmed = editBuffer.trim();
                    if (trimmed.length < 5) return;
                    setBusy(true);
                    try {
                      await onApprove(task, trimmed);
                      setIsEditing(false);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#A84906] text-white text-xs font-semibold hover:bg-[#873A04] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isHi ? 'सहेजें और मंज़ूर करें' : 'Save & Approve'}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm sm:text-[15px] text-[#1C2541] whitespace-pre-line leading-relaxed">
            {task.content}
          </p>
        )}
      </div>

      {/* SEO-AEO-GEO Agent: FAQ JSON-LD Schema Block */}
      {task.faqJsonLd && (
        <div className="rounded-xl border border-[#E4DAC9] bg-[#FCF9F4] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowSchema((prev) => !prev)}
              className="text-xs font-semibold text-[#1C2541] inline-flex items-center gap-1.5 hover:text-[#C2590A] cursor-pointer"
            >
              <Code2 className="w-4 h-4 text-[#0F766E] shrink-0" />
              <span>
                {showSchema
                  ? isHi
                    ? 'FAQ JSON-LD स्कीमा छुपाएँ'
                    : 'Hide FAQ Schema (JSON-LD)'
                  : isHi
                  ? 'वेबसाइट के लिए FAQ JSON-LD स्कीमा देखें'
                  : 'View FAQ Schema (JSON-LD) for website'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleCopy('schema', task.faqJsonLd || '')}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'schema' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span className="text-[#0F766E]">{isHi ? 'कॉपी हुआ' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#C2590A]" />
                  <span>{isHi ? 'JSON-LD कॉपी करें' : 'Copy FAQ JSON-LD'}</span>
                </>
              )}
            </button>
          </div>

          {showSchema && (
            <pre className="text-[11px] leading-relaxed bg-[#1C2541] text-[#F6F1E7] p-3.5 rounded-xl overflow-x-auto max-h-60">
              <code>{task.faqJsonLd}</code>
            </pre>
          )}
        </div>
      )}

      {/* Website Agent: Live One-Page Site Preview Toggle */}
      {task.websitePreview && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowSitePreview((prev) => !prev)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs sm:text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-2 cursor-pointer"
            >
              {showSitePreview ? (
                <EyeOff className="w-4 h-4 text-[#C2590A] shrink-0" />
              ) : (
                <Eye className="w-4 h-4 text-[#C2590A] shrink-0" />
              )}
              <span>
                {showSitePreview
                  ? isHi
                    ? 'वन-पेज प्रीव्यू बंद करें'
                    : 'Hide one-page site preview'
                  : isHi
                  ? 'वन-पेज वेबसाइट प्रीव्यू देखें'
                  : 'Preview one-page website'}
              </span>
            </button>

            {task.status === 'approved' && shareableUrl && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('site_link', shareableUrl)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#E6F4F1] border border-[#0F766E]/25 text-xs font-semibold text-[#0F766E] hover:bg-[#D5ECE7] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'site_link' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{isHi ? 'लिंक कॉपी हुआ' : 'Link copied'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{isHi ? 'शेयर लिंक कॉपी करें' : 'Copy shareable link'}</span>
                    </>
                  )}
                </button>

                {onOpenSitePreview && task.shareableSiteId && (
                  <button
                    type="button"
                    onClick={() => onOpenSitePreview(task.shareableSiteId!)}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1C2541] text-white text-xs font-semibold hover:bg-[#151C33] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{isHi ? 'फुल-पेज प्रीव्यू खोलें' : 'Open shareable preview'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {task.status === 'approved' && shareableUrl && (
            <p className="text-xs text-[#434E6B] break-all">
              <span className="font-semibold text-[#1C2541]">
                {isHi ? 'शेयर करने योग्य लिंक: ' : 'Shareable preview link: '}
              </span>
              {shareableUrl}
            </p>
          )}

          {showSitePreview && (
            <WebsitePreviewView site={task.websitePreview} language={language} />
          )}
        </div>
      )}

      {/* Owner Approval Actions (Draft State Only) */}
      {task.status === 'draft' && !isEditing && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            aria-label={`${copy.tasks.editBtn}: ${task.title}`}
            onClick={() => {
              setEditBuffer(task.content);
              setIsEditing(true);
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-medium text-[#384466] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.tasks.editBtn}</span>
          </button>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              disabled={busy}
              aria-label={`${copy.tasks.rejectBtn}: ${task.title}`}
              onClick={async () => {
                setBusy(true);
                try {
                  await onReject(task.id);
                } finally {
                  setBusy(false);
                }
              }}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#FCF9F4] border border-[#CFC1AA] text-sm font-semibold text-[#384466] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.tasks.rejectBtn}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              aria-label={`${copy.tasks.approveBtn}: ${task.title}`}
              onClick={async () => {
                setBusy(true);
                try {
                  await onApprove(task);
                } finally {
                  setBusy(false);
                }
              }}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#A84906] text-white text-sm font-semibold hover:bg-[#873A04] active:scale-[0.99] transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.tasks.approveBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* Post-Approval Handoff Bar: Copy + Open in Google Business Profile / WhatsApp / Instagram */}
      {task.status === 'approved' && (
        <div className="pt-2 border-t border-[#EFE8DA] space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              aria-label={`${isHi ? 'ड्राफ़्ट कॉपी करें' : 'Copy approved draft'}: ${task.title}`}
              onClick={() => handleCopy('draft', task.content)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1C2541] text-white text-xs sm:text-sm font-semibold hover:bg-[#151C33] inline-flex items-center gap-2 cursor-pointer"
            >
              {copiedKey === 'draft' ? (
                <>
                  <Check className="w-4 h-4 text-[#F09D2E] shrink-0" aria-hidden="true" />
                  <span>{isHi ? 'ड्राफ़्ट कॉपी हो गया' : 'Copied draft'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isHi ? 'कॉपी करें' : 'Copy'}</span>
                </>
              )}
            </button>

            {(showGbpAction || (!showWhatsappAction && !showInstagramAction && !task.websitePreview)) && (
              <a
                href={gbpUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs sm:text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5"
              >
                <span>
                  {isHi ? 'Google Business Profile में खोलें' : 'Open in Google Business Profile'}
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-[#C2590A] shrink-0" />
              </a>
            )}

            {(showWhatsappAction || (!showGbpAction && !showInstagramAction && !task.websitePreview)) && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E6F4F1] border border-[#0F766E]/25 text-xs sm:text-sm font-semibold text-[#0F766E] hover:bg-[#D5ECE7] inline-flex items-center gap-1.5"
              >
                <span>{isHi ? 'WhatsApp में खोलें' : 'Open in WhatsApp'}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}

            {showInstagramAction && (
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F6F1E7] border border-[#E4DAC9] text-xs sm:text-sm font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1.5"
              >
                <span>{isHi ? 'Instagram खोलें' : 'Open in Instagram'}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#C2590A] shrink-0" />
              </a>
            )}
          </div>

          <p className="text-xs text-[#5E6882]">
            {isHi
              ? `मंज़ूर: ${copy.spokes[task.spokeKey].label} स्कोर +${expectedLift} अंक बढ़ाया गया। यह प्रोटोटाइप सीधे पोस्ट नहीं करता — कॉपी करके ऊपर के लिंक से पेस्ट करें।`
              : `Approved: lifted ${copy.spokes[task.spokeKey].label} by +${expectedLift} pts. Copy and paste via the button above — MapSaarthi never posts automatically.${isDemo ? ' (Demo mode)' : ''}`}
          </p>
        </div>
      )}
    </article>
  );
}
