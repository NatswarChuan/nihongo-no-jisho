import { useEffect, useState } from 'react';
import { ExternalLink, Eye, EyeOff, KeyRound, Trash2, X } from 'lucide-react';
import {
  DEFAULT_GEMINI_MODEL,
  SUPPORTED_MODELS,
  getStoredApiKey,
  getStoredModel,
  setStoredApiKey,
  setStoredModel,
  type SupportedGeminiModel,
} from '../services/apiKeyStorage';

interface ApiKeyModalProps {
  reasonMessage?: string | null;
  onSaved: (hasKey: boolean) => void;
  onClose: () => void;
}

export function ApiKeyModal({ reasonMessage, onSaved, onClose }: ApiKeyModalProps) {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasExistingKey, setHasExistingKey] = useState(false);
  const [selectedModel, setSelectedModel] = useState<SupportedGeminiModel>(DEFAULT_GEMINI_MODEL);
  const [showKey, setShowKey] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getStoredApiKey(), getStoredModel()]).then(([key, model]) => {
      if (cancelled) return;
      setApiKeyInput(key);
      setHasExistingKey(key.length > 0);
      setSelectedModel(model);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = apiKeyInput.trim();
    if (!cleaned) {
      setError('Vui lòng nhập Gemini API key hợp lệ trước khi lưu.');
      return;
    }
    setIsSaving(true);
    try {
      await Promise.all([setStoredApiKey(cleaned), setStoredModel(selectedModel)]);
      onSaved(true);
      onClose();
    } catch {
      setError('Không thể lưu vào IndexedDB. Vui lòng thử lại.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveKey = async () => {
    setIsSaving(true);
    try {
      await setStoredApiKey('');
      setApiKeyInput('');
      setHasExistingKey(false);
      setError(null);
      onSaved(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="apikey-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
            <h2 id="apikey-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Cài đặt Gemini API Key
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt API key"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {reasonMessage && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
              {reasonMessage}
            </p>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="user-gemini-api-key" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                API Key cá nhân (lưu trong IndexedDB)
              </label>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400"
              >
                Lấy API key
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            <div className="relative">
              <input
                id="user-gemini-api-key"
                type={showKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => {
                  setApiKeyInput(e.target.value);
                  setError(null);
                }}
                placeholder="AIzaSy..."
                autoComplete="off"
                spellCheck={false}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-3.5 pr-10 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Ẩn API key' : 'Hiện API key'}
                className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                {showKey ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>

            {error && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <label htmlFor="gemini-model-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Mô hình AI
            </label>
            <select
              id="gemini-model-select"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value as SupportedGeminiModel)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {SUPPORTED_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {SUPPORTED_MODELS.find((m) => m.id === selectedModel)?.note}
            </p>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Ứng dụng chạy hoàn toàn trên trình duyệt (không qua máy chủ trung gian). API key, lịch sử từ vựng và cache nét chữ Kanji được lưu trong cơ sở dữ liệu <span className="font-mono">IndexedDB</span> của thiết bị này — chỉ dùng API key cá nhân trên thiết bị đáng tin cậy.
          </p>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {hasExistingKey ? (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleRemoveKey}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/50 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Xóa key
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex h-9 items-center rounded-lg bg-indigo-700 px-4 text-xs font-medium text-white transition-colors hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap shrink-0"
              >
                {isSaving ? 'Đang lưu...' : 'Lưu cài đặt'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
