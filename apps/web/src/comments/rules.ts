export const COMMENT_MAX = 2000;
export const COMMENTS_PER_MINUTE = 5;
export const COMMENTS_PER_PAGE = 20;

/** Motivos para recusar uma ação. O site mostra um texto para cada um. */
export const commentProblems = ['signIn', 'empty', 'tooLong', 'tooMany', 'missing', 'forbidden'] as const;
export type CommentProblem = (typeof commentProblems)[number];

export interface CommentItem {
  id: string;
  author: string;
  text: string;
  spoiler: boolean;
  /** Data no formato ISO. */
  createdAt: string;
  /** Quem está vendo pode apagar. */
  canDelete: boolean;
  /** Quem está vendo pode denunciar. */
  canReport: boolean;
  /** Quem está vendo já denunciou. */
  reported: boolean;
}

export interface CommentPage {
  count: number;
  items: CommentItem[];
  /** Há comentários mais antigos. */
  more: boolean;
}

/** Guarda só texto: tira os caracteres de controle e o espaço das pontas, e mantém as quebras de linha. */
export const cleanText = (text: string) =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .trim();

export function textProblem(text: string): CommentProblem | null {
  if (!/[^\s\u200b-\u200f\u2060\ufeff]/.test(text)) return 'empty';
  return text.length > COMMENT_MAX ? 'tooLong' : null;
}
