import { AlertCircle, RefreshCw } from 'lucide-react';
import { Language } from '../types/ratha';

interface AiErrorBannerProps {
  language: Language;
  whatFailed: string;
  detail: string;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

export function AiErrorBanner({
  language,
  whatFailed,
  detail,
  onRetry,
  retryLabel,
  retrying = false,
  secondaryAction,
}: AiErrorBannerProps) {
  const isHi = language === 'hi';
  const defaultRetryLabel = isHi ? 'दोबारा कोशिश करें' : 'Try again';

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="rounded-2xl bg-[#FBECE8] border border-[#A63824]/35 p-4 text-[#7F2315] space-y-3 text-left"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-5 h-5 text-[#A63824] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-bold text-[#7F2315] leading-snug">{whatFailed}</p>
          <p className="text-xs sm:text-sm text-[#7F2315] leading-relaxed break-words">{detail}</p>
        </div>
      </div>

      {(onRetry || secondaryAction) && (
        <div className="flex flex-wrap items-center gap-2.5 pl-7">
          {onRetry && (
            <button
              type="button"
              disabled={retrying}
              onClick={onRetry}
              aria-label={retryLabel || defaultRetryLabel}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#A63824] text-white text-xs sm:text-sm font-semibold hover:bg-[#862B1A] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${retrying ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{retryLabel || defaultRetryLabel}</span>
            </button>
          )}
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              aria-label={secondaryAction.label}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FCF9F4] border border-[#A63824]/30 text-[#1C2541] text-xs sm:text-sm font-semibold hover:bg-[#EFE8DA] cursor-pointer"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
