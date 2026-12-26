import { useLanguage } from '../lib/i18n';

export function FlagDE({ className = 'h-3.5 w-5 rounded-[3px] shrink-0 shadow-xs' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="24" height="5.34" y="0" fill="#111827" />
      <rect width="24" height="5.33" y="5.34" fill="#DD0000" />
      <rect width="24" height="5.33" y="10.67" fill="#FFCE00" />
    </svg>
  );
}

export function FlagVN({ className = 'h-3.5 w-5 rounded-[3px] shrink-0 shadow-xs' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="24" height="16" fill="#DA251D" />
      <path
        d="M12 3.4L13.15 6.92H16.85L13.85 9.1L15 12.62L12 10.44L9 12.62L10.15 9.1L7.15 6.92H10.85L12 3.4Z"
        fill="#FFCE00"
      />
    </svg>
  );
}

interface LanguageSwitcherProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export function LanguageSwitcher({ variant = 'light', compact = false }: LanguageSwitcherProps) {
  const { lang, setLang } = useLanguage();

  const containerCls =
    variant === 'dark'
      ? 'inline-flex items-center rounded-full bg-zinc-800/90 border border-zinc-700 p-0.5'
      : 'inline-flex items-center rounded-full bg-zinc-100 border border-zinc-200 p-0.5';

  const activeCls =
    variant === 'dark'
      ? 'bg-[#DD0000] text-white shadow-xs'
      : 'bg-[#111827] text-[#FFCE00] shadow-xs';

  const inactiveCls =
    variant === 'dark'
      ? 'text-zinc-300 hover:text-white'
      : 'text-zinc-600 hover:text-[#111827]';

  return (
    <div className={containerCls} role="group" aria-label="Chuyển đổi ngôn ngữ Đức / Việt">
      <button
        type="button"
        onClick={() => setLang('de')}
        title="Deutsch"
        className={`inline-flex items-center gap-1.5 rounded-full font-bold transition cursor-pointer ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        } ${lang === 'de' ? activeCls : inactiveCls}`}
      >
        <FlagDE className="h-3 w-4 rounded-[2px] shrink-0" />
        <span>DE</span>
      </button>
      <button
        type="button"
        onClick={() => setLang('vi')}
        title="Tiếng Việt"
        className={`inline-flex items-center gap-1.5 rounded-full font-bold transition cursor-pointer ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        } ${lang === 'vi' ? activeCls : inactiveCls}`}
      >
        <FlagVN className="h-3 w-4 rounded-[2px] shrink-0" />
        <span>VI</span>
      </button>
    </div>
  );
}
