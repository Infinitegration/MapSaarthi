import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  Clock,
  Gauge,
  Loader2,
  RefreshCw,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  Building3DJobSnapshot,
  Building3DPipelineStageId,
  Language,
} from '../types/ratha';

export interface Building3DJobTrackerProps {
  language: Language;
  job: Building3DJobSnapshot;
  onRetry?: () => void;
  onDismiss?: () => void;
  onOpenAiTile?: () => void;
  onOpenWebglStudio?: () => void;
}

function getStageIcon(stageId: Building3DPipelineStageId) {
  switch (stageId) {
    case 'fetching_photos':
      return Camera;
    case 'nano_banana_isolation':
      return Scissors;
    case 'mesh_generation':
      return Box;
    case 'optimization':
      return Gauge;
  }
}

function formatSeconds(ms: number): string {
  const sec = Math.max(0, ms / 1000);
  if (sec < 10) return `${sec.toFixed(1)}s`;
  return `${Math.round(sec)}s`;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function Building3DJobTracker({
  language,
  job,
  onRetry,
  onDismiss,
  onOpenAiTile,
  onOpenWebglStudio,
}: Building3DJobTrackerProps) {
  const isHi = language === 'hi';
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const isRunning = job.status === 'queued' || job.status === 'running';
  const isCompleted = job.status === 'completed';
  const isFailed = job.status === 'failed';

  useEffect(() => {
    if (!isRunning) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [isRunning, job.jobId]);

  const elapsedMs = (job.completedAt ?? nowMs) - job.createdAt;
  const activeStageObj =
    job.stages.find((s) => s.id === job.currentStage) || job.stages[0];

  const headerStatusText = isCompleted
    ? isHi
      ? 'हाई-पॉली 3D मॉडल तैयार है'
      : 'High-poly 3D build ready'
    : isFailed
      ? isHi
        ? '3D पाइपलाइन में त्रुटि आई'
        : '3D build pipeline paused with an error'
      : isHi
        ? `प्रगति में: ${activeStageObj.labelHi}`
        : `In progress: ${activeStageObj.labelEn}`;

  return (
    <section
      role="region"
      aria-live="polite"
      aria-label={
        isHi
          ? 'बिल्डिंग-टू-3D एसिंक जॉब ट्रैकर'
          : 'Building-to-3D async pipeline job tracker'
      }
      className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
        isFailed
          ? 'bg-[#FFF5F2] border-[#E7B5A5]'
          : isCompleted
            ? 'bg-[#EEF8F6] border-[#B6DDD5]'
            : 'bg-[#F6F1E7] border-[#E4DAC9]'
      }`}
    >
      {/* Top Row: Title + Progress % + Elapsed Clock + Dismiss */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isFailed
                ? 'bg-[#A63824]/15 text-[#A63824]'
                : isCompleted
                  ? 'bg-[#0D665F] text-white'
                  : 'bg-[#1C2541] text-[#F09D2E]'
            }`}
            aria-hidden="true"
          >
            {isFailed ? (
              <AlertTriangle className="w-4 h-4" />
            ) : isCompleted ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5E6882]">
              {isHi ? 'बिल्डिंग-टू-3D पाइपलाइन' : 'Building-to-3D Pipeline'}
              <span aria-hidden="true" className="mx-1.5 text-[#CFC1AA]">
                ·
              </span>
              <span className="normal-case font-semibold text-[#1C2541]">
                {job.businessName}
              </span>
            </p>
            <h3 className="font-display text-sm sm:text-base font-semibold text-[#1C2541] leading-snug">
              {headerStatusText}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FCF9F4] border border-[#E4DAC9] px-2.5 py-1 text-xs font-mono tabular-nums text-[#1C2541]">
            <Clock className="w-3.5 h-3.5 text-[#5E6882]" aria-hidden="true" />
            <span>{formatClock(elapsedMs)}</span>
          </span>
          <span
            className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${
              isFailed
                ? 'bg-[#A63824] text-white'
                : isCompleted
                  ? 'bg-[#0D665F] text-white'
                  : 'bg-[#A84906] text-white'
            }`}
          >
            {Math.round(job.progressPercent)}%
          </span>
          {!isRunning && onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={isHi ? 'जॉब ट्रैकर बंद करें' : 'Dismiss job tracker'}
              className="min-h-[32px] min-w-[32px] rounded-lg bg-[#FCF9F4] border border-[#E4DAC9] text-[#46506B] hover:text-[#1C2541] hover:bg-[#EFE8DA] inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Smooth Overall Progress Bar */}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(job.progressPercent)}
        aria-label={headerStatusText}
        className="w-full h-2 rounded-full bg-[#E4DAC9] overflow-hidden"
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            isFailed
              ? 'bg-[#A63824]'
              : isCompleted
                ? 'bg-[#0D665F]'
                : 'bg-[#A84906]'
          }`}
          style={{ width: `${Math.max(4, Math.min(100, job.progressPercent))}%` }}
        />
      </div>

      {/* 4 Explicit Pipeline Stages: Fetching photos -> Nano Banana isolation -> Mesh generation -> Optimization */}
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {job.stages.map((stage, idx) => {
          const StageIcon = getStageIcon(stage.id);
          const isActive = stage.status === 'active';
          const isDone = stage.status === 'completed';
          const stageFailed = stage.status === 'failed';

          const stageDurationMs =
            stage.startedAt && (stage.completedAt || isActive)
              ? (stage.completedAt ?? nowMs) - stage.startedAt
              : null;

          const stateLabel = isDone
            ? isHi
              ? 'पूर्ण'
              : 'Done'
            : isActive
              ? isHi
                ? 'चालू'
                : 'Running'
              : stageFailed
                ? isHi
                  ? 'असफल'
                  : 'Failed'
                : isHi
                  ? 'प्रतीक्षा'
                  : 'Queued';

          return (
            <li
              key={stage.id}
              aria-current={isActive ? 'step' : undefined}
              className={`rounded-xl border p-3 space-y-1.5 transition-colors ${
                stageFailed
                  ? 'bg-[#FCF9F4] border-[#A63824] text-[#8C2D19]'
                  : isActive
                    ? 'bg-[#FCF9F4] border-[#A84906] shadow-xs'
                    : isDone
                      ? 'bg-[#FCF9F4]/90 border-[#0D665F]/35'
                      : 'bg-[#FCF9F4]/55 border-[#E4DAC9] opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      stageFailed
                        ? 'bg-[#A63824] text-white'
                        : isActive
                          ? 'bg-[#A84906] text-white'
                          : isDone
                            ? 'bg-[#0D665F] text-white'
                            : 'bg-[#EFE8DA] text-[#5E6882]'
                    }`}
                    aria-hidden="true"
                  >
                    {stageFailed ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : isActive ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <StageIcon className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <span className="text-[11px] font-mono text-[#5E6882] font-semibold">
                    0{idx + 1}
                  </span>
                </div>

                <span
                  className={`text-[10px] font-semibold uppercase tracking-wide tabular-nums ${
                    stageFailed
                      ? 'text-[#A63824]'
                      : isActive
                        ? 'text-[#A84906]'
                        : isDone
                          ? 'text-[#0D665F]'
                          : 'text-[#6B748C]'
                  }`}
                >
                  {stageDurationMs !== null && (isDone || isActive)
                    ? `${stateLabel} · ${formatSeconds(stageDurationMs)}`
                    : stateLabel}
                </span>
              </div>

              <p className="text-xs font-semibold text-[#1C2541] leading-snug">
                {isHi ? stage.labelHi : stage.labelEn}
              </p>

              <p className="text-[11px] text-[#46506B] leading-snug line-clamp-2">
                {isHi ? stage.detailHi : stage.detailEn}
              </p>
            </li>
          );
        })}
      </ol>

      {/* Completion or Error Footer Actions */}
      {isFailed && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E7B5A5]/70">
          <p className="text-xs text-[#8C2D19] leading-relaxed">
            {job.error ||
              (isHi
                ? '3D मॉडल पाइपलाइन पूरी नहीं हो सकी। कृपया दोबारा प्रयास करें।'
                : 'The 3D building pipeline could not complete. Please try again.')}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#A63824] text-white text-xs font-semibold hover:bg-[#8A2D1C] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isHi ? 'दोबारा चलाएँ' : 'Retry pipeline'}</span>
            </button>
          )}
        </div>
      )}

      {isCompleted && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#B6DDD5]/80">
          <p className="text-xs text-[#0D665F] font-medium">
            {job.result?.photoGrounded
              ? isHi
                ? 'असली Google Places फ़ोटो से इमारत अलग हो गई और WebGL 3D स्टूडियो पैलेट सिंक हो गया।'
                : 'Building isolated from real Google Places photo and synced with the Live 3D WebGL Studio.'
              : isHi
                ? 'आपकी 3D मैप टाइल और WebGL स्टूडियो पैलेट दोनों तैयार हैं।'
                : 'Both your isometric 3D Map Tile and synced Live 3D Studio model are ready.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenAiTile && (
              <button
                type="button"
                onClick={onOpenAiTile}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0D665F] text-white text-xs font-semibold hover:bg-[#094D47] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isHi ? 'AI 3D टाइल देखें' : 'Inspect 3D Tile'}</span>
              </button>
            )}
            {onOpenWebglStudio && (
              <button
                type="button"
                onClick={onOpenWebglStudio}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1C2541] text-[#FCF9F4] text-xs font-semibold hover:bg-[#151C33] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isHi ? 'लाइव 3D स्टूडियो खोलें' : 'Open Live 3D Studio'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
