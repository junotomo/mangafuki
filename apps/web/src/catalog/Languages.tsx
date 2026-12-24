import styles from './catalog.module.css';
import type { PageLanguage } from './rules';

/** Selos dos idiomas em que há páginas. São os únicos selos de um mangá. */
export function Languages({ languages }: { languages: readonly PageLanguage[] }) {
  return (
    <span className={styles.tags}>
      {languages.includes('en') && (
        <span className={`${styles.tag} ${styles.english}`} lang="en">
          English
        </span>
      )}
      {languages.includes('ja') && (
        <span className={styles.tag} lang="en">
          Japanese
        </span>
      )}
    </span>
  );
}

export const allLanguages = (chapters: readonly { languages: readonly PageLanguage[] }[]) => [
  ...new Set(chapters.flatMap(({ languages }) => languages)),
];
