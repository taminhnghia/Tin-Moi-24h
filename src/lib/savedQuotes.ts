export type HighlightColor = 'amber' | 'emerald' | 'blue' | 'rose';

export interface SavedQuoteItem {
  id: string;
  articleId: string;
  articleTitle: string;
  articleCategory: string;
  articlePath: string;
  sourceName: string;
  text: string;
  color?: HighlightColor;
  note?: string;
  savedAt: string;
}

export const HIGHLIGHT_COLOR_META: Record<
  HighlightColor,
  { labelVi: string; labelEn: string; dotClass: string; bgClass: string; ringClass: string }
> = {
  amber: {
    labelVi: 'Vàng',
    labelEn: 'Amber',
    dotClass: 'bg-amber-400',
    bgClass: 'bg-amber-50/85 dark:bg-amber-950/25',
    ringClass: 'ring-amber-400/40',
  },
  emerald: {
    labelVi: 'Xanh lá',
    labelEn: 'Emerald',
    dotClass: 'bg-emerald-500',
    bgClass: 'bg-emerald-50/80 dark:bg-emerald-950/25',
    ringClass: 'ring-emerald-400/40',
  },
  blue: {
    labelVi: 'Xanh dương',
    labelEn: 'Blue',
    dotClass: 'bg-blue-500',
    bgClass: 'bg-blue-50/80 dark:bg-blue-950/25',
    ringClass: 'ring-blue-400/40',
  },
  rose: {
    labelVi: 'Hồng',
    labelEn: 'Rose',
    dotClass: 'bg-rose-500',
    bgClass: 'bg-rose-50/80 dark:bg-rose-950/25',
    ringClass: 'ring-rose-400/40',
  },
};

const SAVED_QUOTES_KEY = 'tm24_saved_quotes_v1';
const MAX_SAVED_QUOTES = 80;

export function loadSavedQuotes(): SavedQuoteItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_QUOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        if (!item || typeof item.id !== 'string') return null;
        const text =
          typeof item.text === 'string'
            ? item.text
            : typeof item.quoteText === 'string'
              ? item.quoteText
              : '';
        if (!text) return null;
        const color: HighlightColor =
          item.color === 'emerald' || item.color === 'blue' || item.color === 'rose'
            ? item.color
            : 'amber';
        return {
          id: item.id,
          articleId: String(item.articleId || ''),
          articleTitle: String(item.articleTitle || ''),
          articleCategory: String(item.articleCategory || 'thoi-su'),
          articlePath: String(item.articlePath || '/'),
          sourceName: String(item.sourceName || 'TinMới24'),
          text,
          color,
          note: typeof item.note === 'string' ? item.note : '',
          savedAt: String(item.savedAt || new Date().toISOString()),
        } as SavedQuoteItem;
      })
      .filter((item): item is SavedQuoteItem => Boolean(item));
  } catch {
    return [];
  }
}

function persistSavedQuotes(items: SavedQuoteItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SAVED_QUOTES_KEY, JSON.stringify(items.slice(0, MAX_SAVED_QUOTES)));
  } catch {
    // Ignore storage quota errors
  }
}

export function makeQuoteFingerprint(articleId: string, text: string): string {
  const clean = text.trim().slice(0, 64).toLowerCase().replace(/\s+/g, ' ');
  return `${articleId}::${clean}`;
}

export function toggleSavedQuote(
  item: Omit<SavedQuoteItem, 'id' | 'savedAt'>
): { quotes: SavedQuoteItem[]; added: boolean } {
  const current = loadSavedQuotes();
  const id = makeQuoteFingerprint(item.articleId, item.text);
  const existsIdx = current.findIndex((q) => q.id === id);
  if (existsIdx >= 0) {
    const next = current.filter((q) => q.id !== id);
    persistSavedQuotes(next);
    return { quotes: next, added: false };
  }
  const next: SavedQuoteItem[] = [
    {
      ...item,
      id,
      color: item.color || 'amber',
      note: item.note || '',
      text: item.text.trim().slice(0, 420),
      savedAt: new Date().toISOString(),
    },
    ...current,
  ].slice(0, MAX_SAVED_QUOTES);
  persistSavedQuotes(next);
  return { quotes: next, added: true };
}

export function upsertQuoteAnnotation(
  item: Omit<SavedQuoteItem, 'id' | 'savedAt'>,
  patch: { color?: HighlightColor; note?: string }
): SavedQuoteItem[] {
  const current = loadSavedQuotes();
  const id = makeQuoteFingerprint(item.articleId, item.text);
  const idx = current.findIndex((q) => q.id === id);
  let next: SavedQuoteItem[];
  if (idx >= 0) {
    next = [...current];
    next[idx] = {
      ...next[idx],
      ...(patch.color ? { color: patch.color } : {}),
      ...(typeof patch.note === 'string' ? { note: patch.note.slice(0, 500) } : {}),
    };
  } else {
    next = [
      {
        ...item,
        id,
        color: patch.color || 'amber',
        note: typeof patch.note === 'string' ? patch.note.slice(0, 500) : '',
        text: item.text.trim().slice(0, 420),
        savedAt: new Date().toISOString(),
      },
      ...current,
    ].slice(0, MAX_SAVED_QUOTES);
  }
  persistSavedQuotes(next);
  return next;
}

export function updateSavedQuoteById(
  id: string,
  patch: { color?: HighlightColor; note?: string }
): SavedQuoteItem[] {
  const next = loadSavedQuotes().map((q) =>
    q.id === id
      ? {
          ...q,
          ...(patch.color ? { color: patch.color } : {}),
          ...(typeof patch.note === 'string' ? { note: patch.note.slice(0, 500) } : {}),
        }
      : q
  );
  persistSavedQuotes(next);
  return next;
}

export function removeSavedQuote(id: string): SavedQuoteItem[] {
  const next = loadSavedQuotes().filter((q) => q.id !== id);
  persistSavedQuotes(next);
  return next;
}
