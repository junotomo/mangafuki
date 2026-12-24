'use client';

import { Button, TextArea } from 'mangafuki-ds';
import { useFormatter, useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { AuthDialog } from '@/auth/AuthDialog';
import { useRouter } from '@/i18n/navigation';
import styles from './comments.module.css';
import { forget, keep, recall } from './draft';
import { cleanText, COMMENT_MAX, type CommentItem, textProblem } from './rules';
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

/** Campo de escrever e lista. Quem não entrou só precisa da conta na hora de enviar. */
export function Comments({ comments, google }: { comments: CommentsState; google: boolean }) {
  const t = useTranslations('Comments');
  const router = useRouter();
  const { page, failed, signedIn } = comments;
  const [text, setText] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [moreProblem, setMoreProblem] = useState<Problem | null>(null);
  const list = useRef<HTMLUListElement>(null);

  // Quem precisou sair da página para entrar encontra o que tinha escrito.
  useEffect(() => {
    const draft = recall(comments.place);
    if (!draft) return;
    forget(comments.place);
    setText(draft.text);
    setSpoiler(draft.spoiler);
  }, [comments.place]);

  async function publish(entered = false) {
    setBusy(true);
    const found = await comments.send(text, spoiler);
    setBusy(false);
    // Uma sessão encerrada em outra aba também cai aqui.
    if (found === 'signIn' && !entered) {
      ask();
      return;
    }
    setProblem(found);
    // Uma recusa mantém o texto no campo.
    if (found) return;
    forget(comments.place);
    setText('');
    setSpoiler(false);
    // A lista pedida quando a conta abriu pode ter saído antes deste comentário.
    if (entered) comments.retry();
  }

  function ask() {
    setProblem(null);
    keep(comments.place, { text, spoiler });
    setAsking(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const wrong = textProblem(cleanText(text));
    if (wrong) setProblem(wrong);
    else if (signedIn === false) ask();
    else void publish();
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
      {asking && (
        <AuthDialog
          reason={t('invite')}
          google={google}
          onClose={() => {
            setAsking(false);
            forget(comments.place);
          }}
          onDone={() => {
            setAsking(false);
            void publish(true);
            // A página também mostra o que é de quem entrou, como os favoritos.
            router.refresh();
          }}
        />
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
