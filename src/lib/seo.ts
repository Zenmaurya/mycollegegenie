export const SITE_URL = 'https://mycollegegenie.in';

/** The page's canonical URL: path only (filters and search terms are not separate pages), no trailing slash except the home page. */
export function canonicalUrl(pathname: string): string {
  const path = pathname.replace(/\/+$/, '') || '/';
  return SITE_URL + path;
}
