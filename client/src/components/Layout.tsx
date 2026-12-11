import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';

export function Layout() {
  const { session, signOut } = useAuth();

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label="Blood Donor Connect home">
          <span className="brand-mark" aria-hidden="true">+</span>
          <span>Blood Donor <strong>Connect</strong></span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/">Find donors</NavLink>
          {session ? (
            <>
              <NavLink to="/dashboard">My profile</NavLink>
              <button className="nav-button" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Sign in</NavLink>
              <Link className="nav-cta" to="/register">Become a donor</Link>
            </>
          )}
        </nav>
      </header>
      <main className="main-content"><Outlet /></main>
      <footer className="site-footer">
        <p>Every donation can make a difference.</p>
        <span>Blood Donor Connect · Connecting communities with care</span>
      </footer>
    </div>
  );
}
