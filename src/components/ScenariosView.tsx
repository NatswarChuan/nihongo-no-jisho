import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  BookmarkPlus,
  Check,
  Loader2,
  MessageSquare,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { ROLEPLAY_SCENARIOS, SCENARIO_CATEGORIES, SCENARIO_PHRASES } from '../data/scenarios';
import { MissingApiKeyError, sendRoleplayTurn } from '../services/api';
import type {
  RoleplayScenario,
  RoleplayTurn,
  ScenarioCategoryId,
  ScenarioPhrase,
} from '../types/dictionary';
import { isJapaneseBrowserLocale } from '../utils/queryIntelligence';
import { speakJapanese, speakVietnamese } from '../utils/speech';

interface ScenariosViewProps {
  onInspectPhrase: (query: string) => void;
  onSavePhrase: (phrase: ScenarioPhrase) => void;
  savedWords: Set<string>;
  onOpenApiKeyModal: () => void;
}

type ScenarioSubTab = 'phrasebook' | 'roleplay';
type CategoryFilter = 'all' | ScenarioCategoryId;

function createOpeningTurn(scenario: RoleplayScenario): RoleplayTurn {
  return {
    id: `open-${scenario.id}`,
    speaker: 'ai',
    textJp: scenario.openingJp,
    reading: scenario.openingReading,
    textVi: scenario.openingVi,
  };
}

