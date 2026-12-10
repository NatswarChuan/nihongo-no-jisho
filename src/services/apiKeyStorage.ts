import {
  deleteDbSetting,
  getDbSetting,
  migrateLegacyLocalStorageToIndexedDb,
  setDbSetting,
} from './indexedDb';

export const FIXED_GEMMA_MODEL = 'gemma-4-26b-a4b-it' as const;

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
