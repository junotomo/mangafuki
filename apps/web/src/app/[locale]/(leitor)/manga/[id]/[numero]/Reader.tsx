'use client';

import { Button, SegmentedControl } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { PageImage } from '@/catalog/queries';
import { type PageLanguage, pageLanguages } from '@/catalog/rules';
import { Comments } from '@/comments/Comments';
import { useComments } from '@/comments/useComments';
import { Icon } from '@/components/Icon';
import { Link, useRouter } from '@/i18n/navigation';
import { changePreferences, usePreferences } from '@/preferences/client';
import { ChapterLink } from '@/reading/ChapterLink';
import {
  LANGUAGE_COOKIE,
  MODE_COOKIE,
  type ReadingMode,
  remember,
  rememberedLanguage,
  rememberedMode,
} from '@/reading/choices';
import { markStart, sendFirstPageTime } from '@/reading/measure';
import { themeActions, useTheme } from '@/theme/ThemeProvider';
import { PageSheet } from './PageSheet';
import styles from './reader.module.css';

const names: Record<PageLanguage, string> = { ja: 'Japanese', en: 'English' };

interface Props {
  series: { id: string; title: string; leftToRight: boolean };
  /** Do mais novo para o mais antigo. */
  chapters: { number: number; title: string | null }[];
  /** Posição do capítulo aberto em `chapters`. */
  index: number;
  pages: Partial<Record<PageLanguage, PageImage[]>>;
  preferred: PageLanguage;
  initialMode: ReadingMode;
  /** Mostra o Google na janela de entrar. */
  google: boolean;
}

