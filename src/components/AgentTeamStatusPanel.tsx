import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Globe,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { AgentId, AgentTask, Language, SpokeKey } from '../types/ratha';

interface AgentTeamStatusPanelProps {
  language: Language;
  tasks: AgentTask[];
  onRunAgent: (agentId: Exclude<AgentId, 'quick_draft'>, spokeKey: SpokeKey) => void;
}

const AGENT_STATUS_META: Array<{
  id: Exclude<AgentId, 'quick_draft'>;
  defaultSpoke: SpokeKey;
  matchSpokes: SpokeKey[];
  icon: typeof MapPin;
  color: string;
  softBg: string;
  nameEn: string;
  nameHi: string;
}> = [
  {
    id: 'gbp',
    defaultSpoke: 'gbp',
    matchSpokes: ['gbp', 'reviews'],
    icon: MapPin,
    color: '#0D665F',
    softBg: '#E6F4F1',
    nameEn: 'GBP Agent',
    nameHi: 'GBP एजेंट',
  },
  {
    id: 'seo_aeo_geo',
    defaultSpoke: 'aeo',
    matchSpokes: ['seo', 'aeo'],
    icon: Search,
    color: '#0D665F',
    softBg: '#E6F4F1',
    nameEn: 'SEO-AEO-GEO Agent',
    nameHi: 'SEO-AEO-GEO एजेंट',
  },
  {
    id: 'whatsapp',
    defaultSpoke: 'whatsapp',
    matchSpokes: ['whatsapp'],
    icon: MessageCircle,
    color: '#3730A3',
    softBg: '#ECEBFF',
    nameEn: 'WhatsApp Agent',
    nameHi: 'व्हाट्सएप एजेंट',
  },
  {
    id: 'website',
    defaultSpoke: 'website',
    matchSpokes: ['website'],
    icon: Globe,
    color: '#A63824',
    softBg: '#FBECE8',
    nameEn: 'Website Agent',
    nameHi: 'वेबसाइट एजेंट',
  },
  {
    id: 'content',
    defaultSpoke: 'content',
    matchSpokes: ['content', 'social'],
    icon: ImageIcon,
    color: '#A63824',
    softBg: '#FBECE8',
    nameEn: 'Content Agent',
    nameHi: 'कंटेंट एजेंट',
  },
  {
    id: 'insights',
    defaultSpoke: 'gbp',
    matchSpokes: [],
    icon: BarChart3,
    color: '#A84906',
    softBg: '#FFF3E3',
    nameEn: 'Insights Agent',
    nameHi: 'इनसाइट्स एजेंट',
  },
];

function findLatestTaskForAgent(
  tasks: AgentTask[],
  meta: (typeof AGENT_STATUS_META)[number]
): AgentTask | null {
  const direct = tasks.find((t) => t.agentId === meta.id);
  if (direct) return direct;
  if (meta.matchSpokes.length > 0) {
    const bySpoke = tasks.find(
      (t) => !t.agentId && meta.matchSpokes.includes(t.spokeKey)
    );
    if (bySpoke) return bySpoke;
  }
  return null;
}

export function AgentTeamStatusPanel({
  language,
  tasks,
  onRunAgent,
}: AgentTeamStatusPanelProps) {
  const isHi = language === 'hi';

  return (
    <section
      aria-label={isHi ? 'एजेंट टीम की स्थिति' : 'Agent team status'}
      className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-[#A84906]">
            {isHi ? '6-एजेंट टीम · केवल ड्राफ़्ट' : '6-Agent Team · Drafts only'}
          </p>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C2541]">
            {isHi ? 'हर एजेंट ने आख़िरी बार क्या किया' : 'Agent team status'}
          </h2>
        </div>
        <span className="text-xs font-medium text-[#46506B]">
          {isHi ? 'मंज़ूरी के बिना कुछ पोस्ट नहीं होता' : 'Nothing publishes without Approve'}
        </span>
      </div>

      <div className="divide-y divide-[#EFE8DA]">
        {AGENT_STATUS_META.map((meta) => {
          const Icon = meta.icon;
          const lastTask = findLatestTaskForAgent(tasks, meta);
          const agentLabel = isHi ? meta.nameHi : meta.nameEn;

          let statusText = isHi ? 'तैयार है' : 'Ready to draft';
          let statusColor = 'text-[#46506B]';
          if (lastTask?.status === 'draft') {
            statusText = isHi ? 'मंज़ूरी बाकी' : 'Draft awaiting review';
            statusColor = 'text-[#A84906]';
          } else if (lastTask?.status === 'approved') {
            statusText = isHi ? 'मंज़ूर हुआ' : 'Approved';
            statusColor = 'text-[#0D665F]';
          } else if (lastTask?.status === 'rejected') {
            statusText = isHi ? 'छोड़ा गया' : 'Skipped';
            statusColor = 'text-[#46506B]';
          }

          return (
            <div
              key={meta.id}
              className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: meta.softBg }}
                  aria-hidden="true"
                >
                  <Icon className="w-4 h-4" style={{ color: meta.color }} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-semibold text-[#1C2541]">{agentLabel}</span>
                    <span className={`text-xs font-semibold inline-flex items-center gap-1 ${statusColor}`}>
                      {lastTask?.status === 'approved' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : lastTask?.status === 'draft' ? (
                        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{statusText}</span>
                    </span>
                  </div>
                  <p className="text-xs text-[#46506B] truncate mt-0.5">
                    {lastTask
                      ? lastTask.title
                      : isHi
                      ? 'अभी तक कोई ड्राफ़्ट नहीं बनाया गया'
                      : 'No draft created yet this week'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onRunAgent(meta.id, meta.defaultSpoke)}
                aria-label={
                  isHi
                    ? `${agentLabel} खोलें और ड्राफ़्ट बनवाएँ`
                    : `Open ${agentLabel} in Tasks`
                }
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{lastTask ? (isHi ? 'खोलें' : 'Open') : isHi ? 'चलाएँ' : 'Run'}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#A84906]" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
