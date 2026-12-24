'use client';

import { Button } from 'mangafuki-ds';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { authClient } from '@/auth/client';
import { Icon } from '@/components/Icon';
import { usePathname } from '@/i18n/navigation';
import { ChapterLink } from '@/reading/ChapterLink';
import styles from './notices.module.css';
import type { Notice, NoticeList } from './server';

/** Acima disto, o aviso mostra só o primeiro e o último número. */
const NUMBERS_MAX = 5;
const COUNT_MAX = 99;

/** Sino do topo, só para quem entrou. */
export function NoticeBell() {
  const { data } = authClient.useSession();
  return data ? <Bell key={data.user.id} /> : null;
}

function useNotices() {
  const [list, setList] = useState<NoticeList | null>(null);
  const [failed, setFailed] = useState(false);
  /** Uma resposta só vale se nada foi pedido depois dela. */
  const latest = useRef(0);

  const ask = useCallback(async (init?: RequestInit) => {
    const turn = ++latest.current;
    const answer: NoticeList | null = await fetch('/api/avisos', init)
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null);
    if (turn !== latest.current) return false;
    setFailed(!answer);
    if (answer) setList(answer);
    return answer !== null;
  }, []);

  return { list, failed, ask };
}

function Bell() {
  const t = useTranslations('Notices');
  const pathname = usePathname();
  const titleId = useId();
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const { list, failed, ask } = useNotices();
  const [open, setOpen] = useState(false);
  const fresh = list?.fresh ?? 0;

  // Confere os avisos em cada página e quando a pessoa volta para a aba.
  useEffect(() => {
    setOpen(false);
    void ask();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void ask();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [ask, pathname]);

  async function clear() {
    const until = list?.items[0]?.updatedAt;
    if (!until) return;
    const done = await ask({
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ until }),
    });
    // O botão some, então o foco vai para o painel.
    if (done) panel.current?.focus();
  }

  async function read(id: string) {
    // Termina de guardar mesmo com a troca de página.
    await fetch(`/api/avisos/${id}`, { method: 'POST', keepalive: true }).catch(() => null);
    void ask();
  }

  return (
    <div
      className={styles.bell}
      // O Safari não dá foco a um botão clicado. Sem isto, o painel não saberia quando fechar.
      tabIndex={-1}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        button.current?.focus();
        setOpen(false);
      }}
    >
      <Button
        ref={button}
        className={styles.button}
        aria-label={t('label', { count: fresh })}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => {
          if (!open) void ask();
          setOpen(!open);
        }}
      >
        <Icon name="bell" />
        {fresh > 0 && (
          <span className={styles.count} aria-hidden="true">
            {fresh > COUNT_MAX ? `${COUNT_MAX}+` : fresh}
          </span>
        )}
      </Button>
      {open && (
        // Um toque dentro do painel não tira o foco dele, senão ele fecharia antes do link abrir.
        <section className={styles.panel} id={panelId} aria-labelledby={titleId} tabIndex={-1} ref={panel}>
          <div className={styles.bar}>
            <h2 id={titleId}>{t('title')}</h2>
            {fresh > 0 && (
              <button type="button" className={styles.quiet} onClick={clear}>
                {t('markRead')}
              </button>
            )}
          </div>
          {failed && <p role="alert">{t('failed')}</p>}
          {list && list.items.length > 0 && (
            <ul>
              {list.items.map((notice) => (
                <li key={notice.id}>
                  <NoticeLink notice={notice} onOpen={() => void read(notice.id)} />
                </li>
              ))}
            </ul>
          )}
          {list?.items.length === 0 && <p>{t('none')}</p>}
          <p className={styles.muted}>{t('about')}</p>
        </section>
      )}
    </div>
  );
}

function NoticeLink({ notice, onOpen }: { notice: Notice; onOpen: () => void }) {
  const t = useTranslations('Notices');
  const tSeries = useTranslations('Series');
  const format = useFormatter();
  const { seriesId, title, chapters, fresh, updatedAt } = notice;
  const [first] = chapters;
  const last = chapters.at(-1);
  if (!first || !last) return null;

  function what(from: NonNullable<typeof first>, to: NonNullable<typeof last>) {
    if (chapters.length === 1) {
      return from.title
        ? tSeries('chapterWithTitle', { number: from.number, title: from.title })
        : tSeries('chapter', { number: from.number });
    }
    if (chapters.length > NUMBERS_MAX) {
      return t('range', { count: chapters.length, first: from.number, last: to.number });
    }
    const numbers = chapters.map(({ number }) => format.number(number, { useGrouping: false }));
    return t('chapters', { numbers: format.list(numbers, { type: 'conjunction' }) });
  }

  return (
    <ChapterLink
      series={seriesId}
      number={first.number}
      onClick={onOpen}
      // O botão do meio do mouse abre em outra aba.
      onAuxClick={(event) => event.button === 1 && onOpen()}
    >
      <img src={`/api/capas/${seriesId}`} alt="" />
      <span>
        <strong>{title}</strong> <span>{what(first, last)}</span>{' '}
        <span className={styles.muted}>{format.relativeTime(new Date(updatedAt), new Date())}</span>
      </span>
      {fresh && <span className={styles.fresh}>{t('fresh')}</span>}
    </ChapterLink>
  );
}
