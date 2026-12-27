import type { Metadata } from 'next';
import { Suspense } from 'react';

import { notFound } from 'next/navigation';

import { BookView, bookExists, bookMetadata, bookParams } from '@/components/hadith/book-view';

export async function generateStaticParams() {
  const pages = await bookParams(true);
  // Cache Components wants at least one param; a book of one page has no second page.
  return pages.length ? pages : [{ collection: '__placeholder__', book: '0', page: '2' }];
}

export async function generateMetadata({ params }: PageProps<'/[lang]/hadith/[collection]/book/[book]/[page]'>): Promise<Metadata> {
  return bookMetadata(await params);
}

async function Content({ params }: { params: PageProps<'/[lang]/hadith/[collection]/book/[book]/[page]'>['params'] }) {
  return <BookView where={await params} />;
}

/** Page 2 onwards of a long book, 40 hadith to a page. */
export default async function BookPageN({ params }: PageProps<'/[lang]/hadith/[collection]/book/[book]/[page]'>) {
  // An unknown book or page is a real 404, decided before the Suspense boundary (see the verse page).
  if (!bookExists(await params)) notFound();
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Content params={params} />
    </Suspense>
  );
}
