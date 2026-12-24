'use client';

import { SegmentedControl } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { filterQuery, type LibraryFilter, orders } from '@/catalog/library';
import { useRouter } from '@/i18n/navigation';
import styles from './library.module.css';

/** Os filtros ficam no endereço, então voltam junto com o botão de voltar do navegador. */
export function Filters({ filter, signedIn }: { filter: LibraryFilter; signedIn: boolean }) {
  const t = useTranslations('Library');
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(filter);

  const change = (next: Partial<LibraryFilter>) =>
    startTransition(() => {
      const changed = { ...shown, ...next };
      setShown(changed);
      router.replace({ pathname: '/biblioteca', query: filterQuery(changed) }, { scroll: false });
    });

  return (
    <div className={styles.filters}>
      {signedIn && (
        <SegmentedControl
          label={t('show')}
          value={shown.show}
          onValueChange={(show) => change({ show })}
          options={[
            { value: 'all', label: t('all') },
            { value: 'favorites', label: t('favorites') },
            { value: 'recent', label: t('recent') },
          ]}
        />
      )}
      <SegmentedControl
        label={t('language')}
        value={shown.language}
        onValueChange={(language) => change({ language })}
        options={[
          { value: 'any', label: t('any') },
          { value: 'en', label: 'English', lang: 'en' },
          { value: 'ja', label: t('onlyJapanese') },
        ]}
      />
      <label className={styles.order}>
        <span className={styles.muted}>{t('order')}</span>
        <select
          className={styles.select}
          value={shown.order}
          onChange={(event) => {
            const order = orders.find((item) => item === event.target.value);
            if (order) change({ order });
          }}
        >
          {orders.map((order) => (
            <option key={order} value={order}>
              {t(`orders.${order}`)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
