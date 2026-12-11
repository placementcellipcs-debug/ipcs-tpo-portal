import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, List, X } from '@phosphor-icons/react';
import ipcsLogo from '../../assets/brand/ipcs-logo.png';

const links = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
  { label: 'Corporate Training', to: '/corporate-training' },
  { label: 'Placements', to: '/placements' },
  { label: 'Updates', to: '/updates' },
];

export default function PublicSiteHeader() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    delete document.documentElement.dataset.ipcsTheme;
    document.body.style.backgroundColor = '';
    try { localStorage.removeItem('ipcs-public-theme'); } catch { /* Ignore an unavailable storage API. */ }
  }, []);

  return (
    <header className="portal-header">
      <Link className="portal-brand" to="/" aria-label="IPCS Global home" onClick={() => setMenuOpen(false)}>
        <img src={ipcsLogo} alt="IPCS Global" />
      </Link>
      <button className="portal-menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)}>
        {menuOpen ? <X size={20} /> : <List size={21} />}
      </button>
      <nav className={`portal-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
        {links.map(link => {
          const active = link.to === '/' ? pathname === '/' : pathname === link.to || (link.to === '/placements' && pathname.startsWith('/placements')) || (link.to === '/hiring' && (pathname.startsWith('/hiring') || pathname.startsWith('/partners') || pathname.startsWith('/openings')));
          const className = `portal-nav-link${active ? ' active' : ''}`;
          return <Link key={link.label} className={className} to={link.to} aria-current={active ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{link.label}</Link>;
        })}
        <Link className="portal-hire-link" to="/placements#hire-from-us" onClick={() => setMenuOpen(false)}>Hire from us <ArrowUpRight size={16} /></Link>
      </nav>
      <div className="portal-header-actions">
        <Link className="portal-hire-link" to="/college" onClick={() => setMenuOpen(false)}>College Student Registration <ArrowUpRight size={16} /></Link>
        <Link className="portal-login-button" to="/login" onClick={() => setMenuOpen(false)}>Employee Login <ArrowRight size={17} weight="bold" /></Link>
      </div>
    </header>
  );
}
