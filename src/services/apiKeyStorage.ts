import {
  deleteDbSetting,
  getDbSetting,
  migrateLegacyLocalStorageToIndexedDb,
  setDbSetting,
} from './indexedDb';

export interface AiModelOption {
  id: string;
  label: string;
  tagline: string;
  family: 'gemini-2.5' | 'gemma-4';
}

export const AI_MODEL_OPTIONS: readonly AiModelOption[] = [
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    tagline: 'Nhanh nhất (1–2s), ổn định cao, hỗ trợ suy luận mượt',
    family: 'gemini-2.5',
  },
  {
    id: 'gemma-4-26b-a4b-it',
    label: 'Gemma 4 26B',
    tagline: 'Hạn mức miễn phí cao, tối ưu cho tra cứu nhẹ',
    family: 'gemma-4',
  },
  {
    id: 'gemma-4-31b-it',
    label: 'Gemma 4 31B',
    tagline: 'Bản Gemma 4 dày đặc, giải thích câu phức tạp ổn định hơn',
    family: 'gemma-4',
  },
] as const;

export const DEFAULT_AI_MODEL = 'gemini-2.5-flash' as const;
export const FIXED_GEMMA_MODEL = 'gemma-4-26b-a4b-it' as const;

const ALLOWED_MODEL_IDS = new Set(AI_MODEL_OPTIONS.map((m) => m.id));

export async function getStoredApiKey(): Promise<string> {
  await migrateLegacyLocalStorageToIndexedDb();
  const key = await getDbSetting<string>('apiKey');
  return typeof key === 'string' ? key.trim() : '';
}

export async function setStoredApiKey(apiKey: string): Promise<void> {
  const cleaned = apiKey.trim();
  if (cleaned) {
    await setDbSetting('apiKey', cleaned);
  } else {
    await deleteDbSetting('apiKey');
  }
}

export async function getStoredModel(): Promise<string> {
  const saved = await getDbSetting<string>('ai_model');
  if (typeof saved === 'string' && ALLOWED_MODEL_IDS.has(saved.trim())) {
    return saved.trim();
  }
  return DEFAULT_AI_MODEL;
}

export async function setStoredModel(modelId: string): Promise<void> {
  const cleaned = modelId.trim();
  if (ALLOWED_MODEL_IDS.has(cleaned)) {
    await setDbSetting('ai_model', cleaned);
  }
}