export function Reader({ series, chapters, index, pages, preferred, initialMode, google }: Props) {
  const t = useTranslations('Reader');
  const tSeries = useTranslations('Series');
  const nav = useTranslations('Nav');
  const tComments = useTranslations('Comments');
  const router = useRouter();
  const { theme } = useTheme();
  const available = pageLanguages.filter((language) => pages[language]);
  const [language, setLanguage] = useState(
    () => available.find((item) => item === preferred) ?? available[0] ?? 'ja',
  );
  const [mode, setMode] = useState(initialMode);
  /** Começa em 0. Igual a `total`, é o fim do capítulo. */
  const [current, setCurrent] = useState(0);
  const [talking, setTalking] = useState(false);
  /** Depois de aberto, o painel só fica escondido, para não perder um comentário pela metade. */
  const [talked, setTalked] = useState(false);
  if (talking && !talked) setTalked(true);
  const stage = useRef<HTMLElement>(null);
  const panel = useRef<HTMLElement>(null);
  const measured = useRef(false);

  // O botão de voltar do navegador traz a página como estava, e a conta pode responder depois dela.
  const saved = usePreferences().preferences?.readingLanguage;
  useEffect(() => {
    const wanted = rememberedLanguage();
    if (wanted && pages[wanted]) setLanguage(wanted);
  }, [saved, pages]);
  useEffect(() => setMode(rememberedMode()), []);

  const number = chapters[index]?.number ?? 0;
  const comments = useComments(series.id, number);
  useEffect(() => {
    // Guardar aqui, e não ao montar a página no servidor, evita contar um link só carregado antes da hora.
    fetch('/api/leituras', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ series: series.id, number }),
      keepalive: true,
    })
      .then(({ status }) => {
        // O botão de voltar mostraria o Início e o mangá como estavam antes desta leitura.
        if (status === 201) router.refresh();
      })
      .catch(() => {
        // Sem rede, a leitura continua e só o histórico deixa de mudar.
      });
  }, [series.id, number, router]);

  useEffect(() => {
    // Só a área das páginas rola, então as teclas de rolagem precisam do foco nela.
    if (mode === 'scroll' && document.activeElement === document.body) {
      stage.current?.focus({ preventScroll: true });
    }
  }, [mode]);

  const sheets = pages[language] ?? [];
  const total = sheets.length;
  const at = Math.min(current, total);
  const ended = at === total;
  const chapter = chapters[index];
  const next = chapters[index - 1];
  const base = `/manga/${series.id}`;
  // No mangá, a página seguinte fica à esquerda. No quadrinho ocidental, à direita.
  const { leftToRight } = series;
  const nextSide = leftToRight ? styles.right : styles.left;
  const previousSide = leftToRight ? styles.left : styles.right;
  const nextIcon = leftToRight ? 'forward' : 'back';
  const previousIcon = leftToRight ? 'back' : 'forward';
  const chapterName = ({ number, title }: { number: number; title: string | null }) =>
    title ? tSeries('shortWithTitle', { number, title }) : tSeries('short', { number });

  const goTo = (page: number) => {
    setCurrent(Math.max(0, Math.min(total, page)));
    stage.current?.scrollTo(0, 0);
  };

  useEffect(() => {
    if (mode !== 'page') return;
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      // Nesses controles, as setas já têm outra função.
      if ((event.target as Element).closest?.('select, input, textarea, aside, dialog, [role="radio"]')) return;
      if (event.key === (leftToRight ? 'ArrowRight' : 'ArrowLeft')) goTo(at + 1);
      else if (event.key === (leftToRight ? 'ArrowLeft' : 'ArrowRight')) goTo(at - 1);
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Carrega a página seguinte antes da hora.
  const following = mode === 'page' ? sheets[at + 1]?.id : undefined;
  useEffect(() => {
    if (following) new Image().src = `/api/paginas/${following}`;
  }, [following]);

  function measure() {
    if (measured.current) return;
    measured.current = true;
    sendFirstPageTime();
  }

  const alt = (page: number) => t('alt', { page: page + 1, total });
  const sheet = sheets[at];

  const ending = (
    <section className={styles.notice}>
      <p>{t('ended', { number })}</p>
      {next ? (
        <>
          <h2>{t('upNext', { title: next.title ?? tSeries('chapter', { number: next.number }) })}</h2>
          <Button asChild variant="primary">
            <ChapterLink series={series.id} number={next.number}>
              {t('readNext', { number: next.number })}
            </ChapterLink>
          </Button>
        </>
      ) : (
        <h2>{t('last')}</h2>
      )}
      <Button
        onClick={() => {
          setTalking(true);
          // No celular, o painel abre embaixo e longe deste botão.
          requestAnimationFrame(() => panel.current?.focus());
        }}
      >
        {t('comment', { number })}
      </Button>
      <Link href={base}>{t('allChapters')}</Link>
    </section>
  );

  return (
    <div className={styles.reader}>
      <header className={styles.top}>
        <div className={styles.group}>
          <Button asChild className={styles.square}>
            <Link href={base} aria-label={t('back')}>
              <Icon name="back" />
            </Link>
          </Button>
          <h1 className={styles.name}>{series.title}</h1>
          <select
            className={styles.select}
            aria-label={t('chapter')}
            value={chapter?.number}
            onChange={(event) => {
              markStart();
              router.push(`${base}/${event.target.value}`);
            }}
          >
            {chapters.toReversed().map((item) => (
              <option key={item.number} value={item.number}>
                {chapterName(item)}
              </option>
            ))}
          </select>
          {next && (
            <Button asChild className={styles.square}>
              <ChapterLink series={series.id} number={next.number} aria-label={t('nextChapter')}>
                <Icon name="skip" />
              </ChapterLink>
            </Button>
          )}
        </div>
        <SegmentedControl
          label={t('language')}
          value={language}
          onValueChange={(value) => {
            setLanguage(value);
            remember(LANGUAGE_COOKIE, value);
            changePreferences({ readingLanguage: value });
          }}
          options={available.map((value) => ({ value, label: names[value], lang: 'en' }))}
        />
        <div className={styles.group}>
          <SegmentedControl
            label={t('mode')}
            value={mode}
            onValueChange={(value) => {
              setMode(value);
              remember(MODE_COOKIE, value);
              // A rolagem mostra o capítulo inteiro, então o fim não é uma página.
              if (ended) setCurrent(total - 1);
            }}
            options={[
              { value: 'page', label: t('page') },
              { value: 'scroll', label: t('scroll') },
            ]}
          />
          <Button
            className={styles.talk}
            aria-expanded={talking}
            aria-controls={talking ? 'comentarios' : undefined}
            onClick={() => setTalking(!talking)}
          >
            <Icon name="comment" />
            <span aria-hidden="true">{comments.page?.count}</span>
            <span className={styles.srOnly}>
              {tComments('titleWithCount', { count: comments.page?.count ?? 0 })}
            </span>
          </Button>
          <Button
            className={`${styles.square} ${styles.theme}`}
            aria-label={nav('theme')}
            onClick={() => themeActions.setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            <Icon name="theme" />
          </Button>
        </div>
      </header>

      <div className={styles.middle}>
        {mode === 'scroll' ? (
          // Sem `tabIndex`, a área que rola não recebe as setas do teclado.
          <main className={`${styles.stage} ${styles.scroll}`} id="conteudo" tabIndex={0} ref={stage}>
            {sheets.map((page, position) => (
              <PageSheet
                key={page.id}
                page={page}
                alt={alt(position)}
                lazy={position > 1}
                onLoad={position === 0 ? measure : undefined}
              />
            ))}
            {ending}
          </main>
        ) : (
          <main className={styles.stage} id="conteudo" tabIndex={-1} ref={stage}>
            {sheet ? <PageSheet key={sheet.id} page={sheet} alt={alt(at)} onLoad={measure} /> : ending}
            {!ended && (
              <button
                type="button"
                className={`${styles.turn} ${nextSide}`}
                aria-label={t('nextPage')}
                onClick={() => goTo(at + 1)}
              >
                <Icon name={nextIcon} />
              </button>
            )}
            {at > 0 && !ended && (
              <button
                type="button"
                className={`${styles.turn} ${previousSide}`}
                aria-label={t('previousPage')}
                onClick={() => goTo(at - 1)}
              >
                <Icon name={previousIcon} />
              </button>
            )}
          </main>
        )}
        {talked && (
          <aside
            hidden={!talking}
            className={styles.panel}
            id="comentarios"
            aria-labelledby="comentarios-titulo"
            tabIndex={-1}
            ref={panel}
          >
            <h2 id="comentarios-titulo">{tComments('ofChapter', { number })}</h2>
            <Comments comments={comments} google={google} />
          </aside>
        )}
      </div>
      {mode === 'page' && (
        <footer className={`${styles.bottom} ${leftToRight ? styles.leftToRight : ''}`}>
          <Button aria-disabled={ended} onClick={() => goTo(at + 1)}>
            {!leftToRight && <Icon name={nextIcon} />}
            {t('next')}
            {leftToRight && <Icon name={nextIcon} />}
          </Button>
          <input
            className={styles.slider}
            type="range"
            dir={leftToRight ? 'ltr' : 'rtl'}
            min={1}
            // A posição depois da última página é o fim do capítulo.
            max={total + 1}
            value={at + 1}
            aria-label={t('jump')}
            aria-valuetext={ended ? t('end') : alt(at)}
            onChange={(event) => goTo(Number(event.target.value) - 1)}
          />
          <span className={styles.count} role="status">
            {ended ? t('end') : `${at + 1} / ${total}`}
          </span>
          <Button aria-disabled={at === 0} onClick={() => goTo(at - 1)}>
            {leftToRight && <Icon name={previousIcon} />}
            {t('previous')}
            {!leftToRight && <Icon name={previousIcon} />}
          </Button>
        </footer>
      )}
    </div>
  );
}
