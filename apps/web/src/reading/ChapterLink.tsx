'use client';

import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';
import { markStart } from './measure';

type Props = Omit<ComponentProps<typeof Link>, 'href' | 'onClick'> & { series: string; number: number };

/** Link que abre um capítulo. Todos passam por aqui, para a medida de tempo ter um começo. */
export function ChapterLink({ series, number, ...props }: Props) {
  return (
    <Link
      {...props}
      href={`/manga/${series}/${number}`}
      onClick={(event) => {
        // Em outra aba, a contagem começa sozinha.
        if (!event.ctrlKey && !event.metaKey && !event.shiftKey) markStart();
      }}
    />
  );
}
