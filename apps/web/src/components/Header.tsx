import { AddChaptersLink, HeaderAccount } from '@/auth/AccountActions';
import { Link } from '@/i18n/navigation';
import styles from './Header.module.css';
import { HeaderTools } from './HeaderTools';
import { Logo } from './Icon';
import { NavLinks } from './NavLinks';

export function Brand() {
  return (
    <Link className={styles.brand} href="/">
      <Logo />
      MangaFuki
    </Link>
  );
}

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.row}>
        <Brand />
        <NavLinks className={styles.menu} />
        <HeaderTools>
          <AddChaptersLink />
          <HeaderAccount />
        </HeaderTools>
      </div>
    </header>
  );
}