export const ScenariosView: React.FC<ScenariosViewProps> = ({
  onInspectPhrase,
  onSavePhrase,
  savedWords,
  onOpenApiKeyModal,
}) => {
  const isJaLocale = isJapaneseBrowserLocale();
  const [subTab, setSubTab] = useState<ScenarioSubTab>('phrasebook');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [phraseSearch, setPhraseSearch] = useState('');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    ROLEPLAY_SCENARIOS[0].id
  );

  const activeScenario = useMemo(
    () => ROLEPLAY_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? ROLEPLAY_SCENARIOS[0],
    [selectedScenarioId]
  );

  const [turns, setTurns] = useState<RoleplayTurn[]>(() => [createOpeningTurn(activeScenario)]);
  const [draftReply, setDraftReply] = useState('');
  const [sending, setSending] = useState(false);
  const [roleplayError, setRoleplayError] = useState<string | null>(null);
  const [justSavedIds, setJustSavedIds] = useState<Set<string>>(new Set());
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns, sending]);

  const filteredPhrases = useMemo(() => {
    const q = phraseSearch.trim().toLowerCase();
    return SCENARIO_PHRASES.filter((p) => {
      if (activeCategory !== 'all' && p.category !== activeCategory) return false;
      if (!q) return true;
      return (
        p.japanese.toLowerCase().includes(q) ||
        p.reading.toLowerCase().includes(q) ||
        p.vietnamese.toLowerCase().includes(q) ||
        p.subtopic.toLowerCase().includes(q) ||
        p.note.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, phraseSearch]);

  const handleSelectScenario = (scenario: RoleplayScenario) => {
    setSelectedScenarioId(scenario.id);
    setTurns([createOpeningTurn(scenario)]);
    setDraftReply('');
    setRoleplayError(null);
  };

  const handleSavePhraseClick = (phrase: ScenarioPhrase) => {
    onSavePhrase(phrase);
    setJustSavedIds((prev) => {
      const next = new Set(prev);
      next.add(phrase.id);
      return next;
    });
  };

  const handleSendReply = async (messageOverride?: string) => {
    const content = (messageOverride ?? draftReply).trim();
    if (!content || sending) return;

    const userTurn: RoleplayTurn = {
      id: `user-${Date.now()}`,
      speaker: 'user',
      textJp: content,
    };

    const nextHistory = [...turns, userTurn];
    setTurns(nextHistory);
    setDraftReply('');
    setRoleplayError(null);
    setSending(true);

    try {
      const reply = await sendRoleplayTurn(activeScenario, nextHistory, content);
      const aiTurn: RoleplayTurn = {
        id: `ai-${Date.now()}`,
        speaker: 'ai',
        textJp: reply.reply_jp,
        reading: reply.reply_reading,
        textVi: reply.reply_vi,
        feedbackTip: reply.feedback_tip,
        naturalSuggestion: reply.natural_suggestion,
      };
      setTurns((prev) => [...prev, aiTurn]);
    } catch (error) {
      if (error instanceof MissingApiKeyError) {
        onOpenApiKeyModal();
      }
      setRoleplayError(
        error instanceof Error ? error.message : 'Không thể phản hồi hội thoại lúc này.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Editorial header & sub-navigation */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-stone-200/80 dark:border-stone-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E4068] dark:text-[#86B3E6]">
            {isJaLocale ? '実践フレーズ & AIロールプレイ' : 'Thực hành theo ngữ cảnh'}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-950 dark:text-stone-50 tracking-tight mt-0.5">
            {isJaLocale ? 'Tình huống giao tiếp · 場面別会話' : 'Tình huống giao tiếp thực tế'}
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            Mẫu câu dùng ngay cho XKLĐ, công sở IT, trường học và người Nhật học tiếng Việt — kèm nhập vai AI.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Chế độ học tình huống"
          className="inline-flex items-center p-0.5 rounded-lg border border-stone-200 bg-stone-100/80 dark:border-stone-800 dark:bg-[#141413] self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'phrasebook'}
            onClick={() => setSubTab('phrasebook')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'phrasebook'
                ? 'bg-white text-stone-950 shadow-2xs dark:bg-[#1A1918] dark:text-stone-50'
                : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mẫu câu thực tế</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'roleplay'}
            onClick={() => setSubTab('roleplay')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'roleplay'
                ? 'bg-white text-stone-950 shadow-2xs dark:bg-[#1A1918] dark:text-stone-50'
                : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Luyện hội thoại AI</span>
          </button>
        </div>
      </div>

      {subTab === 'phrasebook' ? (
        <div className="space-y-5">
          {/* Category switcher + instant 0ms search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeCategory === 'all'
                    ? 'border-[#C83E2B]/40 bg-[#C83E2B]/[0.07] text-[#A93120] dark:border-[#E05A47]/45 dark:bg-[#E05A47]/15 dark:text-[#F4897B]'
                    : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-800 dark:bg-[#1A1918] dark:text-stone-300 dark:hover:text-stone-100'
                }`}
              >
                {isJaLocale ? 'すべて · Tất cả' : 'Tất cả'}
              </button>
              {SCENARIO_CATEGORIES.map((cat) => {
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#C83E2B]/40 bg-[#C83E2B]/[0.07] text-[#A93120] dark:border-[#E05A47]/45 dark:bg-[#E05A47]/15 dark:text-[#F4897B]'
                        : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-800 dark:bg-[#1A1918] dark:text-stone-300 dark:hover:text-stone-100'
                    }`}
                  >
                    {isJaLocale ? cat.jpLabel : cat.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64 shrink-0">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400"
                aria-hidden="true"
              />
              <label htmlFor="scenario-phrase-search" className="sr-only">
                Tìm mẫu câu tình huống
              </label>
              <input
                id="scenario-phrase-search"
                type="text"
                value={phraseSearch}
                onChange={(e) => setPhraseSearch(e.target.value)}
                placeholder="Tìm nhanh (bệnh viện, spec, phở...)"
                className="h-8 w-full rounded-lg border border-stone-200 bg-white pl-8 pr-7 text-xs text-stone-800 placeholder:text-stone-400 focus:border-[#C83E2B] focus:outline-none dark:border-stone-800 dark:bg-[#1A1918] dark:text-stone-200 dark:placeholder:text-stone-500"
              />
              {phraseSearch && (
                <button
                  type="button"
                  onClick={() => setPhraseSearch('')}
                  aria-label="Xóa từ khóa lọc mẫu câu"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <p className="text-xs text-stone-500 dark:text-stone-400">
            {activeCategory === 'all'
              ? `Hiển thị ${filteredPhrases.length} mẫu câu song ngữ Nhật ↔ Việt sẵn dùng ngay không cần chờ AI.`
              : SCENARIO_CATEGORIES.find((c) => c.id === activeCategory)?.description}
          </p>

          {filteredPhrases.length === 0 && (
            <div className="rounded-xl border border-stone-200/90 bg-white px-6 py-10 text-center text-xs text-stone-500 dark:border-stone-800 dark:bg-[#1A1918] dark:text-stone-400">
              Không tìm thấy mẫu câu khớp với “{phraseSearch}”.
            </div>
          )}

          {/* Clean 2-column phrase cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredPhrases.map((phrase) => {
              const isSaved =
                savedWords.has(phrase.japanese) || justSavedIds.has(phrase.id);
              return (
                <article
                  key={phrase.id}
                  className="bg-white border border-stone-200/90 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3 dark:bg-[#1A1918] dark:border-stone-800"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400 mb-2">
                      <span className="font-semibold text-[#1E4068] dark:text-[#86B3E6]">
                        {phrase.subtopic}
                      </span>
                      <span>{phrase.register}</span>
                    </div>

                    <p className="font-jp text-base sm:text-lg font-medium text-stone-950 dark:text-stone-50 leading-relaxed">
                      {phrase.japanese}
                    </p>
                    <p className="font-jp text-xs text-[#1E4068] dark:text-[#86B3E6] mt-1 leading-relaxed">
                      {phrase.reading}
                    </p>
                    <p className="text-sm font-medium text-stone-900 dark:text-stone-100 mt-2.5">
                      {phrase.vietnamese}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-2.5 pt-2.5 border-t border-stone-100 dark:border-stone-800/80 leading-relaxed">
                      {phrase.note}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-stone-100 dark:border-stone-800/80">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakJapanese(phrase.japanese, 0.9)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 bg-[#FAF9F6] text-xs font-medium text-stone-700 hover:border-stone-300 hover:text-stone-950 transition-colors cursor-pointer dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200"
                        aria-label={`Nghe tiếng Nhật câu ${phrase.subtopic}`}
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>JP</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => speakJapanese(phrase.japanese, 0.65)}
                        className="px-2 py-1 rounded-md border border-stone-200 bg-[#FAF9F6] text-[11px] font-mono text-stone-600 hover:text-stone-950 transition-colors cursor-pointer dark:border-stone-700 dark:bg-[#141413] dark:text-stone-300"
                        title="Nghe chậm 0.65x"
                      >
                        0.7×
                      </button>
                      <button
                        type="button"
                        onClick={() => speakVietnamese(phrase.vietnamese)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 bg-[#FAF9F6] text-xs font-medium text-stone-700 hover:border-stone-300 hover:text-stone-950 transition-colors cursor-pointer dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200"
                        aria-label={`Nghe tiếng Việt câu ${phrase.subtopic}`}
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>VN</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSavePhraseClick(phrase)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                          isSaved
                            ? 'border-[#1E4068]/35 bg-[#1E4068]/[0.07] text-[#1E4068] dark:border-[#86B3E6]/40 dark:bg-[#86B3E6]/12 dark:text-[#A9CBF2]'
                            : 'border-stone-200 bg-white text-stone-600 hover:text-stone-950 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-300'
                        }`}
                      >
                        {isSaved ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Đã lưu</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Lưu</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onInspectPhrase(
                            phrase.category === 'jp_to_vn'
                              ? phrase.vietnamese
                              : phrase.japanese
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 bg-white text-xs font-medium text-stone-800 hover:border-[#C83E2B]/50 hover:text-[#C83E2B] transition-colors cursor-pointer dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 dark:hover:border-[#E05A47]/50 dark:hover:text-[#F4897B]"
                      >
                        <Search className="w-3 h-3" aria-hidden="true" />
                        <span>Phân tích</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        /* Interactive AI Roleplay Simulator */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Scenario picker sidebar */}
          <aside className="lg:col-span-4 space-y-2">
            <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 px-1">
              Chọn tình huống nhập vai ({ROLEPLAY_SCENARIOS.length})
            </p>
            {ROLEPLAY_SCENARIOS.map((sc) => {
              const selected = sc.id === activeScenario.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectScenario(sc)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#C83E2B]/45 bg-[#C83E2B]/[0.06] dark:border-[#E05A47]/50 dark:bg-[#E05A47]/12'
                      : 'border-stone-200/90 bg-white hover:border-stone-300 dark:border-stone-800 dark:bg-[#1A1918] dark:hover:border-stone-700'
                  }`}
                >
                  <p
                    className={`text-sm font-semibold ${
                      selected
                        ? 'text-[#A93120] dark:text-[#F4897B]'
                        : 'text-stone-900 dark:text-stone-100'
                    }`}
                  >
                    {sc.title}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-snug">
                    {sc.subtitle}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Roleplay conversation pane */}
          <section className="lg:col-span-8 bg-white border border-stone-200/90 rounded-xl overflow-hidden flex flex-col dark:bg-[#1A1918] dark:border-stone-800">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 bg-[#FAF9F6] flex items-start justify-between gap-3 dark:border-stone-800 dark:bg-[#141413]">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-stone-950 dark:text-stone-50">
                  {activeScenario.title}
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Đối tác:{' '}
                  <span className="text-stone-800 dark:text-stone-200 font-medium">
                    {activeScenario.partnerRole}
                  </span>{' '}
                  · Mục tiêu: {activeScenario.userGoal}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectScenario(activeScenario)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-200 bg-white text-xs font-medium text-stone-600 hover:text-stone-950 shrink-0 cursor-pointer dark:border-stone-700 dark:bg-[#1A1918] dark:text-stone-300"
                title="Bắt đầu lại cuộc hội thoại"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Làm mới</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 max-h-[420px] overflow-y-auto">
              {turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col ${
                    turn.speaker === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl px-4 py-3 border ${
                      turn.speaker === 'user'
                        ? 'bg-[#C83E2B]/[0.07] border-[#C83E2B]/25 text-stone-900 dark:bg-[#E05A47]/15 dark:border-[#E05A47]/35 dark:text-stone-100'
                        : 'bg-[#FAF9F6] border-stone-200/80 text-stone-900 dark:bg-[#141413] dark:border-stone-800 dark:text-stone-100'
                    }`}
                  >
                    {turn.speaker === 'ai' ? (
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-jp text-sm sm:text-base font-medium leading-relaxed">
                            {activeScenario.direction === 'vn_practice'
                              ? turn.textVi || turn.textJp
                              : turn.textJp}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              activeScenario.direction === 'vn_practice'
                                ? speakVietnamese(turn.textVi || turn.textJp)
                                : speakJapanese(turn.textJp)
                            }
                            className="p-1.5 rounded-md text-stone-400 hover:text-[#C83E2B] hover:bg-white shrink-0 cursor-pointer dark:hover:bg-stone-800 dark:hover:text-[#E05A47]"
                            aria-label="Nghe câu thoại đối tác"
                          >
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        {activeScenario.direction === 'jp_practice' && turn.reading && (
                          <p className="font-jp text-xs text-[#1E4068] dark:text-[#86B3E6]">
                            {turn.reading}
                          </p>
                        )}
                        <p className="text-xs text-stone-600 dark:text-stone-400">
                          {activeScenario.direction === 'vn_practice' ? turn.textJp : turn.textVi}
                        </p>
                        {turn.feedbackTip && (
                          <div className="mt-2 pt-2 border-t border-stone-200/80 dark:border-stone-800 text-xs space-y-1">
                            <p className="font-medium text-[#1E4068] dark:text-[#86B3E6] flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Góp ý: {turn.feedbackTip}</span>
                            </p>
                            {turn.naturalSuggestion && (
                              <p className="font-jp text-stone-800 dark:text-stone-200">
                                Gợi ý tự nhiên hơn:{' '}
                                <span className="font-semibold">{turn.naturalSuggestion}</span>
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="font-jp text-sm leading-relaxed">{turn.textJp}</p>
                    )}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="inline-flex items-center gap-2 text-xs text-stone-500 px-3 py-2 rounded-lg bg-[#FAF9F6] border border-stone-200/80 dark:bg-[#141413] dark:border-stone-800 dark:text-stone-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C83E2B]" aria-hidden="true" />
                  <span>Đối tác đang trả lời và nhận xét...</span>
                </div>
              )}

              {roleplayError && (
                <div
                  role="alert"
                  className="text-xs text-[#A93120] bg-[#C83E2B]/[0.07] border border-[#C83E2B]/30 rounded-lg px-3 py-2 dark:text-[#F4897B] dark:bg-[#E05A47]/15 dark:border-[#E05A47]/35"
                >
                  {roleplayError}
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Suggested quick replies */}
            <div className="px-4 sm:px-5 py-2.5 border-t border-stone-100 bg-[#FAF9F6]/70 flex flex-wrap gap-1.5 dark:border-stone-800 dark:bg-[#141413]/70">
              {activeScenario.suggestedReplies.map((sug) => (
                <button
                  key={sug.text}
                  type="button"
                  disabled={sending}
                  onClick={() => void handleSendReply(sug.text)}
                  className="text-left px-2.5 py-1 rounded-md border border-stone-200 bg-white hover:border-[#C83E2B]/50 text-xs text-stone-800 transition-colors cursor-pointer disabled:opacity-50 dark:border-stone-700 dark:bg-[#1A1918] dark:text-stone-200 dark:hover:border-[#E05A47]/50"
                  title={sug.hint}
                >
                  <span className="font-jp">{sug.text}</span>
                </button>
              ))}
            </div>

            {/* Reply input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendReply();
              }}
              className="p-3 sm:p-4 border-t border-stone-100 flex items-center gap-2 dark:border-stone-800"
            >
              <label htmlFor="roleplay-reply-input" className="sr-only">
                Nhập câu trả lời hội thoại
              </label>
              <input
                id="roleplay-reply-input"
                type="text"
                value={draftReply}
                onChange={(e) => setDraftReply(e.target.value)}
                placeholder={
                  activeScenario.direction === 'vn_practice'
                    ? 'ベトナム語で返事を入力… (例: Cho tôi một bát phở bò)'
                    : 'Nhập câu trả lời tiếng Nhật (hoặc chọn gợi ý bên trên)...'
                }
                disabled={sending}
                className="flex-1 bg-[#FAF9F6] border border-stone-200 rounded-lg px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-[#C83E2B] focus:bg-white dark:bg-[#141413] dark:border-stone-700 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-[#E05A47]"
              />
              <button
                type="submit"
                disabled={sending || !draftReply.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C83E2B] hover:bg-[#A93120] text-white text-xs sm:text-sm font-semibold disabled:opacity-45 transition-colors cursor-pointer shrink-0 dark:bg-[#E05A47] dark:hover:bg-[#CE4A38]"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Gửi</span>
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
