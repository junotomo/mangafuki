import { notFound } from 'next/navigation';

/** Endereços desconhecidos mostram a página "não encontrada" no idioma da pessoa. */
export default function UnknownPage() {
  notFound();
}
