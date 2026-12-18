// Ultra-Fast Google Natural Voice TTS Player with Instant First-Sentence Start (~150-250ms!)
// 1) Primary: Server-side /api/ai/tts (~140ms Google Tiếng Việt / English MP3) with tiny Chunk 0 fast-start + parallel prefetch
// 2) Seamless Fallback: Browser SpeechSynthesis strictly prioritizing "Google Tiếng Việt" / vi-VN voices

const VIETNAMESE_DIACRITICS_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export function detectSpeechLanguage(text: string, preferredLang?: 'vi' | 'en'): 'vi-VN' | 'en-US' {
  if (VIETNAMESE_DIACRITICS_RE.test(text)) {
    return 'vi-VN';
  }
  return preferredLang === 'en' ? 'en-US' : 'vi-VN';
}

// Fast-start chunking: Chunk 0 is compact (~170 chars = 1-2 sentences) so audio starts in ~0.2s,
// while subsequent chunks (~520 chars) prefetch seamlessly in parallel!
function splitIntoFastStartChunks(text: string, firstMaxChars = 170, nextMaxChars = 520): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= firstMaxChars) return [cleaned];

  const sentences = cleaned.split(/(?<=[.!?…])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const s of sentences) {
    if (!s.trim()) continue;
    const limit = chunks.length === 0 ? firstMaxChars : nextMaxChars;
    if ((current + ' ' + s).trim().length <= limit) {
      current = (current + ' ' + s).trim();
    } else {
      if (current) chunks.push(current);
      const nextLimit = chunks.length === 0 ? firstMaxChars : nextMaxChars;
      if (s.length <= nextLimit) {
        current = s.trim();
      } else {
        // Split long sentence cleanly on word boundaries
        const words = s.split(/\s+/);
        current = '';
        for (const w of words) {
          const lim = chunks.length === 0 ? firstMaxChars : nextMaxChars;
          if ((current + ' ' + w).trim().length <= lim) {
            current = (current + ' ' + w).trim();
          } else {
            if (current) chunks.push(current);
            current = w;
          }
        }
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.slice(0, 16);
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
    setTimeout(finish, 350);
  });
}

function pickBestGoogleVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: 'vi-VN' | 'en-US'
): SpeechSynthesisVoice | null {
  const prefix = targetLang === 'vi-VN' ? 'vi' : 'en';
  const langMatches = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (langMatches.length === 0) return null;

  const googleVoice = langMatches.find((v) => /google/i.test(v.name));
  if (googleVoice) return googleVoice;

  const neuralVoice = langMatches.find((v) => /hoaimy|namminh|linh|natural|online|enhanced/i.test(v.name));
  if (neuralVoice) return neuralVoice;

  const exact = langMatches.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
  return exact || langMatches[0];
}

export interface VoicePlaybackCallbacks {
  onStateChange?: (state: 'idle' | 'loading' | 'playing') => void;
  onEngineResolved?: (engine: 'google-gemini-tts' | 'google-browser-voice', lang: 'vi-VN' | 'en-US') => void;
  onComplete?: () => void;
}

// Client-side memory cache so replaying or switching speed is 0ms instant
const clientTtsCache = new Map<string, { audioBase64: string; mimeType: string; language: 'vi-VN' | 'en-US' }>();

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

  private async fetchTtsAudio(
    text: string,
    lang: 'vi-VN' | 'en-US',
    signal: AbortSignal
  ): Promise<{ audioBase64: string; mimeType: string; language: 'vi-VN' | 'en-US' } | null> {
    const key = `${lang}:${text.length}:${text.slice(0, 64)}`;
    const cached = clientTtsCache.get(key);
    if (cached) return cached;

    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

    // Fast 3.5s fail-safe timeout so user NEVER waits indefinitely on slow networks
    const timeoutCtrl = new AbortController();
    const timer = setTimeout(() => timeoutCtrl.abort(), 3500);
    const onParentAbort = () => timeoutCtrl.abort();
    signal.addEventListener('abort', onParentAbort, { once: true });

    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang }),
        signal: timeoutCtrl.signal,
      });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) return null;
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        language?: 'vi-VN' | 'en-US';
      };
      if (!data.audioBase64) return null;
      const payload = {
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/mpeg',
        language: data.language || lang,
      };
      if (clientTtsCache.size >= 40) {
        const firstKey = clientTtsCache.keys().next().value;
        if (firstKey) clientTtsCache.delete(firstKey);
      }
      clientTtsCache.set(key, payload);
      return payload;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', onParentAbort);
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

    const chunks = splitIntoFastStartChunks(text, 220, 320);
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
    const chunks = splitIntoFastStartChunks(text, 170, 520);
    if (chunks.length === 0) {
      callbacks?.onStateChange?.('idle');
      return;
    }

    callbacks?.onStateChange?.('loading');

    // Fetch compact Chunk 0 (~170 chars) so playback starts in ~150-250ms!
    const firstAudio = await this.fetchTtsAudio(chunks[0], targetLang, abortCtrl.signal);
    if (this.sessionId !== session) return;

    if (!firstAudio) {
      await this.speakWithBrowserGoogleVoice(text, targetLang, session, callbacks);
      return;
    }

    callbacks?.onEngineResolved?.('google-gemini-tts', firstAudio.language);
    callbacks?.onStateChange?.('playing');

    // Play current chunk while pre-fetching next chunk in parallel for zero-gap continuous audio
    let currentAudio: { audioBase64: string; mimeType: string; language: 'vi-VN' | 'en-US' } | null = firstAudio;
    for (let i = 0; i < chunks.length; i++) {
      if (this.sessionId !== session || !currentAudio) break;

      const nextPromise =
        i + 1 < chunks.length
          ? this.fetchTtsAudio(chunks[i + 1], targetLang, abortCtrl.signal)
          : Promise.resolve(null);

      const played = await this.playAudioBase64(currentAudio.audioBase64, currentAudio.mimeType, session);
      if (!played || this.sessionId !== session) return;

      if (i + 1 < chunks.length) {
        const nextAudio = await nextPromise;
        if (this.sessionId !== session) return;
        if (nextAudio) {
          currentAudio = nextAudio;
        } else {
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
