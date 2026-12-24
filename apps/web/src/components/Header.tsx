import { AddChaptersLink, HeaderAccount } from '@/auth/AccountActions';
import { Link } from '@/i18n/navigation';
import { NoticeBell } from '@/notices/NoticeBell';
import styles from './Header.module.css';
import { HeaderTools } from './HeaderTools';
import { Logo } from './Icon';
import { NavLinks } from './NavLinks';
import { Search } from './Search';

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
        <Search />
        <HeaderTools>
          <AddChaptersLink />
          <NoticeBell />
          <HeaderAccount />
        </HeaderTools>
      </div>
    </header>
  );
}
