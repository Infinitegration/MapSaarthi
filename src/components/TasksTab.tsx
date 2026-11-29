import { Fragment, useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Image as ImageIcon,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AcademyActionTarget,
  AgentId,
  AgentTask,
  BusinessProfile,
  Language,
  RathaScoreSnapshot,
  SpokeKey,
  WHEEL_COLORS,
} from '../types/ratha';
import { tCopy } from '../data/i18n';
import { AgentTeamPanel, CreatedAgentDraftPayload } from './AgentTeamPanel';
import { AgentTeamStatusPanel } from './AgentTeamStatusPanel';
import { TaskActionCard } from './TaskActionCard';

interface TasksTabProps {
  language: Language;
  business: BusinessProfile;
  scores: RathaScoreSnapshot[];
  tasks: AgentTask[];
  isDemo: boolean;
  preselectedSpoke?: SpokeKey | null;
  preselectedAction?: AcademyActionTarget | null;
  onClearPreselectedSpoke?: () => void;
  onClearPreselectedAction?: () => void;
  onApprove: (task: AgentTask, editedContent?: string) => Promise<void>;
  onReject: (taskId: string) => Promise<void>;
  onSaveEdit: (taskId: string, content: string) => Promise<void>;
  onCreateDraft: (draft: CreatedAgentDraftPayload) => Promise<void>;
  onOpenSitePreview?: (siteId: string) => void;
}

function spokeToDefaultAgent(spoke: SpokeKey | null | undefined): Exclude<AgentId, 'quick_draft'> {
  switch (spoke) {
    case 'gbp':
    case 'reviews':
      return 'gbp';
    case 'seo':
    case 'aeo':
      return 'seo_aeo_geo';
    case 'whatsapp':
      return 'whatsapp';
    case 'website':
      return 'website';
    case 'content':
    case 'social':
      return 'content';
    default:
      return 'gbp';
  }
}

