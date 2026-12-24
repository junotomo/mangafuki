import { Link } from '@/i18n/routing';
import styles from './Header.module.css';
import { HeaderTools } from './HeaderTools';
import { Logo } from './Icon';
import { NavLinks } from './NavLinks';

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.row}>
        <Link className={styles.brand} href="/">
          <Logo />
          MangaFuki
        </Link>
        <NavLinks className={styles.menu} />
        <HeaderTools />
      </div>
    </header>
  );
}
