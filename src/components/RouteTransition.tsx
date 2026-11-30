import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** CSS-only page fade + scroll-to-top; keeps the motion library off the first-load path. */
export function RouteTransition({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  return <div key={pathname} className="route-fade">{children}</div>;
}
