import { BookOpen, ExternalLink, RefreshCw, Search, Volume2 } from 'lucide-react';
import type { DictionaryEntry, TranslationResult } from '../types/dictionary';
import { extractKanjiChars, normalizeExamples } from '../utils/japanese';
import { speakJapanese } from '../utils/speech';

interface DictionaryResultViewProps {
  entry: DictionaryEntry | null;
  translation: TranslationResult | null;
  isLoading: boolean;
  error: string | null;
  lastQuery: string;
  onRetry: () => void;
  onSwitchToTranslate: () => void;
  onRefreshEntry: () => void;
  onOpenKanjiModal: (kanjiChars: string[], initialChar?: string) => void;
  onLookupTerm: (term: string) => void;
  onNotify: (message: string) => void;
}

export function DictionaryResultView({
  entry,
  translation,
  isLoading,
  error,
  lastQuery,
  onRetry,
  onSwitchToTranslate,
  onRefreshEntry,
  onOpenKanjiModal,
  onLookupTerm,
  onNotify,
}: DictionaryResultViewProps) {
  const handleSpeak = (text: string) => {
    const ok = speakJapanese(text);
    if (!ok) {
      onNotify('Trình duyệt hiện tại không hỗ trợ phát âm tiếng Nhật.');
    }
  };

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-700 dark:border-slate-700 dark:border-t-indigo-400" />
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Đang phân tích ngữ nghĩa và ví dụ cho &ldquo;{lastQuery}&rdquo;...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-200 bg-white p-6 dark:border-rose-900/60 dark:bg-slate-900"
      >
        <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
          Không thể hoàn tất tra cứu
        </h3>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{error}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-700 px-4 text-xs font-medium text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Thử lại
          </button>
          <button
            type="button"
            onClick={onSwitchToTranslate}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            Chuyển sang Dịch nhanh
          </button>
        </div>
      </div>
    );
  }

  if (translation) {
    const japaneseSide = translation.direction === 'jp-vn' ? translation.tuGoc : translation.ketQuaDich;
    return (
      <article className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Kết quả dịch thuật</span>
            <span aria-hidden="true">·</span>
            <span>{translation.direction === 'jp-vn' ? 'Nhật → Việt' : 'Việt → Nhật'}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSpeak(japaneseSide)}
              aria-label="Nghe phát âm tiếng Nhật"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              Nghe
            </button>
            <button
              type="button"
              onClick={() => onLookupTerm(japaneseSide)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-700 px-3 text-xs font-medium text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              Tra từ chi tiết
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Văn bản gốc</p>
            <p className="mt-1 font-jp text-lg font-medium text-slate-900 dark:text-slate-100">
              {translation.tuGoc}
            </p>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Bản dịch</p>
            <p className="mt-1 font-jp text-xl font-semibold text-indigo-800 dark:text-indigo-300">
              {translation.ketQuaDich}
            </p>
            {translation.cachDoc && (
              <p className="mt-2 font-jp text-sm text-slate-600 dark:text-slate-300">
                <span className="font-medium text-slate-500 dark:text-slate-400">Cách đọc: </span>
                {translation.cachDoc}
              </p>
            )}
            {translation.romaji && (
              <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                Romaji: {translation.romaji}
              </p>
            )}
          </div>

          {translation.ghiChu && (
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Ghi chú ngữ pháp & sắc thái</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {translation.ghiChu}
              </p>
            </div>
          )}
        </div>
      </article>
    );
  }

  if (!entry) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
        <BookOpen className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-700" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
          Sẵn sàng tra cứu tiếng Nhật
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
          Nhập từ tiếng Nhật hoặc tiếng Việt vào ô tìm kiếm, vẽ chữ Kanji viết tay, hoặc trích xuất chữ từ hình ảnh để phân tích chi tiết.
        </p>
      </div>
    );
  }

  const kanjiChars = extractKanjiChars(entry.tu_tieng_nhat);
  const examples = normalizeExamples(entry.vi_du);
  const explanations = entry.giai_thich ?? [];

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      {/* Word Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
        <div className="min-w-0">
          <h1 className="font-jp text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {entry.tu_tieng_nhat}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
            <span className="font-jp font-medium text-indigo-700 dark:text-indigo-400">
              {entry.cach_doc}
            </span>
            {entry.am_han_viet && entry.am_han_viet !== 'Không có' && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-medium tracking-wide text-slate-600 dark:text-slate-300">
                  {entry.am_han_viet}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Action controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSpeak(entry.cach_doc || entry.tu_tieng_nhat)}
            aria-label={`Nghe phát âm ${entry.tu_tieng_nhat}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 text-xs font-medium text-white transition-colors hover:bg-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap shrink-0"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>Nghe</span>
          </button>

          {kanjiChars.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenKanjiModal(kanjiChars)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <span>Kanji ({kanjiChars.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefreshEntry}
            title="Tra lại từ này bằng AI (Shift + Enter)"
            aria-label={`Làm mới kết quả cho ${entry.tu_tieng_nhat}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>

          <a
            href={`https://mazii.net/vi-VN/search/word/javi/${encodeURIComponent(entry.tu_tieng_nhat)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Mở ${entry.tu_tieng_nhat} trên Mazii.net`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <span>Mazii</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Primary Vietnamese Meaning */}
      <section className="mt-5">
        <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Nghĩa tiếng Việt
        </h2>
        <p className="mt-1.5 text-lg font-semibold leading-snug text-slate-900 dark:text-slate-100">
          {entry.nghia_tieng_viet}
        </p>
      </section>

      {/* N5 Japanese Explanations */}
      {explanations.length > 0 && (
        <section className="mt-6 space-y-5 border-t border-slate-100 pt-5 dark:border-slate-800">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Giải thích đơn giản (Trình độ N5)
          </h2>

          {explanations.map((exp, idx) => (
            <div key={idx} className="space-y-2.5">
              {explanations.length > 1 && (
                <p className="font-mono text-xs text-slate-400">Nghĩa {idx + 1}</p>
              )}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-jp text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                    {exp.giai_thich_tieng_nhat}
                  </p>
                  {exp.phien_am_hiragana && (
                    <p className="mt-1 font-jp text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {exp.phien_am_hiragana}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleSpeak(exp.giai_thich_tieng_nhat)}
                  aria-label="Nghe câu giải thích tiếng Nhật"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-indigo-700 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {exp.giai_thich_tieng_viet}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Examples */}
      {examples.length > 0 && (
        <section className="mt-6 space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Ví dụ sử dụng
          </h2>
          <div className="space-y-3.5">
            {examples.map((ex, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-jp text-sm font-medium text-slate-900 dark:text-slate-100">
                    {ex.vi_du_tieng_nhat}
                  </p>
                  {ex.phien_am_hiragana && (
                    <p className="font-jp text-xs text-slate-500 dark:text-slate-400">
                      {ex.phien_am_hiragana}
                    </p>
                  )}
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {ex.vi_du_tieng_viet}
                  </p>
                </div>
                {ex.vi_du_tieng_nhat && (
                  <button
                    type="button"
                    onClick={() => handleSpeak(ex.vi_du_tieng_nhat)}
                    aria-label={`Nghe câu ví dụ ${idx + 1}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-indigo-700 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
