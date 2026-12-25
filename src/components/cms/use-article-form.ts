import { useState } from 'react';

import type { Article, ArticleKind, Content, Figure, Term } from '@/lib/types';

import { toForm, type ArticleForm } from './article-rules';

/** What is being typed about an article, beside the linked items themselves. `onEdit` runs after every change. */
export function useArticleForm(article: Article | null, kind: ArticleKind | undefined, onEdit: () => void) {
  const [base, setBase] = useState(() => toForm(article, kind));
  const [form, setForm] = useState(base);
  const [writer, setWriter] = useState(article?.writer ?? null);
  const [video, setVideo] = useState<Content | null>(article?.video ?? null);
  const [terms, setTerms] = useState<Term[]>(article?.terms ?? []);
  const [figures, setFigures] = useState<Figure[]>(article?.figures ?? []);

  function set(change: Partial<ArticleForm>) {
    setForm((f) => ({ ...f, ...change }));
    onEdit();
  }

  return {
    form,
    set,
    dirty: JSON.stringify(form) !== JSON.stringify(base),
    /** As last saved, for its name before the list of writers has arrived. */
    writer,
    video,
    terms,
    figures,
    picks: {
      onVideo: (item: Content | null) => {
        setVideo(item);
        set({ videoId: item?.id ?? null });
      },
      onTerms: (list: Term[]) => {
        setTerms(list);
        set({ termIds: list.map((t) => t.id) });
      },
      onFigures: (list: Figure[]) => {
        setFigures(list);
        set({ figureIds: list.map((f) => f.id) });
      },
    },
    /** After saving: what the server has now is what later changes are compared with. */
    reset: (saved: Article) => {
      const next = toForm(saved);
      setBase(next);
      setForm(next);
      setWriter(saved.writer);
    },
  };
}
export type ArticleControl = ReturnType<typeof useArticleForm>;
