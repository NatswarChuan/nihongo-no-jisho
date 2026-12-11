function speakWithLang(text: string, langPrefix: string, bcp47: string, rate: number): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  const clean = text.trim();
  if (!clean) return false;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = bcp47;
    utterance.rate = rate;

    const voices = synth.getVoices();
    const matchedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function speakJapanese(text: string, rate = 0.85): boolean {
  return speakWithLang(text, 'ja', 'ja-JP', rate);
}

export function speakVietnamese(text: string, rate = 0.95): boolean {
  return speakWithLang(text, 'vi', 'vi-VN', rate);
}
