'use client';

import { Button, TextArea } from 'mangafuki-ds';
import { useFormatter, useTranslations } from 'next-intl';
import { type FormEvent, useRef, useState } from 'react';
import { EntryLink } from '@/auth/AccountActions';
import styles from './comments.module.css';
import { COMMENT_MAX, type CommentItem } from './rules';
import type { CommentsState, Problem } from './useComments';

function Item({ item, comments, onRemoved }: { item: CommentItem; comments: CommentsState; onRemoved: () => void }) {
  const t = useTranslations('Comments');
  const format = useFormatter();
  const [shown, setShown] = useState(!item.spoiler);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const text = useRef<HTMLParagraphElement>(null);
  const outcome = useRef<HTMLParagraphElement>(null);

  async function run(action: (id: string) => Promise<Problem | null>, done?: () => void) {
    if (busy) return;
    setBusy(true);
    const found = await action(item.id);
    setProblem(found);
    setBusy(false);
    if (!found) done?.();
  }

  return (
    <li tabIndex={-1}>
      <span className={styles.face} aria-hidden="true">
        {[...item.author][0]?.toUpperCase()}
      </span>
      <div>
        <p className={styles.who}>
          <strong>{item.author}</strong>
          <time className={styles.muted} dateTime={item.createdAt}>
            {format.relativeTime(new Date(item.createdAt), new Date())}
          </time>
        </p>
        {shown ? (
          <p className={styles.text} ref={text} tabIndex={-1}>
            {item.text}
          </p>
        ) : (
          <Button
            size="sm"
            onClick={() => {
              setShown(true);
              // O botão some, então o foco passa para o texto que apareceu no lugar.
              requestAnimationFrame(() => text.current?.focus());
            }}
          >
            {t('reveal')}
          </Button>
        )}
        {item.canDelete && (
          <button
            type="button"
            className={styles.quiet}
            aria-disabled={busy}
            onClick={() => run(comments.remove, onRemoved)}
          >
            {t('delete')}
          </button>
        )}
        {item.canReport && !item.reported && (
          <button
            type="button"
            className={styles.quiet}
            aria-disabled={busy}
            onClick={() => run(comments.report, () => outcome.current?.focus())}
          >
            {t('report')}
          </button>
        )}
        <p className={styles.muted} role="status" ref={outcome} tabIndex={-1}>
          {item.canReport && item.reported && t('reported')}
        </p>
        {problem && <p role="alert">{t(`problem.${problem}`)}</p>}
      </div>
    </li>
  );
}

/** Campo de escrever e lista. Quem não entrou vê o convite no lugar do campo. */
export function Comments({ comments }: { comments: CommentsState }) {
  const t = useTranslations('Comments');
  const auth = useTranslations('Auth');
  const { page, failed, signedIn } = comments;
  const [text, setText] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [moreProblem, setMoreProblem] = useState<Problem | null>(null);
  const list = useRef<HTMLUListElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const found = await comments.send(text, spoiler);
    setProblem(found);
    setBusy(false);
    // Uma recusa mantém o texto no campo.
    if (found) return;
    setText('');
    setSpoiler(false);
  }

  async function loadMore() {
    if (busy) return;
    setBusy(true);
    const last = list.current?.lastElementChild;
    const found = await comments.loadMore();
    setMoreProblem(found);
    setBusy(false);
    // O botão pode sumir, então o foco vai para o primeiro comentário que chegou.
    if (!found) requestAnimationFrame(() => (last?.nextElementSibling as HTMLElement | null)?.focus());
  }

  return (
    <div className={styles.comments}>
      {signedIn === false && (
        <div className={styles.invite}>
          <p>{t('invite')}</p>
          <div className={styles.actions}>
            <EntryLink to="/entrar" variant="primary">
              {auth('signIn')}
            </EntryLink>
            <EntryLink to="/criar-conta">{auth('signUp')}</EntryLink>
          </div>
        </div>
      )}
      {signedIn && (
        <form className={styles.form} onSubmit={submit}>
          <TextArea
            label={t('write')}
            rows={3}
            maxLength={COMMENT_MAX}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <div className={styles.bar}>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={spoiler}
                onChange={(event) => setSpoiler(event.target.checked)}
              />
              {t('spoiler')}
            </label>
            <Button type="submit" variant="primary" aria-disabled={busy}>
              {t('send')}
            </Button>
          </div>
        </form>
      )}
      {problem && (
        <p className={styles.failure} role="alert">
          {t(`problem.${problem}`)}
        </p>
      )}
      {failed && (
        <div className={styles.invite}>
          <p role="alert">{t('notLoaded')}</p>
          <Button onClick={comments.retry}>{t('retry')}</Button>
        </div>
      )}
      {page?.items.length === 0 && !page.more && <p className={styles.muted}>{t('none')}</p>}
      <ul className={styles.list} ref={list} tabIndex={-1} aria-label={t('title')}>
        {page?.items.map((item) => (
          <Item key={item.id} item={item} comments={comments} onRemoved={() => list.current?.focus()} />
        ))}
      </ul>
      {moreProblem && (
        <p className={styles.failure} role="alert">
          {t(`problem.${moreProblem}`)}
        </p>
      )}
      {page?.more && (
        <Button aria-disabled={busy} onClick={loadMore}>
          {t('more')}
        </Button>
      )}
    </div>
  );
}
