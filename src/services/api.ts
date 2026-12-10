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
  type AnalysisFilters,
  type DictionaryDomain,
  type DictionaryEntry,
  type KanjiDetail,
} from '../types/dictionary';
import { extractJsonFromModelText, normalizeStudyEntry } from '../utils/japanese';
import {
  detectRepetitionLoop,
  extractPartsFromStreamChunk,
  type ThinkingPhase,
} from '../utils/thinkingStream';
import { FIXED_GEMMA_MODEL, getStoredApiKey } from './apiKeyStorage';
import {
  HANDWRITING_SCHEMA,
  OCR_SCHEMA,
  buildCompactJsonTemplate,
  buildStudyEntrySchema,
  buildStudySystemInstruction,
  getEnabledFilterKeys,
  parseDataUrl,
  selectGemmaMaxOutputTokens,
  selectGemmaThinkingLevel,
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
  onUpdate?: (update: AnalysisStreamUpdate) => void;
  signal?: AbortSignal;
}

export class MissingApiKeyError extends Error {
  constructor() {
    super('Bạn chưa nhập API key. Vui lòng thêm Google AI API key cá nhân để sử dụng mô hình Gemma.');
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

const GEMMA_FAILOVER_POOL = ['gemma-4-26b-a4b-it', 'gemma-4-31b-it'] as const;
const MAX_STREAM_ANSWER_CHARS = 24_000;
const MAX_STREAM_THOUGHT_CHARS = 16_000;
const STREAM_CHUNK_TIMEOUT_MS = 35_000;

let resolvedGemmaModel: string = FIXED_GEMMA_MODEL;
let cachedClient: { apiKey: string; ai: GoogleGenAI } | null = null;
const modelCapabilities = new Map<string, ModelCapabilityState>();

function getModelCapability(modelName: string): ModelCapabilityState {
  let state = modelCapabilities.get(modelName);
  if (!state) {
    state = {};
    modelCapabilities.set(modelName, state);
  }
  return state;
}

async function getAiClient(): Promise<{ ai: GoogleGenAI; model: string }> {
  const apiKey = await getStoredApiKey();
  if (!apiKey) {
    throw new MissingApiKeyError();
  }

  if (!cachedClient || cachedClient.apiKey !== apiKey) {
    cachedClient = {
      apiKey,
      ai: new GoogleGenAI({ apiKey }),
    };
  }

  return { ai: cachedClient.ai, model: resolvedGemmaModel };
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
      msg.includes('include_thoughts'))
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

function isOverloadError(error: unknown): boolean {
  const status = getErrorStatus(error);
  if (status === 500 || status === 503) return true;
  const lower = getErrorMessage(error).toLowerCase();
  return (
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  );
}

async function resolveAvailableGemmaModels(ai: GoogleGenAI): Promise<string[]> {
  try {
    const pager = await ai.models.list({ config: { pageSize: 100 } });
    const candidates: string[] = [];
    for await (const modelInfo of pager) {
      const name = (modelInfo.name ?? '').replace(/^models\//, '');
      const actions = modelInfo.supportedActions ?? [];
      const supportsGenerate =
        actions.length === 0 || actions.includes('generateContent');
      if (name.toLowerCase().includes('gemma') && supportsGenerate) {
        candidates.push(name);
      }
    }
    if (candidates.length === 0) return [];

    const preferredOrder = [
      'gemma-4-26b-a4b-it',
      'gemma-4-31b-it',
      'gemma-3-27b-it',
      'gemma-3-12b-it',
    ];
    const ordered: string[] = [];
    for (const preferred of preferredOrder) {
      if (candidates.includes(preferred)) ordered.push(preferred);
    }
    for (const candidate of candidates) {
      if (!ordered.includes(candidate)) ordered.push(candidate);
    }
    return ordered;
  } catch {
    return [];
  }
}

interface GemmaCallOptions {
  contents: ContentListUnion;
  config?: GenerateContentConfig;
  plainFallbackContents?: ContentListUnion;
}

async function generateWithGemma(
  ai: GoogleGenAI,
  initialModel: string,
  options: GemmaCallOptions
): Promise<GenerateContentResponse> {
  const modelQueue: string[] = [
    initialModel,
    ...GEMMA_FAILOVER_POOL.filter((m) => m !== initialModel),
  ];

  let discoveredExtra = false;
  let lastError: unknown;
  const retryDelaysMs = [0, 1200];

  for (let round = 0; round < retryDelaysMs.length; round += 1) {
    if (retryDelaysMs[round] > 0) {
      await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[round]));
    }

    let encounteredOverload = false;

    for (let i = 0; i < modelQueue.length; i += 1) {
      const targetModel = modelQueue[i];
      try {
        const response: GenerateContentResponse = await ai.models.generateContent({
          model: targetModel,
          contents: options.contents,
          config: options.config,
        });
        resolvedGemmaModel = targetModel;
        return response;
      } catch (error) {
        lastError = error;

        if (isUnsupportedConfigError(error) && options.plainFallbackContents) {
          try {
            const fallbackResponse: GenerateContentResponse =
              await ai.models.generateContent({
                model: targetModel,
                contents: options.plainFallbackContents,
                config: options.config?.maxOutputTokens
                  ? { maxOutputTokens: options.config.maxOutputTokens }
                  : undefined,
              });
            resolvedGemmaModel = targetModel;
            return fallbackResponse;
          } catch (fallbackError) {
            lastError = fallbackError;
            if (isNonRetryableError(fallbackError)) {
              throw formatAiError(fallbackError);
            }
            if (isOverloadError(fallbackError)) {
              encounteredOverload = true;
              continue;
            }
            if (isNotFoundError(fallbackError)) {
              continue;
            }
            break;
          }
        }

        if (isNonRetryableError(error)) {
          throw formatAiError(error);
        }

        if (isNotFoundError(error)) {
          if (!discoveredExtra) {
            discoveredExtra = true;
            const discovered = await resolveAvailableGemmaModels(ai);
            for (const d of discovered) {
              if (!modelQueue.includes(d)) {
                modelQueue.push(d);
              }
            }
          }
          continue;
        }

        if (isOverloadError(error)) {
          encounteredOverload = true;
          continue;
        }

        break;
      }
    }

    if (!encounteredOverload) {
      break;
    }
  }

  throw formatAiError(lastError);
}

function formatAiError(error: unknown): Error {
  if (error instanceof MissingApiKeyError) return error;
  const status = getErrorStatus(error);
  const raw = getErrorMessage(error);
  const lower = raw.toLowerCase();

  if (raw.includes('PROXY_GENERATION_DISABLED')) {
    return new Error(
      'Môi trường xem trước AI Studio Preview đang chặn gọi generateContent trực tiếp từ trình duyệt (PROXY_GENERATION_DISABLED). Khi build/deploy lên GitHub Pages hoặc chạy độc lập bên ngoài, trình duyệt sẽ gọi trực tiếp Google AI bằng API key cá nhân của bạn.'
    );
  }
  if (status === 401 || raw.includes('API_KEY_INVALID') || lower.includes('api key not valid')) {
    return new Error('API key không hợp lệ. Vui lòng kiểm tra lại API key trong mục Cài đặt API Key.');
  }
  if (status === 402 || raw.includes('402') || lower.includes('payment required')) {
    return new Error(
      'API key trả về lỗi 402 (Payment Required). Hãy dùng API key thuộc project Free Tier hoặc nạp thêm credit Prepay trong Google AI Studio.'
    );
  }
  if (status === 403 || raw.includes('PERMISSION_DENIED')) {
    return new Error('API key không có quyền truy cập mô hình Gemma này. Hãy kiểm tra lại trong Google AI Studio.');
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return new Error('API key đã chạm giới hạn lượt gọi. Vui lòng đợi vài giây rồi thử lại.');
  }
  if (status === 503 || raw.includes('UNAVAILABLE') || lower.includes('high demand')) {
    return new Error(
      'Máy chủ Gemma của Google đang quá tải tạm thời (503). Ứng dụng đã thử tự chuyển dự phòng nhưng vẫn quá tải — vui lòng bấm Thử lại sau vài giây.'
    );
  }
  return new Error(raw || 'Đã xảy ra lỗi khi gọi mô hình Gemma.');
}

interface GemmaStreamCallOptions extends GemmaCallOptions {
  jsonModeFallbackContents?: ContentListUnion;
  onUpdate?: (update: AnalysisStreamUpdate) => void;
  signal?: AbortSignal;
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

function buildEffectiveStreamPayload(
  targetModel: string,
  options: GemmaStreamCallOptions,
  forceUnconstrainedJson = false
): { contents: ContentListUnion; config: GenerateContentConfig | undefined } {
  const cap = getModelCapability(targetModel);
  const baseConfig = options.config ? { ...options.config } : undefined;

  if (!baseConfig) {
    return { contents: options.contents, config: undefined };
  }

  if (cap.avoidThinkingConfig) {
    delete baseConfig.thinkingConfig;
  } else if (cap.avoidIncludeThoughts && baseConfig.thinkingConfig) {
    const { includeThoughts: _dropped, ...restThinking } = baseConfig.thinkingConfig;
    baseConfig.thinkingConfig = restThinking;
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

async function consumeStreamResponse(
  ai: GoogleGenAI,
  targetModel: string,
  contents: ContentListUnion,
  config: GenerateContentConfig | undefined,
  onUpdate?: (update: AnalysisStreamUpdate) => void,
  signal?: AbortSignal
): Promise<{ thoughtText: string; answerBuffer: string }> {
  if (signal?.aborted) throw createAbortError();

  // Child controller lets us immediately terminate the underlying SSE fetch on repetition loop or stall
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

async function generateStreamWithGemma(
  ai: GoogleGenAI,
  initialModel: string,
  options: GemmaStreamCallOptions
): Promise<{ thoughtText: string; answerBuffer: string }> {
  const modelQueue: string[] = [
    initialModel,
    ...GEMMA_FAILOVER_POOL.filter((m) => m !== initialModel),
  ];

  let discoveredExtra = false;
  let lastError: unknown;
  // At most 2 rounds for transient 503 overloads (never retry 400 config errors across rounds)
  const retryDelaysMs = [0, 1200];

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

    let encounteredOverload = false;

    for (let i = 0; i < modelQueue.length; i += 1) {
      if (options.signal?.aborted) throw createAbortError();
      const targetModel = modelQueue[i];
      const cap = getModelCapability(targetModel);

      try {
        const effective = buildEffectiveStreamPayload(targetModel, options, false);
        const result = await consumeStreamResponse(
          ai,
          targetModel,
          effective.contents,
          effective.config,
          options.onUpdate,
          options.signal
        );
        resolvedGemmaModel = targetModel;
        return result;
      } catch (error) {
        if (isAbortError(error) || options.signal?.aborted) {
          throw createAbortError();
        }
        lastError = error;

        // Gemma 4 MoE repetition collapse / stall guard: immediately switch to unconstrained JSON mode
        if (error instanceof RepetitionLoopError) {
          cap.avoidStrictSchema = true;
          const recoveryModel =
            modelQueue.find((m) => m !== targetModel) ?? targetModel;

          options.onUpdate?.({
            phase: 'connecting',
            thoughtText: '',
            answerBuffer: '',
            retryingNote:
              'Phát hiện lỗi lặp chuỗi từ mô hình, đang tự động chuyển sang chế độ ổn định...',
          });

          try {
            const recoveryPayload = buildEffectiveStreamPayload(
              recoveryModel,
              options,
              true
            );
            const recovered = await consumeStreamResponse(
              ai,
              recoveryModel,
              recoveryPayload.contents,
              recoveryPayload.config,
              options.onUpdate,
              options.signal
            );
            resolvedGemmaModel = recoveryModel;
            return recovered;
          } catch (recoveryErr) {
            if (isAbortError(recoveryErr) || options.signal?.aborted) {
              throw createAbortError();
            }
            lastError = recoveryErr;
            if (isNonRetryableError(recoveryErr)) {
              throw formatAiError(recoveryErr);
            }
            if (isOverloadError(recoveryErr)) {
              encounteredOverload = true;
            }
            continue;
          }
        }

        // Targeted config fallback that caches model capabilities to eliminate repeat 400s
        if (isUnsupportedConfigError(error)) {
          const msgLower = getErrorMessage(error).toLowerCase();
          if (msgLower.includes('include_thoughts') || msgLower.includes('include thoughts')) {
            cap.avoidIncludeThoughts = true;
          } else if (msgLower.includes('thinking')) {
            cap.avoidThinkingConfig = true;
          } else if (msgLower.includes('response_schema') || msgLower.includes('json mode')) {
            cap.avoidStrictSchema = true;
          }

          try {
            const adapted = buildEffectiveStreamPayload(targetModel, options, false);
            const result = await consumeStreamResponse(
              ai,
              targetModel,
              adapted.contents,
              adapted.config,
              options.onUpdate,
              options.signal
            );
            resolvedGemmaModel = targetModel;
            return result;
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
                resolvedGemmaModel = targetModel;
                return plainResult;
              } catch (plainErr) {
                if (isAbortError(plainErr) || options.signal?.aborted) {
                  throw createAbortError();
                }
                lastError = plainErr;
                if (isNonRetryableError(plainErr)) {
                  throw formatAiError(plainErr);
                }
                if (isOverloadError(plainErr)) {
                  encounteredOverload = true;
                  continue;
                }
                if (isNotFoundError(plainErr)) {
                  continue;
                }
                break;
              }
            }
            if (isNonRetryableError(adaptedErr)) {
              throw formatAiError(adaptedErr);
            }
            if (isOverloadError(adaptedErr)) {
              encounteredOverload = true;
              continue;
            }
            if (isNotFoundError(adaptedErr)) {
              continue;
            }
            break;
          }
        }

        if (isNonRetryableError(error)) {
          throw formatAiError(error);
        }

        if (isNotFoundError(error)) {
          if (!discoveredExtra) {
            discoveredExtra = true;
            const discovered = await resolveAvailableGemmaModels(ai);
            for (const d of discovered) {
              if (!modelQueue.includes(d)) {
                modelQueue.push(d);
              }
            }
          }
          continue;
        }

        if (isOverloadError(error)) {
          encounteredOverload = true;
          options.onUpdate?.({
            phase: 'connecting',
            thoughtText: '',
            answerBuffer: '',
            retryingNote: 'Đang tự động chuyển sang mô hình dự phòng do lưu lượng cao...',
          });
          continue;
        }

        break;
      }
    }

    if (!encounteredOverload) {
      break;
    }
  }

  throw formatAiError(lastError);
}

/**
 * Unified Japanese study-reference analysis using official @google/genai
 * generateContentStream + dynamic filter-driven responseSchema + Gemma 4-valid thinkingConfig.
 * Uses ThinkingLevel.MINIMAL for fast lookups (0–2 filters) and ThinkingLevel.HIGH for deep analysis (3+ filters).
 */
export async function analyzeJapaneseQuery(
  query: string,
  domain: DictionaryDomain = 'general',
  options?: AnalyzeJapaneseOptions
): Promise<DictionaryEntry> {
  const { ai, model } = await getAiClient();
  const startedAt = Date.now();
  const activeFilters = options?.filters ?? DEFAULT_ANALYSIS_FILTERS;
  const enabledKeys = getEnabledFilterKeys(activeFilters);

  options?.onUpdate?.({
    phase: 'connecting',
    thoughtText: '',
    answerBuffer: '',
  });

  const systemInstruction = buildStudySystemInstruction(domain, activeFilters);
  const dynamicSchema = buildStudyEntrySchema(activeFilters);
  const compactJsonTemplate = buildCompactJsonTemplate(activeFilters);

  // Gemma 4 supports ONLY ThinkingLevel.MINIMAL and ThinkingLevel.HIGH
  const thinkingLevel = selectGemmaThinkingLevel(enabledKeys.length);
  const maxOutputTokens = selectGemmaMaxOutputTokens(enabledKeys.length, thinkingLevel);
  const thinkingConfig =
    thinkingLevel === ThinkingLevel.HIGH
      ? { includeThoughts: true, thinkingLevel }
      : { thinkingLevel };

  const userContent = createUserContent([
    createPartFromText(`Phân tích ngắn gọn và chính xác theo bộ lọc đã chọn: "${query}"`),
  ]);

  const jsonModeFallbackContents = createUserContent([
    createPartFromText(
      `Phân tích ngắn gọn và chính xác: "${query}"\n\nCHỈ trả về duy nhất 1 đối tượng JSON hợp lệ theo đúng cấu trúc khóa sau (không thêm markdown, không lặp chuỗi):\n${compactJsonTemplate}`
    ),
  ]);

  const plainFallbackContents = createUserContent([
    createPartFromText(
      `${systemInstruction}\n\nNội dung cần phân tích: "${query}"\nCHỈ trả về duy nhất 1 đối tượng JSON hợp lệ theo đúng cấu trúc sau:\n${compactJsonTemplate}`
    ),
  ]);

  const primaryConfig: GenerateContentConfig = {
    systemInstruction,
    responseMimeType: 'application/json',
    responseSchema: dynamicSchema,
    maxOutputTokens,
    thinkingConfig,
  };

  let { thoughtText, answerBuffer } = await generateStreamWithGemma(ai, model, {
    contents: userContent,
    config: primaryConfig,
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
      throw new Error('Không nhận được dữ liệu phản hồi từ Gemma.');
    }
    parsed = extractJsonFromModelText<Partial<DictionaryEntry>>(rawText);
  } catch {
    // One clean recovery pass without strict responseSchema if output was truncated or malformed JSON
    const fallbackModel =
      GEMMA_FAILOVER_POOL.find((m) => m !== resolvedGemmaModel) ?? resolvedGemmaModel;
    options?.onUpdate?.({
      phase: 'connecting',
      thoughtText: '',
      answerBuffer: '',
      retryingNote: 'Kết quả JSON chưa hoàn chỉnh, đang tự động yêu cầu lại ở chế độ ổn định...',
    });

    const recovered = await consumeStreamResponse(
      ai,
      fallbackModel,
      jsonModeFallbackContents,
      {
        systemInstruction,
        responseMimeType: 'application/json',
        maxOutputTokens: Math.min(4096, maxOutputTokens + 1024),
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
      options?.onUpdate,
      options?.signal
    );
    thoughtText = recovered.thoughtText || thoughtText;
    answerBuffer = recovered.answerBuffer;

    const recoveredText = answerBuffer.trim();
    if (!recoveredText) {
      throw new Error('Không nhận được dữ liệu phản hồi hợp lệ từ Gemma.');
    }
    parsed = extractJsonFromModelText<Partial<DictionaryEntry>>(recoveredText);
    resolvedGemmaModel = fallbackModel;
  }

  const entry = normalizeStudyEntry(parsed, query);
  const trimmedThought = thoughtText.trim();
  const elapsedMs = Date.now() - startedAt;

  // Strictly enforce user filter on returned sections even if a fallback model returned extra fields
  return {
    ...entry,
    chia_the: activeFilters.chia_the ? entry.chia_the : undefined,
    tach_tu_vung: activeFilters.tach_tu_vung ? entry.tach_tu_vung : undefined,
    ngu_phap: activeFilters.ngu_phap ? entry.ngu_phap : undefined,
    giai_thich: activeFilters.giai_thich_n5 ? entry.giai_thich : [],
    vi_du: activeFilters.vi_du ? entry.vi_du : [],
    cum_tu_luyen_viet: activeFilters.luyen_viet ? entry.cum_tu_luyen_viet : undefined,
    bo_loc_ap_dung: enabledKeys,
    ...(trimmedThought ? { qua_trinh_suy_luan: trimmedThought } : {}),
    thoi_gian_suy_luan_ms: elapsedMs,
  };
}

/**
 * Recognize hand-drawn Kanji/Kana using official createUserContent,
 * createPartFromBase64, createPartFromText, and responseSchema.
 */
export async function recognizeDrawnKanji(imageDataUrl: string): Promise<string[]> {
  const { ai, model } = await getAiClient();
  const { mimeType, data } = parseDataUrl(imageDataUrl);

  const instructionText =
    'Nhận dạng chữ tiếng Nhật (Kanji, Hiragana hoặc Katakana) được viết tay trong hình. Trả về tối đa 8 ký tự ứng viên khả dĩ nhất, sắp xếp theo độ chính xác giảm dần. Mỗi phần tử chỉ chứa duy nhất 1 ký tự.';

  const userContent = createUserContent([
    createPartFromBase64(data, mimeType),
    createPartFromText(instructionText),
  ]);

  const plainFallbackContents = createUserContent([
    createPartFromBase64(data, mimeType),
    createPartFromText(`${instructionText}\nCHỈ trả về JSON: {"candidates": ["字", "学"]}`),
  ]);

  const response = await generateWithGemma(ai, model, {
    contents: userContent,
    config: {
      responseMimeType: 'application/json',
      responseSchema: HANDWRITING_SCHEMA,
      maxOutputTokens: 512,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
    },
    plainFallbackContents,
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
    'Trích xuất chính xác toàn bộ văn bản tiếng Nhật (Kanji, Hiragana, Katakana) có trong vùng hình ảnh này. Bỏ qua chú thích furigana nhỏ nếu gây lặp chữ.';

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

  const response = await generateWithGemma(ai, model, {
    contents: userContent,
    config: {
      responseMimeType: 'application/json',
      responseSchema: OCR_SCHEMA,
      maxOutputTokens: 1024,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
    },
    plainFallbackContents,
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

function loadKanjiMap(): Promise<Map<string, KanjiDetail>> {
  if (!kanjiMapPromise) {
    kanjiMapPromise = fetch(`${import.meta.env.BASE_URL}data/kanjiData.json`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Không thể tải dữ liệu Kanji cục bộ.');
        const list = (await res.json()) as KanjiDetail[];
        const map = new Map<string, KanjiDetail>();
        for (const item of list) {
          if (item && typeof item.kanji === 'string') {
            map.set(item.kanji, item);
          }
        }
        return map;
      })
      .catch(() => new Map<string, KanjiDetail>());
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
      `https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${padded}.svg`,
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
