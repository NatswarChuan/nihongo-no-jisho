import {
  ApiError,
  GoogleGenAI,
  ThinkingLevel,
  createPartFromBase64,
  createPartFromText,
  createUserContent,
  type ContentListUnion,
  type GenerateContentConfig,
  type GenerateContentResponse,
} from '@google/genai';
import {
  DEFAULT_ANALYSIS_FILTERS,
  type AnalysisFilterKey,
  type AnalysisFilters,
  type DictionaryEntry,
  type KanjiDetail,
  type QaMessage,
} from '../types/dictionary';
import { extractJsonFromModelText, normalizeStudyEntry } from '../utils/japanese';
import {
  detectRepetitionLoop,
  extractPartsFromStreamChunk,
  type ThinkingPhase,
} from '../utils/thinkingStream';
import {
  AI_MODEL_OPTIONS,
  getStoredApiKey,
  getStoredModel,
} from './apiKeyStorage';
import {
  HANDWRITING_SCHEMA,
  OCR_SCHEMA,
  OPTIONAL_SECTION_SCHEMAS,
  buildCompactJsonTemplate,
  buildQaSystemInstruction,
  buildSingleSectionPrompt,
  buildSingleSectionSchema,
  buildStudyEntrySchema,
  buildStudySystemInstruction,
  buildThinkingConfigForModel,
  getEnabledFilterKeys,
  parseDataUrl,
  selectGemmaMaxOutputTokens,
} from './genaiSchemas';
import { getCachedSvgFromDb, setCachedSvgInDb } from './indexedDb';

export interface AnalysisStreamUpdate {
  phase: ThinkingPhase;
  thoughtText: string;
  answerBuffer: string;
  retryingNote?: string;
}

export interface AnalyzeJapaneseOptions {
  filters?: AnalysisFilters;
  deepThinking?: boolean;
  onUpdate?: (update: AnalysisStreamUpdate) => void;
  signal?: AbortSignal;
}

export class MissingApiKeyError extends Error {
  constructor() {
    super('Bạn chưa nhập API key. Vui lòng thêm Google AI API key cá nhân trong mục API Key.');
    this.name = 'MissingApiKeyError';
  }
}

class RepetitionLoopError extends Error {
  readonly pattern?: string;

  constructor(pattern?: string) {
    super(
      pattern
        ? `Mô hình gặp lỗi lặp chuỗi bất thường ("${pattern.slice(0, 20)}").`
        : 'Mô hình gặp lỗi lặp chuỗi bất thường.'
    );
    this.name = 'RepetitionLoopError';
    this.pattern = pattern;
  }
}

interface ModelCapabilityState {
  avoidStrictSchema?: boolean;
  avoidIncludeThoughts?: boolean;
  avoidThinkingConfig?: boolean;
}

const MODEL_FAILOVER_POOL = AI_MODEL_OPTIONS.map((m) => m.id);
const MAX_STREAM_ANSWER_CHARS = 24_000;
const MAX_STREAM_THOUGHT_CHARS = 16_000;
const STREAM_CHUNK_TIMEOUT_MS = 25_000;

let cachedClient: { apiKey: string; ai: GoogleGenAI } | null = null;
const modelCapabilities = new Map<string, ModelCapabilityState>();

function getModelCapability(modelName: string): ModelCapabilityState {
  let state = modelCapabilities.get(modelName);
  if (!state) {
    // Proactively avoid strict responseSchema grammar-lock on Gemma 4 MoE to prevent slow TTFT & repetition collapse
    state = modelName.toLowerCase().startsWith('gemma-4')
      ? { avoidStrictSchema: true }
      : {};
    modelCapabilities.set(modelName, state);
  }
  return state;
}

async function getAiClient(): Promise<{ ai: GoogleGenAI; model: string }> {
  const [apiKey, model] = await Promise.all([getStoredApiKey(), getStoredModel()]);
  if (!apiKey) {
    throw new MissingApiKeyError();
  }

  if (!cachedClient || cachedClient.apiKey !== apiKey) {
    cachedClient = {
      apiKey,
      ai: new GoogleGenAI({ apiKey }),
    };
  }

  return { ai: cachedClient.ai, model };
}

