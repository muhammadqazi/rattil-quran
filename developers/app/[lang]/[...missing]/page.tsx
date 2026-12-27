import { notFound } from 'next/navigation';

/**
 * Any address that matches no page lands here, so it gets the site's own 404 (in the page's
 * language, inside the layout) instead of the bare default. As on the website.
 */
export function generateStaticParams() {
  return [{ missing: ['__placeholder__'] }];
}

export default function Missing() {
  notFound();
}
