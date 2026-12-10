import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, PenTool, Search } from 'lucide-react';
import type {
  AppView,
  DictionaryDomain,
  DictionaryEntry,
  HistoryItem,
  SearchMode,
  TranslationResult,
} from './types/dictionary';
import { SEED_HISTORY } from './data/seedHistory';
import { MissingApiKeyError, lookupDictionary, translatePhrase } from './services/api';
import {
  deleteHistoryItemFromDb,
  getAllHistoryFromDb,
  getDbSetting,
  migrateLegacyLocalStorageToIndexedDb,
  putHistoryItemToDb,
  putManyHistoryItemsToDb,
  setDbSetting,
} from './services/indexedDb';
import { extractKanjiChars, isJapaneseText, mergeHistoryEntries } from './utils/japanese';
import { speakJapanese } from './utils/speech';
import { TopBar } from './components/TopBar';
import { HistorySidebar } from './components/HistorySidebar';
import { DictionaryResultView } from './components/DictionaryResultView';
import { KanjiStrokeAnimator } from './components/KanjiStrokeAnimator';
import { RelatedVocabTable } from './components/RelatedVocabTable';
import { KanjiDetailModal } from './components/KanjiDetailModal';
import { HandwritingModal } from './components/HandwritingModal';
import { ImageOcrModal } from './components/ImageOcrModal';
import { FlashcardsView } from './components/FlashcardsView';
import { GuideModal } from './components/GuideModal';
import { ApiKeyModal } from './components/ApiKeyModal';

