import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ANALYSIS_FILTERS,
  type AnalysisFilterKey,
  type AnalysisFilters,
  type AppView,
  type DictionaryEntry,
  type HistoryItem,
  type QaThread,
  type RelatedVocabItem,
} from './types/dictionary';
import { SEED_HISTORY } from './data/seedHistory';
import {
  MissingApiKeyError,
  analyzeJapaneseQuery,
  fetchAdditionalSection,
} from './services/api';
import {
  deleteHistoryItemFromDb,
  getAllHistoryFromDb,
  getDbSetting,
  migrateLegacyLocalStorageToIndexedDb,
  putHistoryItemToDb,
  putManyHistoryItemsToDb,
  setDbSetting,
} from './services/indexedDb';
import { buildAnkiCsv, downloadTextFile } from './utils/exportTools';
import {
  entrySatisfiesFilters,
  extractKanjiChars,
  mergeHistoryEntries,
} from './utils/japanese';
import { speakJapanese } from './utils/speech';
import type { ThinkingProgressSnapshot } from './utils/thinkingStream';
import { TopBar } from './components/TopBar';
import { HistorySidebar } from './components/HistorySidebar';
import { CommandSearchBox } from './components/CommandSearchBox';
import { SelectionPopover } from './components/SelectionPopover';
import { DictionaryResultView } from './components/DictionaryResultView';
import { WritingPracticePanel } from './components/WritingPracticePanel';
import { LocalKanjiBreakdownPanel } from './components/LocalKanjiBreakdownPanel';
import { RelatedVocabTable } from './components/RelatedVocabTable';
import { KanjiDetailModal } from './components/KanjiDetailModal';
import { HandwritingModal } from './components/HandwritingModal';
import { ImageOcrModal } from './components/ImageOcrModal';
import { FlashcardsView } from './components/FlashcardsView';
import { AskAiView } from './components/AskAiView';
import { GuideModal } from './components/GuideModal';
import { ApiKeyModal } from './components/ApiKeyModal';

