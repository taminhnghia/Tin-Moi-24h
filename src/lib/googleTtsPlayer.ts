// Google Natural Voice TTS Player with automatic Vietnamese detection
// 1) Primary: Server-side Google Gemini TTS (/api/ai/tts -> gemini-3.8-flash-lite-tts WAV)
// 2) Seamless Fallback: Browser SpeechSynthesis strictly prioritizing "Google Tiếng Việt" / vi-VN voices

const VIETNAMESE_DIACRITICS_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export function detectSpeechLanguage(text: string, preferredLang?: 'vi' | 'en'): 'vi-VN' | 'en-US' {
  if (VIETNAMESE_DIACRITICS_RE.test(text)) {
    return 'vi-VN';
  }
  return preferredLang === 'en' ? 'en-US' : 'vi-VN';
}

function splitIntoSpeechChunks(text: string, maxChars = 780): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const sentences = cleaned.split(/(?<=[.!?…])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const s of sentences) {
    if (!s.trim()) continue;
    if ((current + ' ' + s).trim().length <= maxChars) {
      current = (current + ' ' + s).trim();
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxChars) {
        current = s.trim();
      } else {
        for (let i = 0; i < s.length; i += maxChars) {
          chunks.push(s.slice(i, i + maxChars).trim());
        }
        current = '';
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.slice(0, 12);
}

async function getBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const immediate = window.speechSynthesis.getVoices();
  if (immediate.length > 0) return immediate;

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.onvoiceschanged = finish;
    setTimeout(finish, 450);
  });
}

function pickBestGoogleVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: 'vi-VN' | 'en-US'
): SpeechSynthesisVoice | null {
  const prefix = targetLang === 'vi-VN' ? 'vi' : 'en';
  const langMatches = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (langMatches.length === 0) return null;

  // Priority 1: Google voice (e.g., "Google Tiếng Việt" or "Google US English")
  const googleVoice = langMatches.find((v) => /google/i.test(v.name));
  if (googleVoice) return googleVoice;

  // Priority 2: High-quality Microsoft/Apple Vietnamese neural voices
  const neuralVoice = langMatches.find((v) => /hoaimy|namminh|linh|natural|online|enhanced/i.test(v.name));
  if (neuralVoice) return neuralVoice;

  // Priority 3: Exact locale match
  const exact = langMatches.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
  return exact || langMatches[0];
}

export interface VoicePlaybackCallbacks {
  onStateChange?: (state: 'idle' | 'loading' | 'playing') => void;
  onEngineResolved?: (engine: 'google-gemini-tts' | 'google-browser-voice', lang: 'vi-VN' | 'en-US') => void;
  onComplete?: () => void;
}

export class GoogleNewsVoicePlayer {
  private audioEl: HTMLAudioElement | null = null;
  private abortCtrl: AbortController | null = null;
  private sessionId = 0;
  private rate = 1.0;

  setRate(nextRate: number) {
    this.rate = nextRate;
    if (this.audioEl) {
      this.audioEl.playbackRate = nextRate;
    }
  }