export function App() {
  const [activeView, setActiveView] = useState<AppView>('dictionary');
  const [isDark, setIsDark] = useState<boolean>(false);

  const [history, setHistory] = useState<HistoryItem[]>(SEED_HISTORY);
  const [queryInput, setQueryInput] = useState('');
  const [searchMode, setSearchMode] = useState<SearchMode>('tra-tu');
  const [domain, setDomain] = useState<DictionaryDomain>('general');

  const [activeEntry, setActiveEntry] = useState<DictionaryEntry | null>(
    SEED_HISTORY[SEED_HISTORY.length - 1].data
  );
  const [strokeText, setStrokeText] = useState<string>(
    SEED_HISTORY[SEED_HISTORY.length - 1].data.tu_tieng_nhat
  );
  const [translationResult, setTranslationResult] = useState<TranslationResult | null>(null);
  const [lastQuery, setLastQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [kanjiModalState, setKanjiModalState] = useState<{
    chars: string[];
    initialChar?: string;
  } | null>(null);
  const [isHandwritingOpen, setIsHandwritingOpen] = useState(false);
  const [isOcrOpen, setIsOcrOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [apiKeyModal, setApiKeyModal] = useState<{ open: boolean; reason?: string | null }>({
    open: false,
    reason: null,
  });

  // Inline toast notification
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 3600);
  }, []);

  // Hydrate theme and history from IndexedDB on initial mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await migrateLegacyLocalStorageToIndexedDb();

        const savedTheme = await getDbSetting<'dark' | 'light'>('theme');
        if (!cancelled && savedTheme) {
          setIsDark(savedTheme === 'dark');
        }

        const existingHistory = await getAllHistoryFromDb();
        const seededFlag = await getDbSetting<boolean>('seeded');

        if (!cancelled) {
          if (existingHistory.length > 0) {
            setHistory(existingHistory);
            const latest = existingHistory[existingHistory.length - 1];
            setActiveEntry(latest.data);
            setStrokeText(latest.data.tu_tieng_nhat);
          } else if (!seededFlag) {
            await putManyHistoryItemsToDb(SEED_HISTORY);
            await setDbSetting('seeded', true);
            setHistory(SEED_HISTORY);
          } else {
            setHistory([]);
            setActiveEntry(null);
            setStrokeText('');
          }
        }
      } catch {
        // Fallback to in-memory seed state if IndexedDB is unavailable
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      void setDbSetting('theme', next ? 'dark' : 'light');
      return next;
    });
  }, []);

  const executeSearch = useCallback(
    async (
      rawTerm: string,
      modeOverride?: SearchMode,
      options?: { forceRefresh?: boolean; domainOverride?: DictionaryDomain }
    ) => {
      const term = rawTerm.trim();
      if (!term) {
        showNotice('Vui lòng nhập từ tiếng Nhật hoặc tiếng Việt cần tra.');
        inputRef.current?.focus();
        return;
      }

      const activeDomain = options?.domainOverride ?? domain;
      let effectiveMode: SearchMode = modeOverride ?? searchMode;

      // Auto-route non-Japanese input to VN -> JP translation
      if (!isJapaneseText(term)) {
        effectiveMode = 'vn-jp';
        setSearchMode('vn-jp');
      } else if (effectiveMode === 'vn-jp') {
        effectiveMode = 'jp-vn';
        setSearchMode('jp-vn');
      }

      setActiveView('dictionary');
      setLastQuery(term);
      setError(null);

      if (effectiveMode === 'tra-tu') {
        // Check local history cache unless forceRefresh
        if (!options?.forceRefresh) {
          const cached = history.find((item) => item.tu === term);
          if (cached) {
            setTranslationResult(null);
            setActiveEntry(cached.data);
            setStrokeText(cached.data.tu_tieng_nhat);
            return;
          }
        }

        setIsLoading(true);
        setTranslationResult(null);
        try {
          const entry = await lookupDictionary(term, activeDomain);
          setActiveEntry(entry);
          setStrokeText(entry.tu_tieng_nhat || term);
          const savedRecord: HistoryItem = { tu: term, data: entry, savedAt: Date.now() };
          void putHistoryItemToDb(savedRecord);
          setHistory((prev) => {
            const withoutDup = prev.filter((item) => item.tu !== term);
            return [...withoutDup, savedRecord];
          });
        } catch (err) {
          if (err instanceof MissingApiKeyError) {
            setApiKeyModal({
              open: true,
              reason: `Nhập Google AI API key cá nhân để tra cứu từ mới "${term}" bằng Gemma.`,
            });
            return;
          }
          setError(err instanceof Error ? err.message : 'Lỗi khi tra từ tiếng Nhật.');
        } finally {
          setIsLoading(false);
        }
      } else {
        setIsLoading(true);
        try {
          const translated = await translatePhrase(term, effectiveMode);
          setTranslationResult(translated);
          const jpText = effectiveMode === 'jp-vn' ? term : translated.ketQuaDich;
          if (isJapaneseText(jpText)) {
            setStrokeText(jpText);
          }
        } catch (err) {
          if (err instanceof MissingApiKeyError) {
            setApiKeyModal({
              open: true,
              reason: 'Nhập Google AI API key cá nhân để dịch văn bản bằng Gemma trực tiếp trên trình duyệt.',
            });
            return;
          }
          setError(err instanceof Error ? err.message : 'Lỗi khi dịch văn bản.');
        } finally {
          setIsLoading(false);
        }
      }
    },
    [domain, history, searchMode, showNotice]
  );

  const handleSelectHistory = useCallback((item: HistoryItem) => {
    setActiveView('dictionary');
    setSearchMode('tra-tu');
    setTranslationResult(null);
    setError(null);
    setQueryInput(item.tu);
    setLastQuery(item.tu);
    setActiveEntry(item.data);
    setStrokeText(item.data.tu_tieng_nhat);
  }, []);

  const handleDeleteHistory = useCallback(
    (term: string) => {
      void deleteHistoryItemFromDb(term);
      setHistory((prev) => {
        const next = prev.filter((item) => item.tu !== term);
        if (activeEntry?.tu_tieng_nhat === term || lastQuery === term) {
          const fallback = next.length > 0 ? next[next.length - 1] : null;
          setActiveEntry(fallback ? fallback.data : null);
          setStrokeText(fallback ? fallback.data.tu_tieng_nhat : '');
        }
        return next;
      });
      showNotice(`Đã xóa "${term}" khỏi lịch sử.`);
    },
    [activeEntry, lastQuery, showNotice]
  );

  const handleRefreshCurrent = useCallback(() => {
    const target = activeEntry?.tu_tieng_nhat || queryInput.trim() || lastQuery;
    if (!target) return;
    executeSearch(target, 'tra-tu', { forceRefresh: true });
  }, [activeEntry, queryInput, lastQuery, executeSearch]);

  const handleExportHistory = useCallback(() => {
    try {
      const jsonString = JSON.stringify(history, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'lichSuTimKiem.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showNotice(`Đã xuất ${history.length} từ vựng ra tệp JSON.`);
    } catch {
      showNotice('Không thể xuất dữ liệu lịch sử.');
    }
  }, [history, showNotice]);

  const handleImportHistory = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result ?? ''));
          setHistory((prev) => {
            const merged = mergeHistoryEntries(prev, parsed);
            void putManyHistoryItemsToDb(merged);
            showNotice(`Đã nhập và gộp thành công (${merged.length} từ vựng).`);
            return merged;
          });
          setIsGuideOpen(false);
        } catch (err) {
          showNotice(
            err instanceof Error ? err.message : 'Tệp JSON không hợp lệ, vui lòng kiểm tra lại.'
          );
        }
      };
      reader.readAsText(file);
    },
    [showNotice]
  );

  // Power-user selection shortcuts (s, d, l, k) when not typing inside inputs or modals
  useEffect(() => {
    const anyModalOpen =
      Boolean(kanjiModalState) || isHandwritingOpen || isOcrOpen || isGuideOpen || apiKeyModal.open;
    if (activeView !== 'dictionary' || anyModalOpen) return;

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInputFocused =
        target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);

      if (event.key === 'Enter' && event.shiftKey && !isLoading) {
        event.preventDefault();
        handleRefreshCurrent();
        return;
      }

      if (isInputFocused || event.ctrlKey || event.metaKey || event.altKey) return;

      const selection = window.getSelection()?.toString().trim() ?? '';
      if (!selection) return;

      const lower = event.key.toLowerCase();
      if (lower === 's') {
        event.preventDefault();
        setQueryInput(selection);
        executeSearch(selection, 'tra-tu');
      } else if (lower === 'd') {
        event.preventDefault();
        setStrokeText(selection);
        showNotice(`Đang hiển thị thứ tự nét cho "${selection}".`);
      } else if (lower === 'l') {
        event.preventDefault();
        speakJapanese(selection);
      } else if (lower === 'k') {
        event.preventDefault();
        const kanjiList = extractKanjiChars(selection);
        if (kanjiList.length > 0) {
          setKanjiModalState({ chars: kanjiList });
        } else {
          showNotice('Đoạn chữ được chọn không chứa ký tự Kanji.');
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    activeView,
    kanjiModalState,
    isHandwritingOpen,
    isOcrOpen,
    isGuideOpen,
    apiKeyModal.open,
    isLoading,
    executeSearch,
    handleRefreshCurrent,
    showNotice,
  ]);

  const relatedVocab = useMemo(() => {
    if (!activeEntry?.giai_thich) return [];
    return activeEntry.giai_thich.flatMap((item) => item.danh_sach_tat_ca_tu_vung ?? []);
  }, [activeEntry]);

  const handleInsertChar = useCallback((char: string) => {
    setQueryInput((prev) => `${prev}${char}`);
  }, []);

  const handleApplyOcrText = useCallback(
    (text: string) => {
      setQueryInput(text);
      if (text) {
        executeSearch(text, 'tra-tu');
      }
    },
    [executeSearch]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenApiKey={() => setApiKeyModal({ open: true, reason: null })}
        onOpenGuide={() => setIsGuideOpen(true)}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
      />

      {/* Inline non-blocking toast notification */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 max-w-sm rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          {notice}
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {activeView === 'flashcards' ? (
          <FlashcardsView
            historyItems={history}
            onBackToDictionary={() => setActiveView('dictionary')}
            onNotify={showNotice}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[280px_minmax(0,1fr)_370px] items-start">
            {/* Left Column: Search History */}
            <div className="order-3 lg:order-1">
              <HistorySidebar
                items={history}
                activeTerm={activeEntry?.tu_tieng_nhat ?? null}
                onSelect={handleSelectHistory}
                onDelete={handleDeleteHistory}
              />
            </div>

            {/* Center Column: Search Bar + Dictionary Result */}
            <div className="order-1 lg:order-2 space-y-5 min-w-0">
              <section
                aria-label="Thanh tìm kiếm từ điển"
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    executeSearch(queryInput, searchMode);
                  }}
                  className="space-y-3"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label htmlFor="search-mode-select" className="sr-only">
                      Chế độ tra cứu
                    </label>
                    <select
                      id="search-mode-select"
                      value={searchMode}
                      onChange={(e) => {
                        const nextMode = e.target.value as SearchMode;
                        setSearchMode(nextMode);
                        if (queryInput.trim()) {
                          executeSearch(queryInput, nextMode);
                        }
                      }}
                      className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 sm:w-28 shrink-0"
                    >
                      <option value="tra-tu">Tra từ</option>
                      <option value="jp-vn">JP → VN</option>
                      <option value="vn-jp">VN → JP</option>
                    </select>

                    <label htmlFor="dictionary-search-input" className="sr-only">
                      Nhập từ tiếng Nhật hoặc tiếng Việt
                    </label>
                    <input
                      ref={inputRef}
                      id="dictionary-search-input"
                      type="text"
                      value={queryInput}
                      onChange={(e) => setQueryInput(e.target.value)}
                      placeholder={
                        searchMode === 'vn-jp'
                          ? 'Nhập từ hoặc câu tiếng Việt...'
                          : 'Nhập từ tiếng Nhật (Kanji, Hiragana, Katakana)...'
                      }
                      disabled={isLoading}
                      className="h-10 w-full shrink-0 sm:w-auto sm:min-w-0 sm:flex-1 rounded-lg border border-slate-200 bg-white px-3.5 font-jp text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsHandwritingOpen(true)}
                        aria-label="Mở bảng vẽ chữ Kanji viết tay"
                        title="Vẽ chữ viết tay"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
                      >
                        <PenTool className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsOcrOpen(true)}
                        aria-label="Trích xuất chữ tiếng Nhật từ hình ảnh"
                        title="Nhận dạng chữ từ ảnh (OCR)"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
                      >
                        <Camera className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="inline-flex h-10 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap shrink-0"
                      >
                        <Search className="h-4 w-4" aria-hidden="true" />
                        <span>{searchMode === 'tra-tu' ? 'Tra từ' : 'Dịch'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Secondary toolbar: Domain preference & quick hint */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <div
                      role="group"
                      aria-label="Ngữ cảnh giải thích"
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
                    >
                      <button
                        type="button"
                        onClick={() => setDomain('general')}
                        aria-pressed={domain === 'general'}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          domain === 'general'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        Thông dụng
                      </button>
                      <button
                        type="button"
                        onClick={() => setDomain('it')}
                        aria-pressed={domain === 'it'}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          domain === 'it'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        Chuyên ngành IT
                      </button>
                    </div>

                    <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500">
                      Bôi đen từ tiếng Nhật rồi nhấn S (tra) · D (nét) · L (nghe) · K (Kanji)
                    </span>
                  </div>
                </form>
              </section>

              <DictionaryResultView
                entry={activeEntry}
                translation={translationResult}
                isLoading={isLoading}
                error={error}
                lastQuery={lastQuery}
                onRetry={() => executeSearch(lastQuery || queryInput, searchMode, { forceRefresh: true })}
                onSwitchToTranslate={() => executeSearch(lastQuery || queryInput, 'jp-vn')}
                onRefreshEntry={handleRefreshCurrent}
                onOpenKanjiModal={(chars, initialChar) => setKanjiModalState({ chars, initialChar })}
                onLookupTerm={(term) => {
                  setQueryInput(term);
                  setSearchMode('tra-tu');
                  executeSearch(term, 'tra-tu');
                }}
                onNotify={showNotice}
              />
            </div>

            {/* Right Column: Interactive Kanji Stroke Order + Related Vocabulary */}
            <div className="order-2 lg:order-3 space-y-5 min-w-0">
              <section
                aria-label="Thứ tự nét viết Kanji"
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Thứ tự nét viết
                  </h2>
                  {extractKanjiChars(strokeText).length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setKanjiModalState({ chars: extractKanjiChars(strokeText) })
                      }
                      className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400 whitespace-nowrap shrink-0"
                    >
                      Phân tích Hán-Việt
                    </button>
                  )}
                </div>

                <KanjiStrokeAnimator
                  text={strokeText}
                  size={104}
                  autoplay
                  onSelectChar={(ch) => {
                    const all = extractKanjiChars(strokeText);
                    setKanjiModalState({
                      chars: all.length > 0 ? all : [ch],
                      initialChar: ch,
                    });
                  }}
                />
              </section>

              <section
                aria-label="Từ vựng xuất hiện trong giải thích"
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Từ vựng trong giải thích
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-slate-400">
                    {relatedVocab.length} mục
                  </span>
                </div>

                <RelatedVocabTable
                  items={relatedVocab}
                  onLookupWord={(word) => {
                    setQueryInput(word);
                    setSearchMode('tra-tu');
                    executeSearch(word, 'tra-tu');
                  }}
                />
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      {kanjiModalState && (
        <KanjiDetailModal
          kanjiChars={kanjiModalState.chars}
          initialChar={kanjiModalState.initialChar}
          onClose={() => setKanjiModalState(null)}
        />
      )}

      {isHandwritingOpen && (
        <HandwritingModal
          onInsertChar={handleInsertChar}
          onRequireApiKey={(reason) => setApiKeyModal({ open: true, reason })}
          onClose={() => setIsHandwritingOpen(false)}
        />
      )}

      {isOcrOpen && (
        <ImageOcrModal
          onApplyText={handleApplyOcrText}
          onRequireApiKey={(reason) => setApiKeyModal({ open: true, reason })}
          onClose={() => setIsOcrOpen(false)}
        />
      )}

      {isGuideOpen && (
        <GuideModal
          historyCount={history.length}
          onExportHistory={handleExportHistory}
          onImportHistory={handleImportHistory}
          onClose={() => setIsGuideOpen(false)}
        />
      )}

      {apiKeyModal.open && (
        <ApiKeyModal
          reasonMessage={apiKeyModal.reason}
          onSaved={(hasKey) =>
            showNotice(hasKey ? 'Đã lưu API key vào IndexedDB.' : 'Đã xóa API key khỏi trình duyệt.')
          }
          onClose={() => setApiKeyModal({ open: false, reason: null })}
        />
      )}
    </div>
  );
}

export default App;
