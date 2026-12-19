import { ApiError } from '@trendly/api-client';
import { brand, isFeatureOn, logoFiles } from '@trendly/brand';
import stackedLogoUrl from '@trendly/brand/assets/logo.png';
import logoUrl from '@trendly/brand/assets/logo-horizontal.png';
import type { Staff } from '@trendly/shared';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { api } from './api';
import { auth } from './auth';
import { ActivityScreen } from './screens/Activity';
import { CategoriesScreen } from './screens/Categories';
import { CouponScreen, NewCouponScreen } from './screens/Coupon';
import { CouponsScreen } from './screens/Coupons';
import { ProductScreen } from './screens/Product';
import { NewProductScreen } from './screens/ProductForm';
import { ProductsScreen } from './screens/Products';
import { SignIn } from './screens/SignIn';
import { SoonScreen } from './screens/Soon';
import { StaffScreen } from './screens/Staff';
import { sections } from './sections';
import { StaffContext, useStaff } from './session';
import { SideMenu } from './SideMenu';
import { messageOf } from './ui';

type Session =
  | { kind: 'checking' }
  | { kind: 'signed-out' }
  | { kind: 'refused'; message: string }
  | { kind: 'failed'; message: string }
  | { kind: 'ready'; me: Staff };

/** Shows the panel only to staff (A1): the API decides who that is, on every request. */
export function App() {
  const [session, setSession] = useState<Session>({ kind: 'checking' });

  const check = useCallback(async () => {
    try {
      setSession({ kind: 'ready', me: await api.me() });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setSession({ kind: 'signed-out' });
      else if (error instanceof ApiError && error.status === 403) {
        setSession({ kind: 'refused', message: error.message });
      } else setSession({ kind: 'failed', message: messageOf(error) });
    }
  }, []);
  useEffect(() => void check(), [check]);

  const signOut = useCallback(async () => {
    await auth.signOut();
    // A full reload drops everything the last person had on screen.
    window.location.assign('/');
  }, []);

  if (session.kind === 'ready') {
    return (
      <StaffContext value={session.me}>
        {/* Address changes apply at once, because the product search box reads its text from the address. */}
        <BrowserRouter useTransitions={false}>
          <Panel onSignOut={signOut} />
        </BrowserRouter>
      </StaffContext>
    );
  }
  return (
    <div className="gate">
      <div className="gate-brand">
        {brand.logo.useImage ? (
          <picture>
            <source
              media="(max-width: 700px)"
              srcSet={logoUrl}
              width={logoFiles.horizontal.width}
              height={logoFiles.horizontal.height}
            />
            <img
              src={stackedLogoUrl}
              alt={brand.logo.alt}
              width={logoFiles.stacked.width}
              height={logoFiles.stacked.height}
            />
          </picture>
        ) : (
          <span className="gate-name">{brand.name}</span>
        )}
        <span>Admin panel</span>
      </div>
      <main>
        {session.kind === 'checking' && <p>Checking your sign-in…</p>}
        {session.kind === 'signed-out' && <SignIn onSignedIn={check} />}
        {session.kind === 'refused' && (
          <>
            <h1>No access</h1>
            <p role="alert">{session.message}. Ask an admin to add your email address.</p>
            <button type="button" onClick={signOut}>
              Sign out
            </button>
          </>
        )}
        {session.kind === 'failed' && (
          <>
            <h1>Something is not working</h1>
            <p role="alert">{session.message}</p>
            <button type="button" onClick={check}>
              Try again
            </button>
          </>
        )}
      </main>
    </div>
  );
}

function Panel({ onSignOut }: { onSignOut: () => void }) {
  const { can } = useStaff();
  const open = sections.filter(({ area, feature }) => can('view', area) && (!feature || isFeatureOn(feature)));
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const lastPath = useRef(pathname);

  // A new page starts at the top, for the keyboard and screen readers too.
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  const built: Record<string, ReactNode> = {
    '/products': <ProductsScreen />,
    '/categories': <CategoriesScreen />,
    '/coupons': <CouponsScreen />,
    '/staff': <StaffScreen />,
    '/activity': <ActivityScreen />,
  };
  return (
    <div className="shell">
      <a href="#content" className="skip">
        Skip to content
      </a>
      <SideMenu sections={open} onSignOut={onSignOut} />
      <main id="content" ref={main} tabIndex={-1}>
        <Routes>
          {open.map((section) => (
            <Route key={section.path} path={section.path} element={built[section.path] ?? <SoonScreen section={section} />} />
          ))}
          {can('edit', 'catalogue') && <Route path="/products/new" element={<NewProductScreen />} />}
          <Route path="/products/:id" element={<ProductScreen />} />
          {open.some(({ path }) => path === '/coupons') && (
            <>
              {can('edit', 'marketing') && <Route path="/coupons/new" element={<NewCouponScreen />} />}
              <Route path="/coupons/:id" element={<CouponScreen />} />
            </>
          )}
          <Route path="*" element={<Navigate to="/products" replace />} />
        </Routes>
      </main>
    </div>
  );
}