export function TasksTab({
  language,
  business,
  scores,
  tasks,
  isDemo,
  preselectedSpoke,
  preselectedAction,
  onClearPreselectedSpoke,
  onClearPreselectedAction,
  onApprove,
  onReject,
  onSaveEdit,
  onCreateDraft,
  onOpenSitePreview,
}: TasksTabProps) {
  const copy = tCopy(language);
  const isHi = language === 'hi';
  const [filter, setFilter] = useState<'draft' | 'approved' | 'rejected' | 'all'>('draft');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [recentlyApprovedIds, setRecentlyApprovedIds] = useState<string[]>([]);
  const [studioTarget, setStudioTarget] = useState<{
    key: string;
    agentId: Exclude<AgentId, 'quick_draft'>;
    gbpMode?: 'post' | 'review_reply';
    festivalHint?: string;
  }>(() => ({
    key: preselectedAction
      ? `act_${preselectedAction.agentId}_${preselectedAction.gbpMode || ''}_${preselectedAction.festivalHint || ''}`
      : preselectedSpoke
      ? `spoke_${preselectedSpoke}`
      : 'default_agent',
    agentId: preselectedAction?.agentId || spokeToDefaultAgent(preselectedSpoke),
    gbpMode: preselectedAction?.gbpMode,
    festivalHint: preselectedAction?.festivalHint,
  }));

  useEffect(() => {
    if (preselectedAction) {
      setStudioTarget({
        key: `act_${preselectedAction.agentId}_${preselectedAction.gbpMode || ''}_${preselectedAction.festivalHint || ''}_${Date.now()}`,
        agentId: preselectedAction.agentId,
        gbpMode: preselectedAction.gbpMode,
        festivalHint: preselectedAction.festivalHint,
      });
      const timer = window.setTimeout(() => onClearPreselectedAction?.(), 300);
      return () => window.clearTimeout(timer);
    }
  }, [preselectedAction, onClearPreselectedAction]);

  useEffect(() => {
    if (preselectedSpoke && !preselectedAction) {
      setStudioTarget({
        key: `spoke_${preselectedSpoke}_${Date.now()}`,
        agentId: spokeToDefaultAgent(preselectedSpoke),
        gbpMode: preselectedSpoke === 'reviews' ? 'review_reply' : undefined,
      });
      const timer = window.setTimeout(() => onClearPreselectedSpoke?.(), 300);
      return () => window.clearTimeout(timer);
    }
  }, [preselectedSpoke, preselectedAction, onClearPreselectedSpoke]);

  const filteredTasks = tasks.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'draft') {
      return item.status === 'draft' || recentlyApprovedIds.includes(item.id);
    }
    return item.status === filter;
  });

  const draftCount = tasks.filter((item) => item.status === 'draft').length;
  const approvedCount = tasks.filter((item) => item.status === 'approved').length;

  async function handleApproveWithKeepVisible(task: AgentTask, editedContent?: string) {
    setRecentlyApprovedIds((prev) => (prev.includes(task.id) ? prev : [task.id, ...prev]));
    await onApprove(task, editedContent);
  }

  async function handleTableApprove(task: AgentTask) {
    setBusyTaskId(task.id);
    try {
      await handleApproveWithKeepVisible(task);
      setExpandedTaskId(task.id);
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleTableReject(taskId: string) {
    setBusyTaskId(taskId);
    try {
      await onReject(taskId);
      if (expandedTaskId === taskId) {
        setExpandedTaskId(null);
      }
    } finally {
      setBusyTaskId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C2541]">
          {copy.tasks.title}
        </h1>
        <p className="text-sm text-[#46506B] flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#A84906] shrink-0" aria-hidden="true" />
          <span>{copy.tasks.subtitle}</span>
        </p>
      </div>

      {/* Desktop (>1024px) Grid: 6-Agent Runner Studio + Agent Team Status Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8">
          <AgentTeamPanel
            key={studioTarget.key}
            language={language}
            business={business}
            scores={scores}
            approvedCount={approvedCount}
            draftCount={draftCount}
            initialSelectedAgent={studioTarget.agentId}
            initialGbpMode={studioTarget.gbpMode}
            initialFestivalName={studioTarget.festivalHint}
            onDraftCreated={async (draft) => {
              await onCreateDraft(draft);
              setFilter('draft');
            }}
          />
        </div>
        <div className="hidden lg:block xl:col-span-4">
          <AgentTeamStatusPanel
            language={language}
            tasks={tasks}
            onRunAgent={(agentId) => {
              setStudioTarget({
                key: `status_${agentId}_${Date.now()}`,
                agentId,
              });
            }}
          />
        </div>
      </div>

      {/* Segmented Status Filter */}
      <div
        role="tablist"
        aria-label={isHi ? 'कार्य फ़िल्टर' : 'Filter tasks by status'}
        className="flex items-center gap-1 p-1 rounded-xl bg-[#EFE8DA] border border-[#E4DAC9] overflow-x-auto"
      >
        {(
          [
            { id: 'draft', label: `${copy.tasks.filterDraft} (${draftCount})` },
            { id: 'approved', label: `${copy.tasks.filterApproved} (${approvedCount})` },
            { id: 'rejected', label: copy.tasks.filterRejected },
            { id: 'all', label: copy.tasks.filterAll },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            aria-label={item.label}
            onClick={() => setFilter(item.id)}
            className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === item.id
                ? 'bg-[#FCF9F4] text-[#1C2541]'
                : 'text-[#46506B] hover:text-[#1C2541]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Task Queue: Empty State OR Responsive Mobile Cards (<1024px) + Desktop Table (>=1024px) */}
      {filteredTasks.length === 0 ? (
        <div className="bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl p-8 text-center space-y-2">
          <h2 className="font-display text-lg font-semibold text-[#1C2541]">
            {copy.tasks.emptyTitle}
          </h2>
          <p className="text-sm text-[#46506B] max-w-md mx-auto">{copy.tasks.emptySub}</p>
        </div>
      ) : (
        <>
          {/* Mobile & Tablet (<1024px): Full-width Task Cards */}
          <div className="lg:hidden space-y-4">
            {filteredTasks.map((task) => (
              <TaskActionCard
                key={task.id}
                task={task}
                business={business}
                language={language}
                isDemo={isDemo}
                onApprove={handleApproveWithKeepVisible}
                onReject={onReject}
                onSaveEdit={onSaveEdit}
                onOpenSitePreview={onOpenSitePreview}
              />
            ))}
          </div>

          {/* Desktop (>1024px): Approval Queue Table with Expandable Full Draft / Edit / Copy-Open Drawer */}
          <section
            aria-label={isHi ? 'मंज़ूरी कतार तालिका' : 'Approval queue table'}
            className="hidden lg:block bg-[#FCF9F4] border border-[#E4DAC9] rounded-2xl overflow-hidden"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F6F1E7] border-b border-[#E4DAC9] text-xs font-semibold text-[#46506B]">
                    <th scope="col" className="py-3.5 px-4">
                      {isHi ? 'ड्राफ़्ट और कारण' : 'Draft & why it matters'}
                    </th>
                    <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                      {isHi ? 'एजेंट' : 'Agent'}
                    </th>
                    <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                      {isHi ? 'तीली व बढ़त' : 'Spoke & lift'}
                    </th>
                    <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                      {isHi ? 'स्थिति' : 'Status'}
                    </th>
                    <th scope="col" className="py-3.5 px-4 text-right whitespace-nowrap">
                      {isHi ? 'कार्रवाई' : 'Actions'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DA] text-sm">
                  {filteredTasks.map((task) => {
                    const palette = WHEEL_COLORS[task.wheelKey];
                    const isExpanded = expandedTaskId === task.id;
                    const lift =
                      typeof task.expectedLift === 'number' && task.expectedLift > 0
                        ? task.expectedLift
                        : 4;
                    const isBusy = busyTaskId === task.id;

                    return (
                      <Fragment key={`row_${task.id}`}>
                        <tr
                          className={`align-top transition-colors ${
                            isExpanded ? 'bg-[#F6F1E7]/70' : 'hover:bg-[#F6F1E7]/45'
                          }`}
                        >
                          <td className="py-4 px-4 max-w-md">
                            <div className="space-y-1">
                              <p className="font-semibold text-[#1C2541] leading-snug">
                                {task.title}
                              </p>
                              <p className="text-xs text-[#46506B] line-clamp-2 leading-relaxed">
                                {task.reason}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-semibold">
                                {task.imageUrl && (
                                  <span className="inline-flex items-center gap-1 text-[#A84906]">
                                    <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                                    {isHi ? 'AI-निर्मित तस्वीर' : 'AI-generated visual'}
                                  </span>
                                )}
                                {task.websitePreview && (
                                  <span className="inline-flex items-center gap-1 text-[#A63824]">
                                    <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                                    {isHi ? 'वन-पेज साइट प्रीव्यू' : 'One-page site preview'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-4 px-4 whitespace-nowrap">
                            <p className="font-semibold text-[#1C2541] text-xs sm:text-sm">
                              {task.agentName}
                            </p>
                            <p className="text-xs text-[#46506B]">{task.agentRole}</p>
                          </td>

                          <td className="py-4 px-4 whitespace-nowrap">
                            <p
                              className="text-xs font-semibold"
                              style={{ color: palette.hex }}
                            >
                              {copy.spokes[task.spokeKey].label}
                            </p>
                            <p className="text-xs font-bold text-[#0D665F] tabular-nums mt-0.5">
                              +{lift} {isHi ? 'अंक' : 'pts'}
                            </p>
                          </td>

                          <td className="py-4 px-4 whitespace-nowrap">
                            <span
                              className={`text-xs font-bold ${
                                task.status === 'approved'
                                  ? 'text-[#0D665F]'
                                  : task.status === 'rejected'
                                  ? 'text-[#A63824]'
                                  : 'text-[#A84906]'
                              }`}
                            >
                              {task.status === 'approved'
                                ? copy.tasks.statusApproved
                                : task.status === 'rejected'
                                ? copy.tasks.statusRejected
                                : copy.tasks.statusDraft}
                            </span>
                          </td>

                          <td className="py-4 px-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedTaskId(isExpanded ? null : task.id)
                                }
                                aria-expanded={isExpanded}
                                aria-label={
                                  isExpanded
                                    ? `${isHi ? 'ड्राफ़्ट बंद करें' : 'Collapse draft'}: ${task.title}`
                                    : `${isHi ? 'ड्राफ़्ट पढ़ें और संपादित करें' : 'Inspect and edit draft'}: ${task.title}`
                                }
                                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#F6F1E7] border border-[#E4DAC9] text-xs font-semibold text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                              >
                                <span>
                                  {isExpanded
                                    ? isHi
                                      ? 'बंद करें'
                                      : 'Hide'
                                    : task.status === 'approved'
                                    ? isHi
                                      ? 'कॉपी / खोलें'
                                      : 'Copy / Open'
                                    : isHi
                                    ? 'पढ़ें / बदलें'
                                    : 'Review / Edit'}
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                              </button>

                              {task.status === 'draft' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleTableApprove(task)}
                                    aria-label={`${copy.tasks.approveBtn}: ${task.title}`}
                                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#A84906] text-white text-xs font-semibold hover:bg-[#873A04] disabled:opacity-60 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{copy.tasks.approveBtn}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleTableReject(task.id)}
                                    aria-label={`${copy.tasks.rejectBtn}: ${task.title}`}
                                    className="min-h-[38px] min-w-[38px] px-2.5 py-1.5 rounded-lg border border-[#E4DAC9] text-[#A63824] hover:bg-[#FBECE8] disabled:opacity-60 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <X className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-[#F6F1E7]/50">
                            <td colSpan={5} className="p-4">
                              <TaskActionCard
                                task={task}
                                business={business}
                                language={language}
                                isDemo={isDemo}
                                onApprove={handleApproveWithKeepVisible}
                                onReject={onReject}
                                onSaveEdit={onSaveEdit}
                                onOpenSitePreview={onOpenSitePreview}
                              />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
