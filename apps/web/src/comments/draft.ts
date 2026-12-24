interface Draft {
  text: string;
  spoiler: boolean;
}

const nameOf = (place: string) => `mf-comentario:${place}`;

/** Guarda nesta aba o comentário de quem ainda vai entrar na conta. */
export function keep(place: string, draft: Draft) {
  try {
    sessionStorage.setItem(nameOf(place), JSON.stringify(draft));
  } catch {
    // Sem armazenamento, o texto continua no campo enquanto a página estiver aberta.
  }
}

export function recall(place: string): Draft | null {
  try {
    const { text, spoiler } = JSON.parse(sessionStorage.getItem(nameOf(place)) ?? '{}');
    return typeof text === 'string' ? { text, spoiler: spoiler === true } : null;
  } catch {
    return null;
  }
}

export function forget(place: string) {
  try {
    sessionStorage.removeItem(nameOf(place));
  } catch {
    // Sem armazenamento, não há o que apagar.
  }
}
