import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  AI_MODEL_OPTIONS,
  DEFAULT_AI_MODEL,
  getStoredApiKey,
  getStoredModel,
  setStoredApiKey,
  setStoredModel,
} from '../services/apiKeyStorage';
import { testApiConnection } from '../services/api';

interface ApiKeyModalProps {
  reasonMessage?: string | null;
  onSaved: (hasKey: boolean) => void;
  onClose: () => void;
}

export function ApiKeyModal({ reasonMessage, onSaved, onClose }: ApiKeyModalProps) {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_AI_MODEL);
  const [hasExistingKey, setHasExistingKey] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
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

  const handleTestConnection = async () => {
    const cleaned = apiKeyInput.trim();
    if (!cleaned) {
      setError('Vui lòng nhập API key trước khi kiểm tra kết nối.');
      return;
    }
    setError(null);
    setTestResult(null);
    setIsTesting(true);
    try {
      const res = await testApiConnection(cleaned, selectedModel);
      const sec = (res.latencyMs / 1000).toFixed(2);
      setTestResult({
        ok: true,
        message: `Kết nối thành công (${res.model}) · ${sec}s`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Không thể kết nối đến Google AI.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = apiKeyInput.trim();
    if (!cleaned) {
      setError('Vui lòng nhập Google AI API key hợp lệ trước khi lưu.');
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
      setTestResult(null);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-[#1A1918]">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#C83E2B] dark:text-[#E05A47]" aria-hidden="true" />
            <h2 id="apikey-modal-title" className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Cài đặt API Key &amp; Mô hình AI
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt API key"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {reasonMessage && (
            <p className="rounded-lg border border-amber-300/70 bg-amber-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              {reasonMessage}
            </p>
          )}

          {/* API Key Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="user-gemini-api-key" className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                Google AI API Key cá nhân
              </label>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#C83E2B] hover:underline dark:text-[#E05A47]"
              >
                Lấy API key miễn phí
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <input
                  id="user-gemini-api-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiKeyInput}
                  onChange={(e) => {
                    setApiKeyInput(e.target.value);
                    setError(null);
                    setTestResult(null);
                  }}
                  placeholder="AIzaSy..."
                  autoComplete="off"
                  spellCheck={false}
                  className="h-10 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] pl-3.5 pr-10 font-mono text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#C83E2B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/15 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-100"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={showKey ? 'Ẩn API key' : 'Hiện API key'}
                  className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-stone-400 hover:bg-stone-200/60 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                >
                  {showKey ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>

              <button
                type="button"
                disabled={isTesting || !apiKeyInput.trim()}
                onClick={() => void handleTestConnection()}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
              >
                {isTesting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Zap className="h-3.5 w-3.5 text-[#C83E2B] dark:text-[#E05A47]" aria-hidden="true" />
                )}
                <span>Kiểm tra</span>
              </button>
            </div>

            {error && (
              <p role="alert" className="text-xs text-[#C83E2B] dark:text-[#F4897B]">
                {error}
              </p>
            )}

            {testResult && (
              <p
                role="status"
                className={`flex items-center gap-1.5 text-xs ${
                  testResult.ok
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-[#C83E2B] dark:text-[#F4897B]'
                }`}
              >
                {testResult.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                <span>{testResult.message}</span>
              </p>
            )}
          </div>

          {/* Model Selector */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold text-stone-700 dark:text-stone-200">
              Chọn mô hình xử lý chính
            </legend>
            <div className="space-y-2">
              {AI_MODEL_OPTIONS.map((option) => {
                const isSelected = selectedModel === option.id;
                return (
                  <label
                    key={option.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                      isSelected
                        ? 'border-[#C83E2B]/50 bg-[#C83E2B]/[0.05] dark:border-[#E05A47]/55 dark:bg-[#E05A47]/10'
                        : 'border-stone-200 bg-[#FAF9F6]/60 hover:border-stone-300 dark:border-stone-800 dark:bg-[#141413] dark:hover:border-stone-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="ai-model"
                      value={option.id}
                      checked={isSelected}
                      onChange={() => {
                        setSelectedModel(option.id);
                        setTestResult(null);
                      }}
                      className="mt-0.5 h-4 w-4 accent-[#C83E2B]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          {option.label}
                        </span>
                        <span className="font-mono text-[11px] text-stone-400 dark:text-stone-500">
                          {option.id}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-stone-500 dark:text-stone-400">
                        {option.tagline}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <p className="text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">
            API key, lịch sử tra cứu và nét chữ Kanji được lưu cục bộ trong{' '}
            <span className="font-mono">IndexedDB</span> trên trình duyệt của bạn, không gửi qua máy chủ trung gian.
          </p>

          <div className="flex items-center justify-between gap-2 border-t border-stone-100 pt-4 dark:border-stone-800">
            {hasExistingKey ? (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleRemoveKey}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#C83E2B] transition-colors hover:bg-[#C83E2B]/10 disabled:opacity-50 dark:text-[#F4897B] dark:hover:bg-[#E05A47]/15 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xóa key</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center rounded-lg border border-stone-200 bg-white px-4 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 dark:hover:bg-stone-800"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex h-9 items-center rounded-lg bg-[#C83E2B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#A93120] disabled:opacity-50 dark:bg-[#E05A47] dark:hover:bg-[#CE4A38] whitespace-nowrap shrink-0"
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