function getErrorStatus(error: unknown): number | undefined {
  if (error instanceof ApiError) {
    return error.status;
  }
  return undefined;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function isNotFoundError(error: unknown): boolean {
  const status = getErrorStatus(error);
  if (status === 404) return true;
  const msg = getErrorMessage(error);
  return msg.includes('NOT_FOUND') || msg.includes('is not found');
}

function isUnsupportedConfigError(error: unknown): boolean {
  const status = getErrorStatus(error);
  const msg = getErrorMessage(error).toLowerCase();
  return (
    (status === 400 || msg.includes('invalid_argument')) &&
    (msg.includes('json mode') ||
      msg.includes('response_mime_type') ||
      msg.includes('response_schema') ||
      msg.includes('developer instruction') ||
      msg.includes('system instruction') ||
      msg.includes('thinking') ||
      msg.includes('include_thoughts') ||
      msg.includes('budget'))
  );
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function isNonRetryableError(error: unknown): boolean {
  if (error instanceof MissingApiKeyError) return true;
  const status = getErrorStatus(error);
  if (status === 401 || status === 402 || status === 403) return true;
  const msg = getErrorMessage(error);
  return (
    msg.includes('PROXY_GENERATION_DISABLED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('API key not valid') ||
    msg.includes('PERMISSION_DENIED')
  );
}

function isFailoverEligibleError(error: unknown): boolean {
  const status = getErrorStatus(error);
  if (status === 429 || status === 500 || status === 503) return true;
  const lower = getErrorMessage(error).toLowerCase();
  return (
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('resource_exhausted')
  );
}

function formatAiError(error: unknown): Error {
  if (error instanceof MissingApiKeyError) return error;
  const status = getErrorStatus(error);
  const raw = getErrorMessage(error);
  const lower = raw.toLowerCase();

  if (raw.includes('PROXY_GENERATION_DISABLED')) {
    return new Error(
      'Môi trường AI Studio Preview chặn gọi trực tiếp từ trình duyệt (PROXY_GENERATION_DISABLED). Khi chạy độc lập hoặc trên GitHub Pages, ứng dụng sẽ gọi trực tiếp bằng API key của bạn.'
    );
  }
  if (status === 401 || raw.includes('API_KEY_INVALID') || lower.includes('api key not valid')) {
    return new Error('API key không hợp lệ. Vui lòng kiểm tra lại trong mục API Key.');
  }
  if (status === 402 || raw.includes('402') || lower.includes('payment required')) {
    return new Error(
      'API key trả về lỗi 402 (Payment Required). Hãy dùng API key thuộc project Free Tier trong Google AI Studio.'
    );
  }
  if (status === 403 || raw.includes('PERMISSION_DENIED')) {
    return new Error('API key không có quyền truy cập mô hình này. Hãy kiểm tra lại hoặc đổi mô hình trong mục API Key.');
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return new Error('API key đã chạm giới hạn lượt gọi. Bạn có thể đợi vài giây hoặc đổi sang mô hình Gemma 4 trong mục API Key.');
  }
  if (status === 503 || raw.includes('UNAVAILABLE') || lower.includes('high demand')) {
    return new Error(
      'Máy chủ Google AI đang quá tải tạm thời (503). Vui lòng bấm Thử lại hoặc chuyển sang Gemini 2.5 Flash trong mục API Key.'
    );
  }
  return new Error(raw || 'Đã xảy ra lỗi khi gọi Google AI.');
}

function createAbortError(): Error {
  const err = new Error('Đã hủy yêu cầu phân tích.');
  err.name = 'AbortError';
  return err;
}

async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return;
  if (signal?.aborted) throw createAbortError();
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(createAbortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

interface ModelCallOptions {
  contents: ContentListUnion;
  jsonModeFallbackContents?: ContentListUnion;
  plainFallbackContents?: ContentListUnion;
  config?: GenerateContentConfig;
  deepThinking?: boolean;
  onUpdate?: (update: AnalysisStreamUpdate) => void;
  signal?: AbortSignal;
}

function buildEffectivePayload(
  targetModel: string,
  options: ModelCallOptions,
  forceUnconstrainedJson = false
): { contents: ContentListUnion; config: GenerateContentConfig | undefined } {
  const cap = getModelCapability(targetModel);
  const baseConfig = options.config ? { ...options.config } : undefined;

  if (!baseConfig) {
    return { contents: options.contents, config: undefined };
  }

  // Always construct model-appropriate thinkingConfig (Gemini 2.5 budget vs Gemma 4 MINIMAL/HIGH)
  if (cap.avoidThinkingConfig) {
    delete baseConfig.thinkingConfig;
  } else {
    const modelThinking = buildThinkingConfigForModel(
      targetModel,
      Boolean(options.deepThinking)
    );
    if (cap.avoidIncludeThoughts && 'includeThoughts' in modelThinking) {
      const { includeThoughts: _dropped, ...rest } = modelThinking;
      baseConfig.thinkingConfig = rest;
    } else {
      baseConfig.thinkingConfig = modelThinking;
    }
  }

  if (forceUnconstrainedJson || cap.avoidStrictSchema) {
    delete baseConfig.responseSchema;
    return {
      contents: options.jsonModeFallbackContents ?? options.contents,
      config: baseConfig,
    };
  }

  return { contents: options.contents, config: baseConfig };
}

async function generateWithFailover(
  ai: GoogleGenAI,
  initialModel: string,
  options: ModelCallOptions
): Promise<GenerateContentResponse> {
  const modelQueue: string[] = [
    initialModel,
    ...MODEL_FAILOVER_POOL.filter((m) => m !== initialModel),
  ];

  let lastError: unknown;

  for (let i = 0; i < modelQueue.length; i += 1) {
    const targetModel = modelQueue[i];
    const cap = getModelCapability(targetModel);

    try {
      const effective = buildEffectivePayload(targetModel, options, false);
      return await ai.models.generateContent({
        model: targetModel,
        contents: effective.contents,
        config: effective.config,
      });
    } catch (error) {
      lastError = error;

      if (isUnsupportedConfigError(error)) {
        const msgLower = getErrorMessage(error).toLowerCase();
        if (msgLower.includes('thinking') || msgLower.includes('budget')) {
          cap.avoidThinkingConfig = true;
        } else if (msgLower.includes('response_schema') || msgLower.includes('json mode')) {
          cap.avoidStrictSchema = true;
        }

        try {
          const fallbackContents = options.plainFallbackContents ?? options.contents;
          return await ai.models.generateContent({
            model: targetModel,
            contents: fallbackContents,
            config: options.config?.maxOutputTokens
              ? { maxOutputTokens: options.config.maxOutputTokens }
              : undefined,
          });
        } catch (fallbackErr) {
          lastError = fallbackErr;
          if (isNonRetryableError(fallbackErr)) throw formatAiError(fallbackErr);
          if (isFailoverEligibleError(fallbackErr) || isNotFoundError(fallbackErr)) {
            continue;
          }
          break;
        }
      }

      if (isNonRetryableError(error)) {
        throw formatAiError(error);
      }

      if (isFailoverEligibleError(error) || isNotFoundError(error)) {
        continue;
      }

      break;
    }
  }

  throw formatAiError(lastError);
}

async function consumeStreamResponse(
  ai: GoogleGenAI,
  targetModel: string,
  contents: ContentListUnion,
  config: GenerateContentConfig | undefined,
  onUpdate?: (update: AnalysisStreamUpdate) => void,
  signal?: AbortSignal
): Promise<{ thoughtText: string; answerBuffer: string }> {
  if (signal?.aborted) throw createAbortError();

  const attemptController = new AbortController();
  let abortedByLoop: RepetitionLoopError | null = null;
  let abortedByStall = false;

  const onParentAbort = () => {
    attemptController.abort();
  };
  signal?.addEventListener('abort', onParentAbort, { once: true });

  let stallTimer: number | null = null;
  const resetStallTimer = () => {
    if (stallTimer !== null) {
      window.clearTimeout(stallTimer);
    }
    stallTimer = window.setTimeout(() => {
      abortedByStall = true;
      attemptController.abort();
    }, STREAM_CHUNK_TIMEOUT_MS);
  };

  try {
    const mergedConfig: GenerateContentConfig = {
      ...(config ?? {}),
      abortSignal: attemptController.signal,
    };

    resetStallTimer();
    const stream = await ai.models.generateContentStream({
      model: targetModel,
      contents,
      config: mergedConfig,
    });

    let thoughtText = '';
    let answerBuffer = '';

    for await (const chunk of stream) {
      resetStallTimer();
      if (signal?.aborted) {
        throw createAbortError();
      }

      const { thoughtDelta, answerDelta } = extractPartsFromStreamChunk(chunk);
      if (thoughtDelta) {
        thoughtText += thoughtDelta;
        if (thoughtText.length > MAX_STREAM_THOUGHT_CHARS) {
          abortedByLoop = new RepetitionLoopError('<thought-overflow>');
          attemptController.abort();
          throw abortedByLoop;
        }
        const thoughtLoop = detectRepetitionLoop(thoughtText);
        if (thoughtLoop.detected) {
          abortedByLoop = new RepetitionLoopError(thoughtLoop.pattern);
          attemptController.abort();
          throw abortedByLoop;
        }
      }

      if (answerDelta) {
        answerBuffer += answerDelta;
        if (answerBuffer.length > MAX_STREAM_ANSWER_CHARS) {
          abortedByLoop = new RepetitionLoopError('<answer-overflow>');
          attemptController.abort();
          throw abortedByLoop;
        }
        const answerLoop = detectRepetitionLoop(answerBuffer);
        if (answerLoop.detected) {
          abortedByLoop = new RepetitionLoopError(answerLoop.pattern);
          attemptController.abort();
          throw abortedByLoop;
        }
      }

      const phase: ThinkingPhase =
        answerBuffer.trim().length > 0
          ? 'structuring'
          : thoughtText.trim().length > 0
            ? 'thinking'
            : 'connecting';

      onUpdate?.({
        phase,
        thoughtText,
        answerBuffer,
      });
    }

    return { thoughtText, answerBuffer };
  } catch (error) {
    if (abortedByLoop) {
      throw abortedByLoop;
    }
    if (abortedByStall) {
      throw new RepetitionLoopError('<stream-timeout>');
    }
    if (signal?.aborted || isAbortError(error)) {
      throw createAbortError();
    }
    throw error;
  } finally {
    if (stallTimer !== null) {
      window.clearTimeout(stallTimer);
    }
    signal?.removeEventListener('abort', onParentAbort);
  }
}

async function generateStreamWithFailover(
  ai: GoogleGenAI,
  initialModel: string,
  options: ModelCallOptions
): Promise<{ thoughtText: string; answerBuffer: string; usedModel: string }> {
  const modelQueue: string[] = [
    initialModel,
    ...MODEL_FAILOVER_POOL.filter((m) => m !== initialModel),
  ];

  let lastError: unknown;
  const retryDelaysMs = [0, 900];

  for (let round = 0; round < retryDelaysMs.length; round += 1) {
    if (retryDelaysMs[round] > 0) {
      options.onUpdate?.({
        phase: 'connecting',
        thoughtText: '',
        answerBuffer: '',
        retryingNote: 'Máy chủ đang bận, tự động thử kết nối lại...',
      });
      await sleepWithAbort(retryDelaysMs[round], options.signal);
    }

    let encounteredTransient = false;

    for (let i = 0; i < modelQueue.length; i += 1) {
      if (options.signal?.aborted) throw createAbortError();
      const targetModel = modelQueue[i];
      const cap = getModelCapability(targetModel);

      try {
        const effective = buildEffectivePayload(targetModel, options, false);
        const result = await consumeStreamResponse(
          ai,
          targetModel,
          effective.contents,
          effective.config,
          options.onUpdate,
          options.signal
        );
        return { ...result, usedModel: targetModel };
      } catch (error) {
        if (isAbortError(error) || options.signal?.aborted) {
          throw createAbortError();
        }
        lastError = error;

        if (error instanceof RepetitionLoopError) {
          cap.avoidStrictSchema = true;
          const recoveryModel =
            modelQueue.find((m) => m !== targetModel) ?? targetModel;

          options.onUpdate?.({
            phase: 'connecting',
            thoughtText: '',
            answerBuffer: '',
            retryingNote: 'Phát hiện lỗi lặp chuỗi, đang tự động chuyển mô hình ổn định...',
          });

          try {
            const recoveryPayload = buildEffectivePayload(recoveryModel, options, true);
            const recovered = await consumeStreamResponse(
              ai,
              recoveryModel,
              recoveryPayload.contents,
              recoveryPayload.config,
              options.onUpdate,
              options.signal
            );
            return { ...recovered, usedModel: recoveryModel };
          } catch (recoveryErr) {
            if (isAbortError(recoveryErr) || options.signal?.aborted) {
              throw createAbortError();
            }
            lastError = recoveryErr;
            if (isNonRetryableError(recoveryErr)) throw formatAiError(recoveryErr);
            if (isFailoverEligibleError(recoveryErr)) encounteredTransient = true;
            continue;
          }
        }

        if (isUnsupportedConfigError(error)) {
          const msgLower = getErrorMessage(error).toLowerCase();
          if (msgLower.includes('include_thoughts') || msgLower.includes('include thoughts')) {
            cap.avoidIncludeThoughts = true;
          } else if (msgLower.includes('thinking') || msgLower.includes('budget')) {
            cap.avoidThinkingConfig = true;
          } else if (msgLower.includes('response_schema') || msgLower.includes('json mode')) {
            cap.avoidStrictSchema = true;
          }

          try {
            const adapted = buildEffectivePayload(targetModel, options, false);
            const result = await consumeStreamResponse(
              ai,
              targetModel,
              adapted.contents,
              adapted.config,
              options.onUpdate,
              options.signal
            );
            return { ...result, usedModel: targetModel };
          } catch (adaptedErr) {
            if (isAbortError(adaptedErr) || options.signal?.aborted) {
              throw createAbortError();
            }
            lastError = adaptedErr;
            if (isUnsupportedConfigError(adaptedErr) && options.plainFallbackContents) {
              try {
                const plainResult = await consumeStreamResponse(
                  ai,
                  targetModel,
                  options.plainFallbackContents,
                  options.config?.maxOutputTokens
                    ? { maxOutputTokens: options.config.maxOutputTokens }
                    : undefined,
                  options.onUpdate,
                  options.signal
                );
                return { ...plainResult, usedModel: targetModel };
              } catch (plainErr) {
                if (isAbortError(plainErr) || options.signal?.aborted) {
                  throw createAbortError();
                }
                lastError = plainErr;
                if (isNonRetryableError(plainErr)) throw formatAiError(plainErr);
                if (isFailoverEligibleError(plainErr)) {
                  encounteredTransient = true;
                  continue;
                }
                if (isNotFoundError(plainErr)) continue;
                break;
              }
            }
            if (isNonRetryableError(adaptedErr)) throw formatAiError(adaptedErr);
            if (isFailoverEligibleError(adaptedErr)) {
              encounteredTransient = true;
              continue;
            }
            if (isNotFoundError(adaptedErr)) continue;
            break;
          }
        }

        if (isNonRetryableError(error)) {
          throw formatAiError(error);
        }

        if (isNotFoundError(error)) {
          continue;
        }

        if (isFailoverEligibleError(error)) {
          encounteredTransient = true;
          options.onUpdate?.({
            phase: 'connecting',
            thoughtText: '',
            answerBuffer: '',
            retryingNote: 'Mô hình chính đang bận, tự động chuyển sang mô hình dự phòng...',
          });
          continue;
        }

        break;
      }
    }

    if (!encounteredTransient) {
      break;
    }
  }

  throw formatAiError(lastError);
}

/**
 * Fast, streaming Japanese-Vietnamese lookup using official @google/genai.
 * Uses user's selected model (Gemini 2.5 Flash default, or Gemma 4 26B/31B)
 * with ultra-compact prompt & model-aware ThinkingConfig.
 */
export async function analyzeJapaneseQuery(
  query: string,
  options?: AnalyzeJapaneseOptions
): Promise<DictionaryEntry> {
  const { ai, model } = await getAiClient();
  const startedAt = Date.now();
  const activeFilters = options?.filters ?? DEFAULT_ANALYSIS_FILTERS;
  const enabledKeys = getEnabledFilterKeys(activeFilters);
  const deepThinking = Boolean(options?.deepThinking);

  options?.onUpdate?.({
    phase: 'connecting',
    thoughtText: '',
    answerBuffer: '',
  });

  const systemInstruction = buildStudySystemInstruction(query, activeFilters);
  const dynamicSchema = buildStudyEntrySchema(activeFilters);
  const compactJsonTemplate = buildCompactJsonTemplate(activeFilters);

  const maxOutputTokens = selectGemmaMaxOutputTokens(
    enabledKeys.length,
    deepThinking ? ThinkingLevel.HIGH : ThinkingLevel.MINIMAL
  );

  const userContent = createUserContent([
    createPartFromText(`Tra cứu: "${query}"`),
  ]);

  const jsonModeFallbackContents = createUserContent([
    createPartFromText(
      `Tra cứu: "${query}"\nTrả duy nhất 1 JSON hợp lệ khớp khóa sau (không markdown):\n${compactJsonTemplate}`
    ),
  ]);

  const plainFallbackContents = createUserContent([
    createPartFromText(
      `${systemInstruction}\n\nTra cứu: "${query}"\nCHỈ trả về 1 JSON hợp lệ:\n${compactJsonTemplate}`
    ),
  ]);

  const primaryConfig: GenerateContentConfig = {
    systemInstruction,
    responseMimeType: 'application/json',
    responseSchema: dynamicSchema,
    maxOutputTokens,
  };

  let { thoughtText, answerBuffer, usedModel } = await generateStreamWithFailover(ai, model, {
    contents: userContent,
    config: primaryConfig,
    deepThinking,
    jsonModeFallbackContents,
    plainFallbackContents,
    onUpdate: options?.onUpdate,
    signal: options?.signal,
  });

  options?.onUpdate?.({
    phase: 'finalizing',
    thoughtText,
    answerBuffer,
  });

  let parsed: Partial<DictionaryEntry>;
  try {
    const rawText = answerBuffer.trim();
    if (!rawText) {
      throw new Error('Không nhận được dữ liệu phản hồi từ AI.');
    }
    parsed = extractJsonFromModelText<Partial<DictionaryEntry>>(rawText);
  } catch {
    const fallbackModel =
      MODEL_FAILOVER_POOL.find((m) => m !== usedModel) ?? usedModel;
    options?.onUpdate?.({
      phase: 'connecting',
      thoughtText: '',
      answerBuffer: '',
      retryingNote: 'JSON chưa hoàn chỉnh, đang tự động yêu cầu lại ở chế độ ổn định...',
    });

    const recovered = await consumeStreamResponse(
      ai,
      fallbackModel,
      jsonModeFallbackContents,
      {
        systemInstruction,
        responseMimeType: 'application/json',
        maxOutputTokens: Math.min(4096, maxOutputTokens + 1024),
        thinkingConfig: buildThinkingConfigForModel(fallbackModel, false),
      },
      options?.onUpdate,
      options?.signal
    );
    thoughtText = recovered.thoughtText || thoughtText;
    answerBuffer = recovered.answerBuffer;

    const recoveredText = answerBuffer.trim();
    if (!recoveredText) {
      throw new Error('Không nhận được dữ liệu phản hồi hợp lệ từ AI.');
    }
    parsed = extractJsonFromModelText<Partial<DictionaryEntry>>(recoveredText);
  }

  const entry = normalizeStudyEntry(parsed, query);
  const trimmedThought = thoughtText.trim();
  const elapsedMs = Date.now() - startedAt;

  return {
    ...entry,
    chia_the: activeFilters.chia_the ? entry.chia_the : undefined,
    tach_tu_vung: activeFilters.tach_tu_vung ? entry.tach_tu_vung : undefined,
    ngu_phap: activeFilters.ngu_phap ? entry.ngu_phap : undefined,
    giai_thich: activeFilters.giai_thich_n5 ? entry.giai_thich : [],
    vi_du: activeFilters.vi_du ? entry.vi_du : [],
    cum_tu_luyen_viet: activeFilters.luyen_viet ? entry.cum_tu_luyen_viet : undefined,
    muc_do_lich_su: activeFilters.muc_do_lich_su ? entry.muc_do_lich_su : undefined,
    sac_thai: activeFilters.sac_thai ? entry.sac_thai : undefined,
    bo_loc_ap_dung: enabledKeys,
    ...(trimmedThought ? { qua_trinh_suy_luan: trimmedThought } : {}),
    thoi_gian_suy_luan_ms: elapsedMs,
  };
}

/**
 * On-demand single-section fetcher: loads ONLY one missing section (e.g. `vi_du` or `chia_the`)
 * in ~1 second and returns the merged DictionaryEntry without re-running the entire lookup.
 */
export async function fetchAdditionalSection(
  entry: DictionaryEntry,
  sectionKey: AnalysisFilterKey
): Promise<DictionaryEntry> {
  const { ai, model } = await getAiClient();
  const sectionSchema = buildSingleSectionSchema(sectionKey);
  const promptText = buildSingleSectionPrompt(entry, sectionKey);
  const propertyName = OPTIONAL_SECTION_SCHEMAS[sectionKey].propertyName;

  const userContent = createUserContent([createPartFromText(promptText)]);

  const response = await generateWithFailover(ai, model, {
    contents: userContent,
    jsonModeFallbackContents: userContent,
    plainFallbackContents: userContent,
    deepThinking: false,
    config: {
      responseMimeType: 'application/json',
      responseSchema: sectionSchema,
      maxOutputTokens: 1536,
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Không nhận được dữ liệu bổ sung từ AI.');
  }

  const parsedSection = extractJsonFromModelText<Record<string, unknown>>(rawText);
  const mergedRaw: Partial<DictionaryEntry> = {
    ...entry,
    [propertyName]: parsedSection[propertyName],
  };

  const normalized = normalizeStudyEntry(mergedRaw, entry.tu_tieng_nhat);
  const existingFilters = new Set<AnalysisFilterKey>(entry.bo_loc_ap_dung ?? []);
  existingFilters.add(sectionKey);

  return {
    ...entry,
    chia_the: sectionKey === 'chia_the' ? (normalized.chia_the ?? []) : entry.chia_the,
    tach_tu_vung:
      sectionKey === 'tach_tu_vung' ? (normalized.tach_tu_vung ?? []) : entry.tach_tu_vung,
    ngu_phap: sectionKey === 'ngu_phap' ? (normalized.ngu_phap ?? []) : entry.ngu_phap,
    giai_thich:
      sectionKey === 'giai_thich_n5' ? (normalized.giai_thich ?? []) : entry.giai_thich,
    vi_du: sectionKey === 'vi_du' ? (normalized.vi_du ?? []) : entry.vi_du,
    cum_tu_luyen_viet:
      sectionKey === 'luyen_viet'
        ? (normalized.cum_tu_luyen_viet ?? [])
        : entry.cum_tu_luyen_viet,
    muc_do_lich_su:
      sectionKey === 'muc_do_lich_su'
        ? (normalized.muc_do_lich_su ?? [])
        : entry.muc_do_lich_su,
    sac_thai: sectionKey === 'sac_thai' ? normalized.sac_thai : entry.sac_thai,
    bo_loc_ap_dung: Array.from(existingFilters),
  };
}

export interface AskTutorOptions {
  contextEntry?: Pick<DictionaryEntry, 'tu_tieng_nhat' | 'cach_doc' | 'nghia_tieng_viet'> | null;
  deepThinking?: boolean;
  onUpdate?: (update: AnalysisStreamUpdate) => void;
  signal?: AbortSignal;
}

export interface AskTutorResult {
  answer: string;
  thoughtText?: string;
  durationMs: number;
}

/**
 * Streaming multi-turn Japanese ↔ Vietnamese AI Q&A tutor with automatic
 * query-context adaptation, optional live thinking trace, and model failover.
 */
export async function askJapaneseTutorStream(
  historyMessages: QaMessage[],
  question: string,
  options?: AskTutorOptions
): Promise<AskTutorResult> {
  const { ai, model } = await getAiClient();
  const startedAt = Date.now();
  const cleanedQuestion = question.trim();
  const deepThinking = Boolean(options?.deepThinking);

  options?.onUpdate?.({
    phase: 'connecting',
    thoughtText: '',
    answerBuffer: '',
  });

  const systemInstruction = buildQaSystemInstruction(cleanedQuestion, options?.contextEntry);

  // Build structured multi-turn contents (last 8 messages + current question)
  const recentHistory = historyMessages.slice(-8);
  const contents: ContentListUnion = [
    ...recentHistory.map((msg) => ({
      role: msg.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [createPartFromText(msg.content)],
    })),
    {
      role: 'user' as const,
      parts: [createPartFromText(cleanedQuestion)],
    },
  ];

  const plainTranscript = recentHistory
    .map((m) => `${m.role === 'assistant' ? 'Gia sư' : 'Người học'}: ${m.content}`)
    .join('\n');
  const plainFallbackContents = createUserContent([
    createPartFromText(
      `${systemInstruction}${plainTranscript ? `\n\nHội thoại trước đó:\n${plainTranscript}` : ''}\n\nCâu hỏi mới: ${cleanedQuestion}`
    ),
  ]);

  const { thoughtText, answerBuffer } = await generateStreamWithFailover(ai, model, {
    contents,
    jsonModeFallbackContents: contents,
    plainFallbackContents,
    deepThinking,
    config: {
      systemInstruction,
      maxOutputTokens: deepThinking ? 3072 : 2048,
    },
    onUpdate: options?.onUpdate,
    signal: options?.signal,
  });

  const answer = answerBuffer.trim();
  if (!answer) {
    throw new Error('Không nhận được câu trả lời từ AI.');
  }

  const trimmedThought = thoughtText.trim();
  return {
    answer,
    ...(trimmedThought ? { thoughtText: trimmedThought } : {}),
    durationMs: Date.now() - startedAt,
  };
}

/**
 * Quick 1-click connection & latency verifier for ApiKeyModal.
 */
export async function testApiConnection(
  apiKey: string,
  modelId: string
): Promise<{ latencyMs: number; model: string }> {
  const cleanedKey = apiKey.trim();
  if (!cleanedKey) {
    throw new MissingApiKeyError();
  }

  const testAi = new GoogleGenAI({ apiKey: cleanedKey });
  const startedAt = Date.now();

  try {
    await testAi.models.generateContent({
      model: modelId,
      contents: 'Reply with OK',
      config: {
        maxOutputTokens: 16,
        thinkingConfig: buildThinkingConfigForModel(modelId, false),
      },
    });
    return {
      latencyMs: Date.now() - startedAt,
      model: modelId,
    };
  } catch (error) {
    throw formatAiError(error);
  }
}

/**
 * Recognize hand-drawn Kanji/Kana using official createUserContent,
 * createPartFromBase64, createPartFromText, and responseSchema.
 */
export async function recognizeDrawnKanji(imageDataUrl: string): Promise<string[]> {
  const { ai, model } = await getAiClient();
  const { mimeType, data } = parseDataUrl(imageDataUrl);

  const instructionText =
    'Nhận dạng chữ tiếng Nhật (Kanji, Hiragana hoặc Katakana) được viết tay trong hình. Trả về tối đa 8 ký tự ứng viên khả dĩ nhất theo thứ tự chính xác giảm dần. Mỗi phần tử đúng 1 ký tự.';

  const userContent = createUserContent([
    createPartFromBase64(data, mimeType),
    createPartFromText(instructionText),
  ]);

  const plainFallbackContents = createUserContent([
    createPartFromBase64(data, mimeType),
    createPartFromText(`${instructionText}\nCHỈ trả về JSON: {"candidates": ["字", "学"]}`),
  ]);

  const response = await generateWithFailover(ai, model, {
    contents: userContent,
    jsonModeFallbackContents: plainFallbackContents,
    plainFallbackContents,
    deepThinking: false,
    config: {
      responseMimeType: 'application/json',
      responseSchema: HANDWRITING_SCHEMA,
      maxOutputTokens: 512,
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) return [];
  const parsed = extractJsonFromModelText<{ candidates?: string[] }>(rawText);
  return (parsed.candidates ?? [])
    .map((c) => c.trim())
    .filter((c) => c.length > 0)
    .slice(0, 8);
}

/**
 * Extract Japanese text from an image using official createUserContent,
 * createPartFromBase64, createPartFromText, and responseSchema.
 */
export async function recognizeImageText(
  imageDataUrl: string
): Promise<{ text: string; lines: string[] }> {
  const { ai, model } = await getAiClient();
  const { mimeType, data } = parseDataUrl(imageDataUrl);

  const instructionText =
    'Trích xuất chính xác toàn bộ văn bản tiếng Nhật (Kanji, Hiragana, Katakana) có trong hình ảnh này. Bỏ qua furigana nhỏ nếu gây lặp chữ.';

  const userContent = createUserContent([
    createPartFromBase64(data, mimeType),
    createPartFromText(instructionText),
  ]);

  const plainFallbackContents = createUserContent([
    createPartFromBase64(data, mimeType),
    createPartFromText(
      `${instructionText}\nCHỈ trả về JSON: {"text": "Văn bản gộp", "lines": ["Dòng 1"]}`
    ),
  ]);

  const response = await generateWithFailover(ai, model, {
    contents: userContent,
    jsonModeFallbackContents: plainFallbackContents,
    plainFallbackContents,
    deepThinking: false,
    config: {
      responseMimeType: 'application/json',
      responseSchema: OCR_SCHEMA,
      maxOutputTokens: 1024,
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) return { text: '', lines: [] };
  const parsed = extractJsonFromModelText<{ text?: string; lines?: string[] }>(rawText);
  return {
    text: (parsed.text ?? '').replace(/\s+/g, '').trim(),
    lines: Array.isArray(parsed.lines) ? parsed.lines : [],
  };
}

// Client-side lazy-loaded local Kanji Hán-Việt database (public/data/kanjiData.json)
let kanjiMapPromise: Promise<Map<string, KanjiDetail>> | null = null;
let kanjiListPromise: Promise<KanjiDetail[]> | null = null;

function loadKanjiList(): Promise<KanjiDetail[]> {
  if (!kanjiListPromise) {
    kanjiListPromise = fetch(`${import.meta.env.BASE_URL}data/kanjiData.json`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Không thể tải dữ liệu Kanji cục bộ.');
        const list = (await res.json()) as KanjiDetail[];
        return Array.isArray(list) ? list.filter((i) => i && typeof i.kanji === 'string') : [];
      })
      .catch(() => []);
  }
  return kanjiListPromise;
}

function loadKanjiMap(): Promise<Map<string, KanjiDetail>> {
  if (!kanjiMapPromise) {
    kanjiMapPromise = loadKanjiList().then((list) => {
      const map = new Map<string, KanjiDetail>();
      for (const item of list) {
        map.set(item.kanji, item);
      }
      return map;
    });
  }
  return kanjiMapPromise;
}

export async function fetchKanjiInfo(chars: string[]): Promise<KanjiDetail[]> {
  if (chars.length === 0) return [];
  const map = await loadKanjiMap();
  const results: KanjiDetail[] = [];
  for (const ch of chars) {
    const found = map.get(ch);
    if (found) results.push(found);
  }
  return results;
}

/**
 * 0ms local search across 2,100+ Kanji (matching character, Hán-Việt, or On/Kun reading)
 * for instant autocomplete suggestions while typing.
 */
export async function searchLocalKanji(query: string, limit = 5): Promise<KanjiDetail[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const list = await loadKanjiList();
  const results: KanjiDetail[] = [];

  for (const item of list) {
    if (results.length >= limit) break;
    const kanjiMatch = item.kanji === query.trim();
    const meanMatch = item.mean?.some((m) => m.toLowerCase().includes(q));
    const kunMatch = item.kun?.some((k) => k.toLowerCase().replace('.', '').includes(q));
    const onMatch = item.on?.some((o) => o.toLowerCase().includes(q));

    if (kanjiMatch || meanMatch || kunMatch || onMatch) {
      results.push(item);
    }
  }

  return results;
}

// Direct browser fetch for KanjiVG stroke SVGs using CORS-enabled CDNs
const VALID_HEX_CODE = /^[0-9a-f]{4,5}$/;
const rawSvgCache = new Map<string, string>();
const inFlightSvgRequests = new Map<string, Promise<string | null>>();

export async function fetchKanjiSvgText(code: string): Promise<string | null> {
  const normalized = code.toLowerCase().trim();
  if (!VALID_HEX_CODE.test(normalized)) return null;

  const padded = normalized.padStart(5, '0');
  const cached = rawSvgCache.get(padded);
  if (cached) {
    return cached;
  }

  const existingRequest = inFlightSvgRequests.get(padded);
  if (existingRequest) {
    return existingRequest;
  }

  const requestPromise = (async (): Promise<string | null> => {
    const persisted = await getCachedSvgFromDb(padded);
    if (persisted) {
      rawSvgCache.set(padded, persisted);
      return persisted;
    }

    const sources = [
      `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${padded}.svg`,
      `https://raw.githubusercontent.com/KanjiVG/kanjivg@master/kanji/${padded}.svg`,
    ];

    for (const url of sources) {
      try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 8000);
        const response = await fetch(url, { signal: controller.signal });
        window.clearTimeout(timeout);

        if (response.ok) {
          const text = await response.text();
          if (text.includes('<svg') && text.includes('<path')) {
            rawSvgCache.set(padded, text);
            void setCachedSvgInDb(padded, text);
            return text;
          }
        }
      } catch {
        // Try next CDN fallback
      }
    }

    return null;
  })().finally(() => {
    inFlightSvgRequests.delete(padded);
  });

  inFlightSvgRequests.set(padded, requestPromise);
  return requestPromise;
}
