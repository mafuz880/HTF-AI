import React from 'react';
import { Moon, Sun, Upload } from 'lucide-react';

interface HeaderProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onTriggerUpload: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  onToggleTheme,
  onTriggerUpload,
}) => {
  const isDark = theme === 'dark';

  return (
    <header className="md:sticky md:top-0 z-30 border-b border-amber-900/15 bg-white/82 backdrop-blur-md dark:border-amber-200/[0.12] dark:bg-[#0B0E14]/72">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6 sm:py-3">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-50">
          HTF AI
        </span>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
            className="inline-flex min-h-[42px] sm:min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white/75 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-white hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-slate-200 dark:hover:bg-white/[0.12] dark:hover:text-white dark:focus-visible:outline-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex min-h-[42px] sm:min-h-[38px] items-center gap-2 rounded-lg bg-gradient-to-b from-amber-600 to-amber-700 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs transition-colors hover:from-amber-700 hover:to-amber-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 dark:from-amber-300 dark:via-amber-400 dark:to-amber-500 dark:text-slate-950 dark:hover:from-amber-200 dark:hover:to-amber-400 dark:focus-visible:outline-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Upload Image</span>
          </button>
        </div>
      </div>
    </header>
  );
};
