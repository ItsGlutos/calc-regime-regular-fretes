import { LINKS } from '../data/site';

const NAV = [
  { href: '#conta', label: 'A conta' },
  { href: '#mecanismo', label: 'Mecanismo' },
  { href: '#horizonte', label: 'Horizonte' },
  { href: '#prova', label: 'Prova' }
];

export default function Header() {
  return (
    <header className="topbar">
      <div className="shell topbar__inner">
        <a className="brand" href="#top" aria-label="Frete Líquido, início">
          <svg className="brand__mark" viewBox="0 0 32 32" width="22" height="22" aria-hidden="true">
            <path
              d="M13 7H8v18h5M19 7h5v18h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="square"
            />
            <circle cx="16" cy="16" r="2.3" className="brand__mark-dot" />
          </svg>
          <span className="brand__name">
            Frete Líquido<span className="brand__dot">.</span>
          </span>
        </a>

        <nav className="topbar__nav" aria-label="Seções da página">
          {NAV.map(item => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <a className="topbar__cta" href={LINKS.linkedin} target="_blank" rel="noreferrer">
          Falar com o time
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path d="M3 13 13 3M6 3h7v7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
          </svg>
        </a>
      </div>
    </header>
  );
}
