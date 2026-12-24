'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { authClient } from '@/auth/client';
import type { CommentItem, CommentPage, CommentProblem } from './rules';

/** `failed` é uma falha de rede ou do servidor. */
export type Problem = CommentProblem | 'failed';

type Answer<T> = { ok: true; data: T } | { ok: false; problem: Problem };

async function ask<T>(path: string, init?: RequestInit): Promise<Answer<T>> {
  try {
    const response = await fetch(`/api/comentarios${path}`, init);
    const data = await response.json();
    return response.ok ? { ok: true, data } : { ok: false, problem: data?.problem ?? 'failed' };
  } catch {
    return { ok: false, problem: 'failed' };
  }
}

/** Comentários de um mangá, ou de um capítulo quando há `number`. */
export function useComments(series: string, number: number | null) {
  const { data: session, isPending } = authClient.useSession();
  // Para um visitante, a sessão volta a ficar pendente cada vez que a aba ganha foco. Vale a última resposta.
  const [userId, setUserId] = useState<string | null | undefined>();
  const answered = isPending ? undefined : (session?.user.id ?? null);
  useEffect(() => {
    if (answered !== undefined) setUserId(answered);
  }, [answered]);
  const [page, setPage] = useState<CommentPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  /** Muda quando a lista recomeça, para uma parte pedida antes não entrar nela. */
  const generation = useRef(0);

  const pathTo = useCallback(
    (before?: string) => {
      const query = new URLSearchParams({ manga: series });
      if (number !== null) query.set('capitulo', String(number));
      if (before) query.set('antes', before);
      return `?${query}`;
    },
    [series, number],
  );

  // O que a pessoa pode apagar e denunciar muda quando ela entra ou sai.
  useEffect(() => {
    if (userId === undefined) return;
    generation.current += 1;
    let current = true;
    void ask<CommentPage>(pathTo()).then((answer) => {
      if (!current) return;
      setFailed(!answer.ok);
      if (answer.ok) setPage(answer.data);
    });
    return () => {
      current = false;
    };
  }, [pathTo, userId, attempt]);

  const change = (id: string, next: Partial<CommentItem>) =>
    setPage(
      (now) => now && { ...now, items: now.items.map((item) => (item.id === id ? { ...item, ...next } : item)) },
    );

  return {
    /** Identifica o mangá ou o capítulo. */
    place: `${series}/${number ?? ''}`,
    page,
    failed,
    retry: () => setAttempt((now) => now + 1),
    /** `null` enquanto não se sabe se há uma conta aberta. */
    signedIn: userId === undefined ? null : userId !== null,

    async loadMore(): Promise<Problem | null> {
      const started = generation.current;
      const answer = await ask<CommentPage>(pathTo(page?.items.at(-1)?.id));
      if (started !== generation.current) return null;
      if (!answer.ok) return answer.problem;
      setPage((now) => {
        const known = new Set(now?.items.map(({ id }) => id));
        const fresh = answer.data.items.filter(({ id }) => !known.has(id));
        return { ...answer.data, items: [...(now?.items ?? []), ...fresh] };
      });
      return null;
    },

    async send(text: string, spoiler: boolean): Promise<Problem | null> {
      const answer = await ask<CommentItem>('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ series, number, text, spoiler }),
      });
      if (!answer.ok) return answer.problem;
      setPage((now) => ({
        count: (now?.count ?? 0) + 1,
        items: [answer.data, ...(now?.items ?? [])],
        more: now?.more ?? false,
      }));
      return null;
    },

    async remove(id: string): Promise<Problem | null> {
      const answer = await ask(`/${id}`, { method: 'DELETE' });
      // Se já não existe, também sai da tela.
      if (!answer.ok && answer.problem !== 'missing') return answer.problem;
      setPage(
        (now) => now && { ...now, count: now.count - 1, items: now.items.filter((item) => item.id !== id) },
      );
      return null;
    },

    async report(id: string): Promise<Problem | null> {
      const answer = await ask(`/${id}/denuncia`, { method: 'POST' });
      if (!answer.ok) return answer.problem;
      change(id, { reported: true });
      return null;
    },
  };
}

export type CommentsState = ReturnType<typeof useComments>;
