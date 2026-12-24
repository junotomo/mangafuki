'use client';

import { useTranslations } from 'next-intl';
import { Comments } from './Comments';
import { useComments } from './useComments';

/** Comentários sobre o mangá inteiro, na página dele. */
export function SeriesComments({ series, google, className }: { series: string; google: boolean; className?: string }) {
  const t = useTranslations('Comments');
  const comments = useComments(series, null);
  return (
    <section className={className} aria-labelledby="comentarios">
      <h2 id="comentarios">{comments.page ? t('titleWithCount', { count: comments.page.count }) : t('title')}</h2>
      <Comments comments={comments} google={google} />
    </section>
  );
}
