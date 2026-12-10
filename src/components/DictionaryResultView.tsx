import { BookOpen, ExternalLink, RefreshCw, Volume2 } from 'lucide-react';
import type { DictionaryEntry } from '../types/dictionary';
import { extractKanjiChars, normalizeExamples } from '../utils/japanese';
import { speakJapanese } from '../utils/speech';
import type { ThinkingProgressSnapshot } from '../utils/thinkingStream';
import { AgentThinkingPanel, ThinkingTraceDisclosure } from './AgentThinkingPanel';

interface DictionaryResultViewProps {
  entry: DictionaryEntry | null;
  isLoading: boolean;
  thinkingProgress: ThinkingProgressSnapshot | null;
  error: string | null;
  lastQuery: string;
  onRetry: () => void;
  onCancelSearch: () => void;
  onRefreshEntry: () => void;
  onOpenKanjiModal: (kanjiChars: string[], initialChar?: string) => void;
  onLookupTerm: (term: string) => void;
  onNotify: (message: string) => void;
}

export function DictionaryResultView({
  entry,
  isLoading,
  thinkingProgress,
  error,
  lastQuery,
  onRetry,
  onCancelSearch,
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
    const activeProgress: ThinkingProgressSnapshot = thinkingProgress ?? {
      query: lastQuery,
      phase: 'connecting',
      thoughtText: '',
      answerBuffer: '',
      startedAt: Date.now(),
    };
    return <AgentThinkingPanel progress={activeProgress} onCancel={onCancelSearch} />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-200 bg-white p-6 dark:border-rose-900/60 dark:bg-slate-900"
      >
        <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
          Không thể hoàn tất phân tích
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
        </div>
      </div>
    );
  }

  if (!entry) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
        <BookOpen className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-700" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
          Tài liệu tra cứu &amp; học tiếng Nhật
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
          Nhập từ tiếng Nhật, một câu dài hoặc tiếng Việt — AI sẽ tự nhận diện, chia thể động từ/tính từ, tách từ vựng nhỏ và giải thích ngữ pháp chi tiết.
        </p>
      </div>
    );
  }

  const kanjiChars = extractKanjiChars(entry.tu_tieng_nhat);
  const examples = normalizeExamples(entry.vi_du);
  const explanations = entry.giai_thich ?? [];
  const conjugations = entry.chia_the ?? [];
  const tokens = entry.tach_tu_vung ?? [];
  const grammarPoints = entry.ngu_phap ?? [];
  const isSentence = entry.loai_dau_vao === 'sentence' || entry.tu_tieng_nhat.length > 10;

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      {/* Entry Header */}
      <div
        className={`flex flex-col gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 ${
          isSentence ? '' : 'sm:flex-row sm:items-start sm:justify-between'
        }`}
      >
        <div className="min-w-0 flex-1">
          {entry.van_ban_goc && entry.van_ban_goc !== entry.tu_tieng_nhat && (
            <p className="mb-1.5 text-xs text-slate-500 dark:text-slate-400">
              {entry.loai_dau_vao === 'vn_to_jp' ? 'Tiếng Việt đã nhập: ' : 'Dạng đã nhập: '}
              <span className="font-medium text-slate-700 dark:text-slate-200">{entry.van_ban_goc}</span>
            </p>
          )}

          <h1
            className={`font-jp font-bold tracking-tight text-slate-900 dark:text-slate-50 break-words ${
              isSentence ? 'text-xl sm:text-2xl leading-relaxed' : 'text-3xl'
            }`}
          >
            {entry.tu_tieng_nhat}
          </h1>

          {/* Reading · Romaji · Hán-Việt */}
          {isSentence ? (
            <div className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
              {entry.cach_doc && (
                <p className="font-jp font-medium leading-relaxed text-indigo-700 dark:text-indigo-400 break-words">
                  {entry.cach_doc}
                </p>
              )}
              {entry.romaji && (
                <p className="font-mono text-xs leading-relaxed text-slate-500 dark:text-slate-400 break-words">
                  {entry.romaji}
                </p>
              )}
              {entry.am_han_viet && entry.am_han_viet !== 'Không có' && (
                <p className="text-xs font-medium tracking-wide text-slate-600 dark:text-slate-300 break-words">
                  {entry.am_han_viet}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
              {entry.cach_doc && (
                <span className="font-jp font-medium text-indigo-700 dark:text-indigo-400">
                  {entry.cach_doc}
                </span>
              )}
              {entry.romaji && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {entry.romaji}
                  </span>
                </>
              )}
              {entry.am_han_viet && entry.am_han_viet !== 'Không có' && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-medium tracking-wide text-slate-600 dark:text-slate-300">
                    {entry.am_han_viet}
                  </span>
                </>
              )}
            </div>
          )}

          {/* Grammatical classification metadata (Word class · Group · JLPT) */}
          {(entry.tu_loai || entry.cap_do_jlpt) && (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              {entry.tu_loai && (
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {entry.tu_loai}
                </span>
              )}
              {entry.tu_loai && entry.cap_do_jlpt && (
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              )}
              {entry.cap_do_jlpt && (
                <span className="font-mono font-medium text-slate-600 dark:text-slate-300">
                  JLPT {entry.cap_do_jlpt}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Action controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleSpeak(entry.tu_tieng_nhat || entry.cach_doc)}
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
            title="Phân tích lại bằng AI (Shift + Enter)"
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

      {/* Collapsible AI Reasoning Trace (when generated via Thinking Mode) */}
      {entry.qua_trinh_suy_luan && (
        <ThinkingTraceDisclosure
          key={entry.tu_tieng_nhat}
          thoughtText={entry.qua_trinh_suy_luan}
          durationMs={entry.thoi_gian_suy_luan_ms}
        />
      )}

      {/* Primary Vietnamese Meaning & Study Note */}
      <section className="mt-5">
        <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {isSentence ? 'Bản dịch tiếng Việt' : 'Nghĩa tiếng Việt'}
        </h2>
        <p className="mt-1.5 text-lg font-semibold leading-snug text-slate-900 dark:text-slate-100">
          {entry.nghia_tieng_viet}
        </p>

        {entry.ghi_chu_hoc_tap && (
          <div className="mt-3.5 border-l-2 border-indigo-600 pl-3.5 dark:border-indigo-400">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Ghi chú học tập
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {entry.ghi_chu_hoc_tap}
            </p>
          </div>
        )}
      </section>

      {/* Verb / Adjective Conjugation Table */}
      {conjugations.length > 0 && (
        <section
          aria-label="Bảng chia thể"
          className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Bảng chia thể {entry.nhom_tu ? `(${entry.nhom_tu})` : ''}
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              {conjugations.length} dạng
            </span>
          </div>

          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="py-2 pl-3 pr-2 font-medium">Thể</th>
                  <th className="py-2 px-2 font-medium">Dạng chia</th>
                  <th className="py-2 px-2 font-medium hidden sm:table-cell">Cách dùng / Nghĩa</th>
                  <th className="py-2 pl-2 pr-3 font-medium text-right w-10">
                    <span className="sr-only">Nghe</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {conjugations.map((item, idx) => (
                  <tr
                    key={`${item.ten_the}-${idx}`}
                    className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <td className="py-2.5 pl-3 pr-2 text-xs font-medium text-slate-600 dark:text-slate-300 align-top">
                      {item.ten_the}
                    </td>
                    <td className="py-2.5 px-2 align-top">
                      <p className="font-jp font-semibold text-slate-900 dark:text-slate-100">
                        {item.dang_chia}
                      </p>
                      {item.cach_doc && item.cach_doc !== item.dang_chia && (
                        <p className="font-jp text-xs text-slate-500 dark:text-slate-400">
                          {item.cach_doc}
                        </p>
                      )}
                      {item.y_nghia && (
                        <p className="mt-0.5 text-xs text-slate-500 sm:hidden dark:text-slate-400">
                          {item.y_nghia}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-xs text-slate-600 hidden sm:table-cell dark:text-slate-400 align-top">
                      {item.y_nghia || '—'}
                    </td>
                    <td className="py-2 pl-2 pr-3 text-right align-top">
                      <button
                        type="button"
                        onClick={() => handleSpeak(item.dang_chia.split('/')[0].replace(/\+\s*N/g, '').trim())}
                        aria-label={`Nghe phát âm ${item.dang_chia}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-indigo-700 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Sentence Word-by-Word Token Breakdown */}
      {tokens.length > 0 && (
        <section
          aria-label="Tách từ vựng trong câu"
          className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Tách từ vựng trong câu
            </h2>
            <span className="text-xs text-slate-400">
              Nhấn vào từ để tra chi tiết
            </span>
          </div>

          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="py-2 pl-3 pr-2 font-medium">Từ vựng</th>
                  <th className="py-2 px-2 font-medium">Từ loại</th>
                  <th className="py-2 pl-2 pr-3 font-medium">Ý nghĩa &amp; vai trò</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {tokens.map((tok, idx) => {
                  const lookupTarget = tok.dang_tu_dien || tok.tu_vung;
                  return (
                    <tr
                      key={`${tok.tu_vung}-${idx}`}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-2.5 pl-3 pr-2 align-top">
                        <button
                          type="button"
                          onClick={() => onLookupTerm(lookupTarget)}
                          className="font-jp font-semibold text-indigo-700 hover:underline text-left dark:text-indigo-400"
                          title={`Tra cứu chi tiết "${lookupTarget}"`}
                        >
                          {tok.tu_vung}
                        </button>
                        {tok.cach_doc && tok.cach_doc !== tok.tu_vung && (
                          <p className="font-jp text-xs text-slate-500 dark:text-slate-400">
                            {tok.cach_doc}
                          </p>
                        )}
                        {tok.dang_tu_dien && tok.dang_tu_dien !== tok.tu_vung && (
                          <p className="mt-0.5 font-jp text-[11px] text-slate-400 dark:text-slate-500">
                            Gốc: {tok.dang_tu_dien}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-xs text-slate-600 dark:text-slate-300 align-top">
                        {tok.tu_loai}
                      </td>
                      <td className="py-2.5 pl-2 pr-3 align-top">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {tok.y_nghia}
                        </p>
                        {tok.vai_tro && (
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {tok.vai_tro}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Grammar Breakdown */}
      {grammarPoints.length > 0 && (
        <section
          aria-label="Phân tích ngữ pháp"
          className="mt-6 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Phân tích ngữ pháp trong câu
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              {grammarPoints.length} điểm
            </span>
          </div>

          <div className="space-y-4">
            {grammarPoints.map((gp, idx) => (
              <div
                key={`${gp.cau_truc}-${idx}`}
                className="rounded-lg border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                    <span className="mr-2 font-mono text-xs font-medium text-slate-400">
                      {idx + 1}.
                    </span>
                    {gp.cau_truc}
                  </h3>
                  {gp.cap_do && (
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      JLPT {gp.cap_do}
                    </span>
                  )}
                </div>

                {gp.y_nghia && (
                  <p className="mt-1 text-sm font-medium text-indigo-800 dark:text-indigo-300">
                    {gp.y_nghia}
                  </p>
                )}

                {gp.giai_thich && (
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {gp.giai_thich}
                  </p>
                )}

                {gp.vi_du && (
                  <div className="mt-2.5 flex items-start justify-between gap-2 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                    <p className="font-jp text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      <span className="font-sans font-medium text-slate-500 dark:text-slate-500">
                        Ví dụ:{' '}
                      </span>
                      {gp.vi_du}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSpeak(gp.vi_du?.split('(')[0].trim() ?? '')}
                      aria-label={`Nghe ví dụ ngữ pháp ${gp.cau_truc}`}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-indigo-700 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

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