  stop() {
    this.sessionId += 1;
    if (this.abortCtrl) {
      this.abortCtrl.abort();
      this.abortCtrl = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private async fetchGeminiTtsAudio(
    text: string,
    lang: 'vi-VN' | 'en-US',
    signal: AbortSignal
  ): Promise<{ audioBase64: string; mimeType: string; language: 'vi-VN' | 'en-US' } | null> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang }),
        signal,
      });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) return null;
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        language?: 'vi-VN' | 'en-US';
      };
      if (!data.audioBase64) return null;
      return {
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
        language: data.language || lang,
      };
    } catch {
      return null;
    }
  }

  private playAudioBase64(base64: string, mimeType: string, session: number): Promise<boolean> {
    return new Promise((resolve) => {
      if (this.sessionId !== session) {
        resolve(false);
        return;
      }
      const audio = new Audio(`data:${mimeType};base64,${base64}`);
      audio.playbackRate = this.rate;
      this.audioEl = audio;

      audio.onended = () => {
        if (this.audioEl === audio) this.audioEl = null;
        resolve(this.sessionId === session);
      };
      audio.onerror = () => {
        if (this.audioEl === audio) this.audioEl = null;
        resolve(false);
      };

      audio.play().catch(() => {
        if (this.audioEl === audio) this.audioEl = null;
        resolve(false);
      });
    });
  }

  private async speakWithBrowserGoogleVoice(
    text: string,
    targetLang: 'vi-VN' | 'en-US',
    session: number,
    callbacks?: VoicePlaybackCallbacks
  ): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      callbacks?.onStateChange?.('idle');
      return;
    }
    const voices = await getBrowserVoices();
    if (this.sessionId !== session) return;

    const chosenVoice = pickBestGoogleVoice(voices, targetLang);
    window.speechSynthesis.cancel();

    const chunks = splitIntoSpeechChunks(text, 320);
    callbacks?.onEngineResolved?.('google-browser-voice', targetLang);
    callbacks?.onStateChange?.('playing');

    for (const chunk of chunks) {
      if (this.sessionId !== session) return;
      const ok = await new Promise<boolean>((resolve) => {
        const utter = new SpeechSynthesisUtterance(chunk);
        utter.lang = chosenVoice?.lang || targetLang;
        if (chosenVoice) utter.voice = chosenVoice;
        utter.rate = this.rate;
        utter.onend = () => resolve(this.sessionId === session);
        utter.onerror = () => resolve(false);
        window.speechSynthesis.speak(utter);
      });
      if (!ok) break;
    }

    if (this.sessionId === session) {
      callbacks?.onStateChange?.('idle');
      callbacks?.onComplete?.();
    }
  }

  async speak(
    text: string,
    preferredLang: 'vi' | 'en',
    rate: number,
    callbacks?: VoicePlaybackCallbacks
  ): Promise<void> {
    this.stop();
    this.rate = rate;
    const session = this.sessionId;
    const abortCtrl = new AbortController();
    this.abortCtrl = abortCtrl;

    const targetLang = detectSpeechLanguage(text, preferredLang);
    const chunks = splitIntoSpeechChunks(text, 760);
    if (chunks.length === 0) {
      callbacks?.onStateChange?.('idle');
      return;
    }

    callbacks?.onStateChange?.('loading');

    // Fetch chunk 0 from Google Gemini TTS first
    const firstAudio = await this.fetchGeminiTtsAudio(chunks[0], targetLang, abortCtrl.signal);
    if (this.sessionId !== session) return;

    if (!firstAudio) {
      // Fallback gracefully to browser's "Google Tiếng Việt" voice
      await this.speakWithBrowserGoogleVoice(text, targetLang, session, callbacks);
      return;
    }

    callbacks?.onEngineResolved?.('google-gemini-tts', firstAudio.language);
    callbacks?.onStateChange?.('playing');

    // Play chunk 0 while pre-fetching next chunk in parallel for smooth continuous playback
    let currentAudio: { audioBase64: string; mimeType: string; language: 'vi-VN' | 'en-US' } | null = firstAudio;
    for (let i = 0; i < chunks.length; i++) {
      if (this.sessionId !== session || !currentAudio) break;

      const nextPromise =
        i + 1 < chunks.length
          ? this.fetchGeminiTtsAudio(chunks[i + 1], targetLang, abortCtrl.signal)
          : Promise.resolve(null);

      const played = await this.playAudioBase64(currentAudio.audioBase64, currentAudio.mimeType, session);
      if (!played || this.sessionId !== session) return;

      if (i + 1 < chunks.length) {
        const nextAudio = await nextPromise;
        if (this.sessionId !== session) return;
        if (nextAudio) {
          currentAudio = nextAudio;
        } else {
          // If subsequent chunk hits rate limit, finish remaining text smoothly via Google Tiếng Việt browser voice
          await this.speakWithBrowserGoogleVoice(chunks.slice(i + 1).join(' '), targetLang, session, callbacks);
          return;
        }
      }
    }

    if (this.sessionId === session) {
      callbacks?.onStateChange?.('idle');
      callbacks?.onComplete?.();
    }
  }
}
