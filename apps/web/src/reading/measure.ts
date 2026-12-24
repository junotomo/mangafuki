const START = 'mf-capitulo';
let measured = false;

/** Marca o começo da abertura de um capítulo dentro do site. */
export function markStart() {
  performance.clearMarks(START);
  performance.mark(START);
}

/** Envia quanto a primeira página demorou, sem dizer qual é a obra. */
export function sendFirstPageTime() {
  const mark = performance.getEntriesByName(START).at(-1);
  performance.clearMarks(START);
  const [document] = performance.getEntriesByType('navigation');
  // Sem marca, só há um começo conhecido quando o próprio endereço do capítulo foi carregado.
  const openedHere = !measured && document && new URL(document.name).pathname === location.pathname;
  measured = true;
  if (!mark && !openedHere) return;
  const firstPageMs = Math.round(performance.now() - (mark?.startTime ?? 0));
  navigator.sendBeacon('/api/medidas', JSON.stringify({ firstPageMs }));
}
