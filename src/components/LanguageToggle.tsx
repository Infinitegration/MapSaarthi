import { Language } from '../types/ratha';

interface LanguageToggleProps {
  language: Language;
  onChange: (lang: Language) => void;
  saving?: boolean;
}

export function LanguageToggle({ language, onChange, saving }: LanguageToggleProps) {
  return (
    <div
      role="group"
      aria-label="Language switch"
      className="inline-flex items-center p-1 rounded-xl bg-[#EFE8DA] border border-[#E4DAC9] shrink-0"
    >
      <button
        type="button"
        disabled={saving}
        onClick={() => onChange('en')}
        aria-pressed={language === 'en'}
        aria-label="Switch language to English"
        className={`min-h-[36px] min-w-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          language === 'en'
            ? 'bg-[#1C2541] text-[#FCF9F4]'
            : 'text-[#384466] hover:text-[#1C2541]'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        disabled={saving}
        onClick={() => onChange('hi')}
        aria-pressed={language === 'hi'}
        aria-label="भाषा हिंदी में बदलें (Switch language to Hindi)"
        className={`min-h-[36px] min-w-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          language === 'hi'
            ? 'bg-[#1C2541] text-[#FCF9F4]'
            : 'text-[#384466] hover:text-[#1C2541]'
        }`}
      >
        हिं
      </button>
    </div>
  );
}
