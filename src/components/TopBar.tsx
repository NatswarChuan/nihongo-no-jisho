import { Moon, Sun } from 'lucide-react';
import type { AppView } from '../types/dictionary';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onOpenApiKey: () => void;
  onOpenGuide: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function TopBar({
  activeView,
  onSelectView,
  onOpenApiKey,
  onOpenGuide,
  isDark,
  onToggleTheme,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('dictionary')}
          className="text-sm sm:text-base font-bold tracking-tight text-slate-900 transition-colors hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:text-slate-100 dark:hover:text-indigo-400 whitespace-nowrap shrink-0"
        >
          <span className="hidden sm:inline">Nihongo </span>Jisho
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Điều hướng chính"
          className="flex h-full items-center gap-3 sm:gap-6 text-xs sm:text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onSelectView('dictionary')}
            aria-current={activeView === 'dictionary' ? 'page' : undefined}
            className={`relative inline-flex h-full items-center transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-sm ${
              activeView === 'dictionary'
                ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Từ điển
            {activeView === 'dictionary' && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 bg-indigo-700 dark:bg-indigo-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectView('flashcards')}
            aria-current={activeView === 'flashcards' ? 'page' : undefined}
            className={`relative inline-flex h-full items-center transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-sm ${
              activeView === 'flashcards'
                ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Flashcards
            {activeView === 'flashcards' && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 bg-indigo-700 dark:bg-indigo-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenApiKey}
            className="inline-flex h-full items-center text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-sm"
          >
            API Key
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex h-full items-center text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-sm"
          >
            Hướng dẫn
          </button>
        </nav>

        {/* Zone 3: Single utility action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            className="inline-flex h-8 w-8 sm:h-9 sm:w-auto sm:px-3 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
          >
            {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            <span className="hidden sm:inline">{isDark ? 'Sáng' : 'Tối'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
