export interface SavedQuoteItem {
  id: string;
  articleId: string;
  articleTitle: string;
  articleCategory: string;
  articlePath: string;
  sourceName: string;
  text: string;
  savedAt: string;
}

const SAVED_QUOTES_KEY = 'tm24_saved_quotes_v1';
const MAX_SAVED_QUOTES = 60;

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
        return {
          id: item.id,
          articleId: String(item.articleId || ''),
          articleTitle: String(item.articleTitle || ''),
          articleCategory: String(item.articleCategory || 'thoi-su'),
          articlePath: String(item.articlePath || '/'),
          sourceName: String(item.sourceName || 'TinMới24'),
          text,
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
      text: item.text.trim().slice(0, 420),
      savedAt: new Date().toISOString(),
    },
    ...current,
  ].slice(0, MAX_SAVED_QUOTES);
  persistSavedQuotes(next);
  return { quotes: next, added: true };
}

export function removeSavedQuote(id: string): SavedQuoteItem[] {
  const next = loadSavedQuotes().filter((q) => q.id !== id);
  persistSavedQuotes(next);
  return next;
}