export function App() {
  const [activeView, setActiveView] = useState<AppView>('dictionary');
  const [isDark, setIsDark] = useState<boolean>(false);
  const [isHistoryCollapsed, setIsHistoryCollapsed] = useState<boolean>(false);

  const [history, setHistory] = useState<HistoryItem[]>(SEED_HISTORY);
  const [queryInput, setQueryInput] = useState('');
  const [deepThinking, setDeepThinking] = useState<boolean>(false);
  const [analysisFilters, setAnalysisFilters] = useState<AnalysisFilters>(
    DEFAULT_ANALYSIS_FILTERS
  );

  const [activeEntry, setActiveEntry] = useState<DictionaryEntry | null>(
    SEED_HISTORY[SEED_HISTORY.length - 1].data
  );
  const [activeKey, setActiveKey] = useState<string | null>(
    SEED_HISTORY[SEED_HISTORY.length - 1].tu
  );
  const [customStrokeText, setCustomStrokeText] = useState<string | null>(null);
  const [lastQuery, setLastQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingSection, setLoadingSection] = useState<AnalysisFilterKey | null>(null);
  const [thinkingProgress, setThinkingProgress] = useState<ThinkingProgressSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Persistent AI Q&A threads
  const [qaThreads, setQaThreads] = useState<QaThread[]>([]);
  const [activeQaThreadId, setActiveQaThreadId] = useState<string | null>(null);
  const [qaPrefill, setQaPrefill] = useState<{
    text: string;
    attachContext?: boolean;
    nonce: number;
  } | null>(null);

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
  const abortControllerRef = useRef<AbortController | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 3600);
  }, []);

  // Hydrate theme, preferences, and history from IndexedDB on initial mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await migrateLegacyLocalStorageToIndexedDb();

        const [
          savedTheme,
          savedFilters,
          savedDeepThinking,
          savedCollapsed,
          savedQaThreads,
          existingHistory,
          seededFlag,
        ] = await Promise.all([
          getDbSetting<'dark' | 'light'>('theme'),
          getDbSetting<Partial<AnalysisFilters>>('analysis_filters'),
          getDbSetting<boolean>('deep_thinking'),
          getDbSetting<boolean>('history_collapsed'),
          getDbSetting<QaThread[]>('qa_threads'),
          getAllHistoryFromDb(),
          getDbSetting<boolean>('seeded'),
        ]);

        if (cancelled) return;

        if (savedTheme) setIsDark(savedTheme === 'dark');
        if (typeof savedDeepThinking === 'boolean') setDeepThinking(savedDeepThinking);
        if (typeof savedCollapsed === 'boolean') setIsHistoryCollapsed(savedCollapsed);
        if (Array.isArray(savedQaThreads)) {
          setQaThreads(savedQaThreads);
        }

        if (savedFilters && typeof savedFilters === 'object') {
          setAnalysisFilters({
            ...DEFAULT_ANALYSIS_FILTERS,
            ...savedFilters,
          });
        }

        if (existingHistory.length > 0) {
          setHistory(existingHistory);
          const latest = existingHistory[existingHistory.length - 1];
          setActiveEntry(latest.data);
          setActiveKey(latest.tu);
          setCustomStrokeText(null);
        } else if (!seededFlag) {
          await putManyHistoryItemsToDb(SEED_HISTORY);
          await setDbSetting('seeded', true);
          setHistory(SEED_HISTORY);
        } else {
          setHistory([]);
          setActiveEntry(null);
          setActiveKey(null);
          setCustomStrokeText(null);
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

  const handleToggleHistoryCollapsed = useCallback(() => {
    setIsHistoryCollapsed((prev) => {
      const next = !prev;
      void setDbSetting('history_collapsed', next);
      return next;
    });
  }, []);

  const handleToggleDeepThinking = useCallback(() => {
    setDeepThinking((prev) => {
      const next = !prev;
      void setDbSetting('deep_thinking', next);
      return next;
    });
  }, []);

  const handleToggleFilter = useCallback((key: AnalysisFilterKey) => {
    setAnalysisFilters((prev) => {
      const next: AnalysisFilters = { ...prev, [key]: !prev[key] };
      void setDbSetting('analysis_filters', next);
      return next;
    });
  }, []);

  const handleSelectFilterPreset = useCallback((preset: 'fast' | 'all') => {
    const next: AnalysisFilters =
      preset === 'all'
        ? {
            chia_the: true,
            tach_tu_vung: true,
            ngu_phap: true,
            giai_thich_n5: true,
            vi_du: true,
            luyen_viet: true,
            muc_do_lich_su: true,
            sac_thai: true,
          }
        : { ...DEFAULT_ANALYSIS_FILTERS };
    setAnalysisFilters(next);
    void setDbSetting('analysis_filters', next);
  }, []);

  const executeSearch = useCallback(
    async (
      rawTerm: string,
      options?: {
        forceRefresh?: boolean;
        filtersOverride?: AnalysisFilters;
      }
    ) => {
      const term = rawTerm.trim();
      if (!term) {
        showNotice('Vui lòng nhập từ, câu tiếng Nhật hoặc tiếng Việt cần tra cứu.');
        inputRef.current?.focus();
        return;
      }

      const activeFilters = options?.filtersOverride ?? analysisFilters;

      setActiveView('dictionary');
      setLastQuery(term);
      setError(null);
      setLoadingSection(null);

      // Check IndexedDB-hydrated history cache unless forceRefresh or cached entry lacks newly enabled filters
      if (!options?.forceRefresh) {
        const cached = history.find(
          (item) =>
            item.tu === term ||
            item.data.tu_tieng_nhat === term ||
            item.data.van_ban_goc === term
        );
        if (cached && entrySatisfiesFilters(cached.data, activeFilters)) {
          setActiveEntry(cached.data);
          setActiveKey(cached.tu);
          setCustomStrokeText(null);
          return;
        }
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const startedAt = Date.now();
      setIsLoading(true);
      setThinkingProgress({
        query: term,
        phase: 'connecting',
        thoughtText: '',
        answerBuffer: '',
        startedAt,
        filters: activeFilters,
      });

      try {
        const entry = await analyzeJapaneseQuery(term, {
          filters: activeFilters,
          deepThinking,
          signal: controller.signal,
          onUpdate: (update) => {
            if (controller.signal.aborted) return;
            setThinkingProgress((prev) => ({
              query: term,
              startedAt: prev?.startedAt ?? startedAt,
              filters: activeFilters,
              phase: update.phase,
              thoughtText: update.thoughtText,
              answerBuffer: update.answerBuffer,
              retryingNote: update.retryingNote,
            }));
          },
        });
        if (controller.signal.aborted) return;

        const historyKey = entry.tu_tieng_nhat || term;
        setActiveEntry(entry);
        setActiveKey(historyKey);
        setCustomStrokeText(null);

        setHistory((prev) => {
          const existing = prev.find((item) => item.tu === historyKey);
          const savedRecord: HistoryItem = {
            tu: historyKey,
            data: entry,
            savedAt: Date.now(),
            ...(existing?.isFavorite ? { isFavorite: true } : {}),
            ...(existing?.tag ? { tag: existing.tag } : {}),
          };
          void putHistoryItemToDb(savedRecord);
          const withoutDup = prev.filter((item) => item.tu !== historyKey);
          return [...withoutDup, savedRecord];
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          showNotice('Đã hủy yêu cầu phân tích.');
          return;
        }
        if (err instanceof MissingApiKeyError) {
          setApiKeyModal({
            open: true,
            reason: `Nhập Google AI API key cá nhân để AI phân tích "${term}".`,
          });
          return;
        }
        setError(err instanceof Error ? err.message : 'Lỗi khi phân tích nội dung.');
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsLoading(false);
          setThinkingProgress(null);
        }
      }
    },
    [analysisFilters, deepThinking, history, showNotice]
  );

  // Instant 1-click single-section loader: fetches ONLY the requested missing section and merges into IndexedDB
  const handleLoadAdditionalSection = useCallback(
    async (sectionKey: AnalysisFilterKey) => {
      if (!activeEntry || loadingSection !== null || isLoading) return;
      const targetKey = activeKey || activeEntry.tu_tieng_nhat;

      setLoadingSection(sectionKey);
      try {
        const updatedEntry = await fetchAdditionalSection(activeEntry, sectionKey);
        setActiveEntry(updatedEntry);

        setHistory((prev) =>
          prev.map((item) => {
            if (item.tu !== targetKey) return item;
            const updatedRecord: HistoryItem = {
              ...item,
              data: updatedEntry,
              savedAt: Date.now(),
            };
            void putHistoryItemToDb(updatedRecord);
            return updatedRecord;
          })
        );
      } catch (err) {
        if (err instanceof MissingApiKeyError) {
          setApiKeyModal({
            open: true,
            reason: 'Nhập Google AI API key cá nhân để tải thêm mục phân tích này.',
          });
          return;
        }
        showNotice(
          err instanceof Error ? err.message : 'Không thể tải thêm mục phân tích này.'
        );
      } finally {
        setLoadingSection(null);
      }
    },
    [activeEntry, activeKey, isLoading, loadingSection, showNotice]
  );

  const handleToggleFavorite = useCallback((term: string) => {
    setHistory((prev) =>
      prev.map((item) => {
        if (item.tu !== term) return item;
        const updated: HistoryItem = { ...item, isFavorite: !item.isFavorite };
        void putHistoryItemToDb(updated);
        return updated;
      })
    );
  }, []);

  const handleUpdateTag = useCallback((term: string, nextTag: string) => {
    setHistory((prev) =>
      prev.map((item) => {
        if (item.tu !== term) return item;
        const updated: HistoryItem = {
          ...item,
          tag: nextTag.trim() || undefined,
        };
        void putHistoryItemToDb(updated);
        return updated;
      })
    );
  }, []);

  const handleSaveQaThread = useCallback((updatedThread: QaThread) => {
    setQaThreads((prev) => {
      const without = prev.filter((t) => t.id !== updatedThread.id);
      const next = [updatedThread, ...without].slice(0, 30);
      void setDbSetting('qa_threads', next);
      return next;
    });
  }, []);

  const handleDeleteQaThread = useCallback(
    (threadId: string) => {
      setQaThreads((prev) => {
        const next = prev.filter((t) => t.id !== threadId);
        void setDbSetting('qa_threads', next);
        return next;
      });
      setActiveQaThreadId((prev) => (prev === threadId ? null : prev));
      showNotice('Đã xóa cuộc hỏi đáp.');
    },
    [showNotice]
  );

  const handleAskAiAboutEntry = useCallback((entry: DictionaryEntry) => {
    setActiveQaThreadId(null);
    setQaPrefill({
      text: `Giải thích rõ hơn cách dùng thực tế và lưu ý khi sử dụng "${entry.tu_tieng_nhat}" (${entry.cach_doc}).`,
      attachContext: true,
      nonce: Date.now(),
    });
    setActiveView('qa');
  }, []);

  const handleCancelSearch = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const handleSelectHistory = useCallback((item: HistoryItem) => {
    abortControllerRef.current?.abort();
    setActiveView('dictionary');
    setError(null);
    setLoadingSection(null);
    setQueryInput(item.tu);
    setLastQuery(item.tu);
    setActiveEntry(item.data);
    setActiveKey(item.tu);
    setCustomStrokeText(null);
  }, []);

  const handleDeleteHistory = useCallback(
    (term: string) => {
      void deleteHistoryItemFromDb(term);
      setHistory((prev) => {
        const next = prev.filter((item) => item.tu !== term);
        if (activeKey === term || activeEntry?.tu_tieng_nhat === term || lastQuery === term) {
          const fallback = next.length > 0 ? next[next.length - 1] : null;
          setActiveEntry(fallback ? fallback.data : null);
          setActiveKey(fallback ? fallback.tu : null);
          setCustomStrokeText(null);
        }
        return next;
      });
      showNotice(`Đã xóa "${term}" khỏi lịch sử.`);
    },
    [activeKey, activeEntry, lastQuery, showNotice]
  );

  const handleRefreshCurrent = useCallback(() => {
    const target = activeEntry?.van_ban_goc || activeEntry?.tu_tieng_nhat || queryInput.trim() || lastQuery;
    if (!target) return;
    executeSearch(target, { forceRefresh: true });
  }, [activeEntry, queryInput, lastQuery, executeSearch]);

  const handleExportAnkiCsv = useCallback(() => {
    try {
      const csv = buildAnkiCsv(history);
      downloadTextFile(csv, 'nihongo-jisho-anki.csv', 'text/csv;charset=utf-8');
      showNotice(`Đã xuất ${history.length} từ sang tệp Anki CSV.`);
    } catch {
      showNotice('Không thể xuất tệp Anki CSV.');
    }
  }, [history, showNotice]);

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
      showNotice(`Đã xuất ${history.length} mục học tập ra tệp JSON.`);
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
            showNotice(`Đã nhập và gộp thành công (${merged.length} mục).`);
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

  const anyModalOpen =
    Boolean(kanjiModalState) || isHandwritingOpen || isOcrOpen || isGuideOpen || apiKeyModal.open;

  // Power-user selection shortcuts (s, d, l, k) + Shift+Enter refresh
  useEffect(() => {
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
        executeSearch(selection);
      } else if (lower === 'd') {
        event.preventDefault();
        setCustomStrokeText(selection);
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
  }, [activeView, anyModalOpen, isLoading, executeSearch, handleRefreshCurrent, showNotice]);

  // Unique Kanji in the current entry for instant 0ms Hán-Việt breakdown panel
  const activeKanjiChars = useMemo(
    () => (activeEntry ? extractKanjiChars(activeEntry.tu_tieng_nhat) : []),
    [activeEntry]
  );

  // Combine sentence tokens and explanation vocab cleanly without duplicates
  const relatedVocab = useMemo<RelatedVocabItem[]>(() => {
    if (!activeEntry) return [];
    const seen = new Set<string>();
    const list: RelatedVocabItem[] = [];

    const pushItem = (item: RelatedVocabItem) => {
      const key = item.tu_vung.trim();
      if (!key || seen.has(key)) return;
      seen.add(key);
      list.push(item);
    };

    if (activeEntry.tach_tu_vung?.length) {
      for (const tok of activeEntry.tach_tu_vung) {
        pushItem({
          tu_vung: tok.dang_tu_dien || tok.tu_vung,
          cach_doc: tok.cach_doc,
          y_nghia: tok.y_nghia,
        });
      }
    }

    for (const exp of activeEntry.giai_thich ?? []) {
      for (const vocab of exp.danh_sach_tat_ca_tu_vung ?? []) {
        pushItem(vocab);
      }
    }

    return list;
  }, [activeEntry]);

  const handleInsertChar = useCallback((char: string) => {
    setQueryInput((prev) => `${prev}${char}`);
  }, []);

  const handleApplyOcrText = useCallback(
    (text: string) => {
      setQueryInput(text);
      if (text) {
        executeSearch(text);
      }
    },
    [executeSearch]
  );

  const activeHistoryItem = useMemo(
    () => (activeKey ? history.find((item) => item.tu === activeKey) : undefined),
    [history, activeKey]
  );

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 transition-colors dark:bg-[#111110] dark:text-stone-100">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenApiKey={() => setApiKeyModal({ open: true, reason: null })}
        onOpenGuide={() => setIsGuideOpen(true)}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
      />

      {/* Contextual floating selection toolbar on Japanese text highlight */}
      <SelectionPopover
        enabled={activeView === 'dictionary' && !anyModalOpen}
        onLookup={(text) => {
          setQueryInput(text);
          executeSearch(text);
        }}
        onShowStroke={(text) => {
          setCustomStrokeText(text);
          showNotice(`Đang hiển thị thứ tự nét cho "${text}".`);
        }}
        onSpeak={(text) => {
          const ok = speakJapanese(text);
          if (!ok) showNotice('Trình duyệt hiện tại không hỗ trợ phát âm tiếng Nhật.');
        }}
        onOpenKanji={(chars) => setKanjiModalState({ chars })}
      />

      {/* Inline non-blocking toast notification */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 max-w-sm rounded-lg border border-stone-700 bg-stone-900 px-4 py-2.5 text-xs font-medium text-stone-100 shadow-lg dark:border-stone-700 dark:bg-stone-800"
        >
          {notice}
        </div>
      )}

      <main
        className={
          activeView === 'qa'
            ? 'mx-auto h-[calc(100dvh-3.5rem)] max-w-[1440px] overflow-hidden px-3 py-3 sm:px-6 sm:py-4'
            : 'mx-auto max-w-[1440px] px-4 py-5 sm:px-6'
        }
      >
        {activeView === 'flashcards' ? (
          <FlashcardsView
            historyItems={history}
            onBackToDictionary={() => setActiveView('dictionary')}
            onNotify={showNotice}
          />
        ) : activeView === 'qa' ? (
          <AskAiView
            threads={qaThreads}
            activeThreadId={activeQaThreadId}
            activeEntry={activeEntry}
            deepThinking={deepThinking}
            onToggleDeepThinking={handleToggleDeepThinking}
            prefillDraft={qaPrefill}
            onSelectThread={setActiveQaThreadId}
            onSaveThread={handleSaveQaThread}
            onDeleteThread={handleDeleteQaThread}
            onLookupTerm={(term) => {
              setQueryInput(term);
              executeSearch(term);
            }}
            onRequireApiKey={(reason) => setApiKeyModal({ open: true, reason })}
            onNotify={showNotice}
          />
        ) : (
          <div
            className={`grid grid-cols-1 gap-5 items-start transition-all ${
              isHistoryCollapsed
                ? 'lg:grid-cols-[48px_minmax(0,1fr)_360px]'
                : 'lg:grid-cols-[264px_minmax(0,1fr)_360px]'
            }`}
          >
            {/* Left Column: Sticky Collapsible Search History */}
            <div className="order-3 lg:order-1 lg:sticky lg:top-[4.75rem]">
              <HistorySidebar
                items={history}
                activeTerm={activeKey}
                isCollapsed={isHistoryCollapsed}
                onToggleCollapse={handleToggleHistoryCollapsed}
                onSelect={handleSelectHistory}
                onDelete={handleDeleteHistory}
                onToggleFavorite={handleToggleFavorite}
              />
            </div>

            {/* Center Column: Unified Smart Search Box + Dictionary Study Card */}
            <div className="order-1 lg:order-2 space-y-5 min-w-0">
              <CommandSearchBox
                queryInput={queryInput}
                onQueryChange={setQueryInput}
                onSubmitSearch={(term) => executeSearch(term)}
                onCancelSearch={handleCancelSearch}
                isLoading={isLoading}
                deepThinking={deepThinking}
                onToggleDeepThinking={handleToggleDeepThinking}
                filters={analysisFilters}
                onToggleFilter={handleToggleFilter}
                onSelectFilterPreset={handleSelectFilterPreset}
                history={history}
                onSelectHistory={handleSelectHistory}
                onOpenHandwriting={() => setIsHandwritingOpen(true)}
                onOpenOcr={() => setIsOcrOpen(true)}
                inputRef={inputRef}
              />

              <DictionaryResultView
                entry={activeEntry}
                isFavorite={Boolean(activeHistoryItem?.isFavorite)}
                tag={activeHistoryItem?.tag ?? ''}
                isLoading={isLoading}
                deepThinking={deepThinking}
                thinkingProgress={thinkingProgress}
                loadingSection={loadingSection}
                error={error}
                lastQuery={lastQuery}
                onRetry={() => executeSearch(lastQuery || queryInput, { forceRefresh: true })}
                onCancelSearch={handleCancelSearch}
                onRefreshEntry={handleRefreshCurrent}
                onToggleFavorite={
                  activeKey ? () => handleToggleFavorite(activeKey) : undefined
                }
                onUpdateTag={
                  activeKey ? (nextTag) => handleUpdateTag(activeKey, nextTag) : undefined
                }
                onLoadSection={handleLoadAdditionalSection}
                onOpenKanjiModal={(chars, initialChar) => setKanjiModalState({ chars, initialChar })}
                onLookupTerm={(term) => {
                  setQueryInput(term);
                  executeSearch(term);
                }}
                onAskAi={handleAskAiAboutEntry}
                onNotify={showNotice}
              />
            </div>

            {/* Right Column: Sticky Kanji Writing Practice + Instant Hán-Việt Breakdown + Related Vocab */}
            <div className="order-2 lg:order-3 space-y-5 min-w-0 lg:sticky lg:top-[4.75rem] lg:max-h-[calc(100dvh-5.75rem)] lg:overflow-y-auto lg:pr-1 thin-scrollbar">
              <WritingPracticePanel
                entry={activeEntry}
                customText={customStrokeText}
                onClearCustomText={() => setCustomStrokeText(null)}
                onOpenKanjiModal={(chars, initialChar) => setKanjiModalState({ chars, initialChar })}
              />

              <LocalKanjiBreakdownPanel
                kanjiChars={activeKanjiChars}
                onOpenKanjiModal={(chars, initialChar) => setKanjiModalState({ chars, initialChar })}
              />

              {relatedVocab.length > 0 && (
                <section
                  aria-label="Từ vựng liên quan"
                  className="rounded-xl border border-stone-200/90 bg-white p-4 sm:p-5 dark:border-stone-800 dark:bg-[#1A1918]"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      Từ vựng liên quan
                    </h2>
                    <span className="font-mono text-xs tabular-nums text-stone-400">
                      {relatedVocab.length} mục
                    </span>
                  </div>

                  <RelatedVocabTable
                    items={relatedVocab}
                    onLookupWord={(word) => {
                      setQueryInput(word);
                      executeSearch(word);
                    }}
                  />
                </section>
              )}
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
          onExportAnkiCsv={handleExportAnkiCsv}
          onImportHistory={handleImportHistory}
          onClose={() => setIsGuideOpen(false)}
        />
      )}

      {apiKeyModal.open && (
        <ApiKeyModal
          reasonMessage={apiKeyModal.reason}
          onSaved={(hasKey) =>
            showNotice(hasKey ? 'Đã lưu cấu hình API & mô hình AI.' : 'Đã xóa API key khỏi trình duyệt.')
          }
          onClose={() => setApiKeyModal({ open: false, reason: null })}
        />
      )}
    </div>
  );
}

export default App;
