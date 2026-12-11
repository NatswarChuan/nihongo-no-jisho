import { Moon, Sun } from 'lucide-react';
import type { AppView } from '../types/dictionary';
import { isJapaneseBrowserLocale } from '../utils/queryIntelligence';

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
  const isJaLocale = isJapaneseBrowserLocale();
  const labels = isJaLocale
    ? {
        navDictionary: '辞書 · Từ điển',
        navScenarios: '会話 · Tình huống',
        navFlashcards: '単語帳 · Flashcards',
        navApiKey: 'API Key',
        navGuide: 'ガイド',
      }
    : {
        navDictionary: 'Từ điển',
        navScenarios: 'Tình huống',
        navFlashcards: 'Flashcards',
        navApiKey: 'API Key',
        navGuide: 'Hướng dẫn',
      };

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF9F6]/92 backdrop-blur-md dark:border-stone-800/90 dark:bg-[#111110]/92">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('dictionary')}
          className="text-sm sm:text-base font-bold tracking-tight text-stone-900 transition-colors hover:text-[#C83E2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] focus-visible:ring-offset-2 dark:text-stone-100 dark:hover:text-[#E05A47] whitespace-nowrap shrink-0"
        >
          <span className="hidden md:inline">Nihongo </span>Jisho
        </button>

        {/* Zone 2: Clean 5-link single-line navigation */}
        <nav
          aria-label="Điều hướng chính"
          className="flex h-full items-center gap-3 sm:gap-6 text-xs sm:text-sm font-medium overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            onClick={() => onSelectView('dictionary')}
            aria-current={activeView === 'dictionary' ? 'page' : undefined}
            className={`relative inline-flex h-full items-center transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] rounded-sm ${
              activeView === 'dictionary'
                ? 'text-stone-950 dark:text-stone-50 font-semibold'
                : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            {labels.navDictionary}
            {activeView === 'dictionary' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#C83E2B] dark:bg-[#E05A47]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectView('scenarios')}
            aria-current={activeView === 'scenarios' ? 'page' : undefined}
            className={`relative inline-flex h-full items-center transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] rounded-sm ${
              activeView === 'scenarios'
                ? 'text-stone-950 dark:text-stone-50 font-semibold'
                : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            {labels.navScenarios}
            {activeView === 'scenarios' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#C83E2B] dark:bg-[#E05A47]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectView('flashcards')}
            aria-current={activeView === 'flashcards' ? 'page' : undefined}
            className={`relative inline-flex h-full items-center transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] rounded-sm ${
              activeView === 'flashcards'
                ? 'text-stone-950 dark:text-stone-50 font-semibold'
                : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            {labels.navFlashcards}
            {activeView === 'flashcards' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#C83E2B] dark:bg-[#E05A47]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenApiKey}
            className="inline-flex h-full items-center text-stone-500 transition-colors hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] rounded-sm"
          >
            {labels.navApiKey}
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            className="hidden sm:inline-flex h-full items-center text-stone-500 transition-colors hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] rounded-sm"
          >
            {labels.navGuide}
          </button>
        </nav>

        {/* Zone 3: Single theme action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            className="inline-flex h-8 w-8 sm:h-9 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-800 dark:bg-[#1A1918] dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100 whitespace-nowrap shrink-0"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
            <span className="hidden sm:inline">{isDark ? 'Sáng' : 'Tối'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
