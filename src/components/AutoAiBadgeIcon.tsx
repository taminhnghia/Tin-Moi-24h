import React from 'react';
import { Languages, Sparkles } from 'lucide-react';
import { Lang, NewsArticle } from '../types';

export function getAutoArticleKind(
  article: Pick<NewsArticle, 'id' | 'aiClassified' | 'tags'>
): 'auto_editorial' | 'auto_translated' | null {
  if (
    article.id.startsWith('auto-') ||
    (Array.isArray(article.tags) && article.tags.some((t) => /biên tập ai/i.test(t)))
  ) {
    return 'auto_editorial';
  }
  if (article.aiClassified) {
    return 'auto_translated';
  }
  return null;
}

interface AutoAiBadgeIconProps {
  article: Pick<NewsArticle, 'id' | 'aiClassified' | 'tags'>;
  lang: Lang;
  className?: string;
}

export const AutoAiBadgeIcon: React.FC<AutoAiBadgeIconProps> = ({
  article,
  lang,
  className = '',
}) => {
  const kind = getAutoArticleKind(article);
  if (!kind) return null;

  const title =
    kind === 'auto_editorial'
      ? lang === 'vi'
        ? 'Tin tự động biên tập lại từ nguồn báo (AI)'
        : 'Auto-synthesized newsroom article (AI)'
      : lang === 'vi'
        ? 'Tin tự động biên dịch song ngữ VI/EN (AI)'
        : 'Auto-translated bilingual article VI/EN (AI)';

  return (
    <span
      title={title}
      aria-label={title}
      className={`inline-flex items-center align-baseline mr-1.5 translate-y-[0.06em] text-[#B91C1C] dark:text-[#F87171] ${className}`}
    >
      {kind === 'auto_editorial' ? (
        <Sparkles className="w-[0.86em] h-[0.86em]" strokeWidth={2.2} />
      ) : (
        <Languages className="w-[0.88em] h-[0.88em]" strokeWidth={2.2} />
      )}
    </span>
  );
};
