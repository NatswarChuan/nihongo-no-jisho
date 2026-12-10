export function speakJapanese(text: string, rate = 0.85): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  const clean = text.trim();
  if (!clean) return false;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'ja-JP';
    utterance.rate = rate;

    const voices = synth.getVoices();
    const jaVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
    if (jaVoice) {
      utterance.voice = jaVoice;
    }

    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
