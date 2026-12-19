import { brand, logoFiles } from '@trendly/brand';
import logoUrl from '@trendly/brand/assets/logo-horizontal.png';
import { staffRoleNames } from '@trendly/shared';
import { useRef, useState } from 'react';
import { NavLink } from 'react-router';
import type { Section } from './sections';
import { useStaff } from './session';

/** The menu on the left. On narrow screens it is a bar on top, and a button opens the list. */
export function SideMenu({ sections, onSignOut }: { sections: Section[]; onSignOut: () => void }) {
  const { me } = useStaff();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <header
      className={open ? 'side open' : 'side'}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        setOpen(false);
        menuButton.current?.focus();
      }}
    >
      <div className="side-top">
        {brand.logo.useImage ? (
          <img src={logoUrl} alt={brand.logo.alt} width={logoFiles.horizontal.width} height={logoFiles.horizontal.height} />
        ) : (
          <span className="side-name">{brand.name}</span>
        )}
        <button
          ref={menuButton}
          type="button"
          className="on-dark menu-button"
          aria-expanded={open}
          aria-controls="side-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
      </div>
      <div className="side-menu" id="side-menu">
        <nav aria-label="Main">
          {sections.map(({ path, name, icon, soon }) => (
            <NavLink key={path} to={path} onClick={() => setOpen(false)}>
              <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden="true">
                <path d={icon} />
              </svg>
              {name}
              {soon && <span className="soon">Soon</span>}
            </NavLink>
          ))}
        </nav>
        <div className="who">
          <p>
            {me.name}
            <span>{staffRoleNames[me.role]}</span>
          </p>
          <button type="button" onClick={onSignOut} className="on-dark">
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
