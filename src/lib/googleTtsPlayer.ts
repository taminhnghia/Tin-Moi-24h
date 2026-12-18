// Dual-Mode Vietnamese/English Natural Voice TTS Player
// 1) Studio 2-MC Mode (voiceGender: 'male' | 'female', preferStudio: true): True Male (Charon) & Female (Kore) neural voices with background prefetch
// 2) Turbo Article Mode (default): ~140ms Google Tiếng Việt / English MP3 with tiny Chunk 0 fast-start + parallel prefetch
// 3) Seamless Fallback: Browser SpeechSynthesis prioritizing Google / Neural Vietnamese Male & Female voices

const VIETNAMESE_DIACRITICS_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export type VoiceGender = 'female' | 'male';

export interface VoiceSpeakOptions {
  voiceGender?: VoiceGender;
  preferStudio?: boolean;
}

export function detectSpeechLanguage(text: string, preferredLang?: 'vi' | 'en'): 'vi-VN' | 'en-US' {
  if (VIETNAMESE_DIACRITICS_RE.test(text)) {
    return 'vi-VN';
  }
  return preferredLang === 'en' ? 'en-US' : 'vi-VN';
}

// Fast-start chunking: Chunk 0 is compact (~170 chars = 1-2 sentences) so audio starts quickly,
// while subsequent chunks prefetch seamlessly in parallel!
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
  targetLang: 'vi-VN' | 'en-US',
  voiceGender: VoiceGender = 'female'
): SpeechSynthesisVoice | null {
  const prefix = targetLang === 'vi-VN' ? 'vi' : 'en';
  const langMatches = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (langMatches.length === 0) return null;

  if (voiceGender === 'male') {
    const maleMatch = langMatches.find((v) =>
      /namminh|male|david|guy|mark|daniel|an\b|minh/i.test(v.name)
    );
    if (maleMatch) return maleMatch;
  } else {
    const femaleMatch = langMatches.find((v) =>
      /hoaimy|linh|female|jenny|aria|samantha|google tiếng việt/i.test(v.name)
    );
    if (femaleMatch) return femaleMatch;
  }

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

interface CachedTtsPayload {
  audioBase64: string;
  mimeType: string;
  language: 'vi-VN' | 'en-US';
  engine?: string;
  voiceGender?: VoiceGender;
}

// Client-side memory cache + in-flight request deduplication so prefetched Podcast turns play in 0ms!
const clientTtsCache = new Map<string, CachedTtsPayload>();
const inFlightTtsRequests = new Map<string, Promise<CachedTtsPayload | null>>();

function makeTtsCacheKey(
  text: string,
  lang: 'vi-VN' | 'en-US',
  voiceGender: VoiceGender,
  preferStudio: boolean
): string {
  return `${lang}:${voiceGender}:${preferStudio ? 'studio' : 'turbo'}:${text.length}:${text.slice(0, 64)}`;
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

  private async fetchTtsAudio(
    text: string,
    lang: 'vi-VN' | 'en-US',
    options: VoiceSpeakOptions = {},
    signal?: AbortSignal
  ): Promise<CachedTtsPayload | null> {
    const voiceGender: VoiceGender = options.voiceGender === 'male' ? 'male' : 'female';
    const preferStudio = Boolean(options.preferStudio) || voiceGender === 'male';
    const key = makeTtsCacheKey(text, lang, voiceGender, preferStudio);

    const cached = clientTtsCache.get(key);
    if (cached) return cached;

    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

    // Join existing in-flight prefetch request if one is already running!
    const existing = inFlightTtsRequests.get(key);
    if (existing) {
      return existing;
    }

    const requestPromise = (async (): Promise<CachedTtsPayload | null> => {
      const timeoutMs = preferStudio ? 8000 : 3500;
      const timeoutCtrl = new AbortController();
      const timer = setTimeout(() => timeoutCtrl.abort(), timeoutMs);
      const onParentAbort = () => timeoutCtrl.abort();
      signal?.addEventListener('abort', onParentAbort, { once: true });

      try {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, lang, voiceGender, preferStudio }),
          signal: timeoutCtrl.signal,
        });
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) return null;
        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          language?: 'vi-VN' | 'en-US';
          engine?: string;
          voiceGender?: VoiceGender;
        };
        if (!data.audioBase64) return null;
        const payload: CachedTtsPayload = {
          audioBase64: data.audioBase64,
          mimeType: data.mimeType || 'audio/mpeg',
          language: data.language || lang,
          engine: data.engine,
          voiceGender: data.voiceGender || voiceGender,
        };
        if (clientTtsCache.size >= 64) {
          const firstKey = clientTtsCache.keys().next().value;
          if (firstKey) clientTtsCache.delete(firstKey);
        }
        clientTtsCache.set(key, payload);
        return payload;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onParentAbort);
        inFlightTtsRequests.delete(key);
      }
    })();

    inFlightTtsRequests.set(key, requestPromise);
    return requestPromise;
  }

  /**
   * Warmly prefetches a short utterance (like a Podcast MC turn) into memory cache
   * without interrupting active audio playback.
   */
  async prefetch(
    text: string,
    preferredLang: 'vi' | 'en',
    options: VoiceSpeakOptions = {}
  ): Promise<boolean> {
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (!cleaned) return false;
    const targetLang = detectSpeechLanguage(cleaned, preferredLang);
    // Keep studio podcast turns in a single seamless audio clip up to 420 chars
    const chunks = options.preferStudio
      ? splitIntoFastStartChunks(cleaned, 420, 420)
      : splitIntoFastStartChunks(cleaned, 170, 520);
    if (chunks.length === 0) return false;
    const res = await this.fetchTtsAudio(chunks[0], targetLang, options);
    return Boolean(res);
  }

  private playAudioBase64(
    payload: CachedTtsPayload,
    session: number,
    requestedGender: VoiceGender
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (this.sessionId !== session) {
        resolve(false);
        return;
      }
      const audio = new Audio(`data:${payload.mimeType};base64,${payload.audioBase64}`);
      // If male voice was requested but server had to fall back to Google's single female voice,
      // gently deepen pitch so MC Nam remains audibly distinct from MC Nữ!
      const isFallbackFemaleForMale =
        requestedGender === 'male' && payload.engine === 'google-tts-free';
      if (isFallbackFemaleForMale) {
        const audioWithPitch = audio as HTMLAudioElement & {
          preservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
          mozPreservesPitch?: boolean;
        };
        audioWithPitch.preservesPitch = false;
        audioWithPitch.webkitPreservesPitch = false;
        audioWithPitch.mozPreservesPitch = false;
        audio.playbackRate = Math.max(0.84, Number((this.rate * 0.87).toFixed(2)));
      } else {
        audio.playbackRate = this.rate;
      }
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
    voiceGender: VoiceGender,
    callbacks?: VoicePlaybackCallbacks
  ): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      callbacks?.onStateChange?.('idle');
      return;
    }
    const voices = await getBrowserVoices();
    if (this.sessionId !== session) return;

    const chosenVoice = pickBestGoogleVoice(voices, targetLang, voiceGender);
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
        utter.pitch = voiceGender === 'male' ? 0.84 : 1.04;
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
    callbacks?: VoicePlaybackCallbacks,
    options: VoiceSpeakOptions = {}
  ): Promise<void> {
    this.stop();
    this.rate = rate;
    const session = this.sessionId;
    const abortCtrl = new AbortController();
    this.abortCtrl = abortCtrl;

    const voiceGender: VoiceGender = options.voiceGender === 'male' ? 'male' : 'female';
    const targetLang = detectSpeechLanguage(text, preferredLang);
    const chunks = options.preferStudio
      ? splitIntoFastStartChunks(text, 420, 420)
      : splitIntoFastStartChunks(text, 170, 520);
    if (chunks.length === 0) {
      callbacks?.onStateChange?.('idle');
      return;
    }

    callbacks?.onStateChange?.('loading');

    const firstAudio = await this.fetchTtsAudio(chunks[0], targetLang, options, abortCtrl.signal);
    if (this.sessionId !== session) return;

    if (!firstAudio) {
      await this.speakWithBrowserGoogleVoice(text, targetLang, session, voiceGender, callbacks);
      return;
    }

    callbacks?.onEngineResolved?.('google-gemini-tts', firstAudio.language);
    callbacks?.onStateChange?.('playing');

    let currentAudio: CachedTtsPayload | null = firstAudio;
    for (let i = 0; i < chunks.length; i++) {
      if (this.sessionId !== session || !currentAudio) break;

      const nextPromise =
        i + 1 < chunks.length
          ? this.fetchTtsAudio(chunks[i + 1], targetLang, options, abortCtrl.signal)
          : Promise.resolve(null);

      const played = await this.playAudioBase64(currentAudio, session, voiceGender);
      if (!played || this.sessionId !== session) return;

      if (i + 1 < chunks.length) {
        const nextAudio = await nextPromise;
        if (this.sessionId !== session) return;
        if (nextAudio) {
          currentAudio = nextAudio;
        } else {
          await this.speakWithBrowserGoogleVoice(
            chunks.slice(i + 1).join(' '),
            targetLang,
            session,
            voiceGender,
            callbacks
          );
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
