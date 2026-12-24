'use client';

import { useTranslations } from 'next-intl';
import { RemoveButton } from '@/catalog/RemoveButton';
import { useRouter } from '@/i18n/navigation';

export function RemoveSeries({ id, title }: { id: string; title: string }) {
  const t = useTranslations('Remove');
  const router = useRouter();
  return (
    <RemoveButton
      label={t('series')}
      question={t('seriesQuestion', { title })}
      explanation={t('seriesExplanation')}
      path={`/api/mangas/${id}`}
      onRemoved={() => {
        router.replace('/biblioteca');
        // As listas guardadas pelo navegador ainda têm este mangá.
        router.refresh();
      }}
    />
  );
}
