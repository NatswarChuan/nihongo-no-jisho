import {
  deleteDbSetting,
  getDbSetting,
  migrateLegacyLocalStorageToIndexedDb,
  setDbSetting,
} from './indexedDb';

export type SupportedGeminiModel = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export const DEFAULT_GEMINI_MODEL: SupportedGeminiModel = 'gemini-4-hydrogen';

export const SUPPORTED_MODELS: Array<{ id: SupportedGeminiModel; label: string; note: string }> = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Khuyên dùng)',
    note: 'Phân tích ngữ nghĩa N5, nhận dạng nét chữ viết tay và OCR chính xác cao.',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    note: 'Tốc độ phản hồi cực nhanh, tiết kiệm hạn mức API cá nhân.',
  },
];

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

export async function getStoredModel(): Promise<SupportedGeminiModel> {
  await migrateLegacyLocalStorageToIndexedDb();
  const saved = await getDbSetting<string>('model');
  if (saved === 'gemini-4-hydrogen' || saved === 'gemini-3.5-flash-lite') {
    return saved;
  }
  return DEFAULT_GEMINI_MODEL;
}

export async function setStoredModel(model: SupportedGeminiModel): Promise<void> {
  await setDbSetting('model', model);
}
