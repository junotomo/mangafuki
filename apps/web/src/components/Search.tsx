'use client';

import { Button } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { TITLE_MAX } from '@/catalog/rules';
import { Link, usePathname } from '@/i18n/navigation';
import { ChapterLink } from '@/reading/ChapterLink';
import { Icon } from './Icon';
import styles from './Search.module.css';

interface Hit {
  id: string;
  title: string;
  originalTitle: string | null;
  /** `null` se ainda não há capítulo. */
  number: number | null;
}

/** Busca do topo. Mostra os mangás enquanto a pessoa digita. */
export function Search() {
  const t = useTranslations('Search');
  const tSeries = useTranslations('Series');
  const pathname = usePathname();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  /** `null` antes da primeira resposta. */
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [failed, setFailed] = useState(false);
  const wanted = text.trim();

  useEffect(() => {
    if (!wanted) {
      setHits(null);
      setFailed(false);
      return;
    }
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/busca?q=${encodeURIComponent(wanted)}`, { signal: request.signal });
        if (!response.ok) throw new Error(`Busca: ${response.status}`);
        setHits(await response.json());
        setFailed(false);
      } catch {
        // Uma busca trocada por outra mais nova não é uma falha.
        if (!request.signal.aborted) setFailed(true);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [wanted]);

  function clear() {
    setText('');
    setOpen(false);
  }
  // O topo continua montado de uma página para outra.
  useEffect(clear, [pathname]);

  const shown = open && wanted !== '' && (failed || hits !== null);
  return (
    <search
      className={styles.search}
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !shown) return;
        event.preventDefault();
        input.current?.focus();
        setOpen(false);
      }}
    >
      <Icon name="search" />
      <input
        ref={input}
        className="mf-Field-control"
        type="search"
        aria-label={t('label')}
        placeholder={t('label')}
        autoComplete="off"
        maxLength={TITLE_MAX}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
        }}
      />
      <p className={styles.status} role="status">
        {shown && !failed && t('count', { count: hits?.length ?? 0 })}
      </p>
      {shown && (
        // Um toque dentro do painel não tira o foco dele, senão ele fecharia antes do link abrir.
        <div className={styles.hits} tabIndex={-1}>
          {failed ? (
            <p role="alert">{t('failed')}</p>
          ) : hits?.length ? (
            <ul>
              {hits.map(({ id, title, originalTitle, number }) => (
                <li key={id}>
                  <Link
                    href={`/manga/${id}`}
                    // Quem já está neste mangá não troca de endereço.
                    onClick={() => pathname === `/manga/${id}` && clear()}
                  >
                    <img src={`/api/capas/${id}`} alt="" />
                    <span>
                      <strong>{title}</strong>
                      {originalTitle && <span lang="ja">{originalTitle}</span>}
                    </span>
                  </Link>
                  {number !== null && (
                    <Button asChild size="sm">
                      <ChapterLink series={id} number={number} aria-label={t('read', { title, number })}>
                        {tSeries('short', { number })}
                      </ChapterLink>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p aria-hidden="true">{t('count', { count: 0 })}</p>
          )}
        </div>
      )}
    </search>
  );
}
