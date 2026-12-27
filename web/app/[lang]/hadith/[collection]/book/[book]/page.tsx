import type { Metadata } from 'next';
import { Suspense } from 'react';

import { notFound } from 'next/navigation';

import { BookView, bookExists, bookMetadata, bookParams } from '@/components/hadith/book-view';

export async function generateStaticParams() {
  return bookParams(false);
}

export async function generateMetadata({ params }: PageProps<'/[lang]/hadith/[collection]/book/[book]'>): Promise<Metadata> {
  return bookMetadata(await params);
}

async function Content({ params }: { params: PageProps<'/[lang]/hadith/[collection]/book/[book]'>['params'] }) {
  return <BookView where={await params} />;
}

/** The first page of a book of hadith. Params read inside Suspense; every book is still prerendered whole. */
export default async function BookPage({ params }: PageProps<'/[lang]/hadith/[collection]/book/[book]'>) {
  // An unknown book or page is a real 404, decided before the Suspense boundary (see the verse page).
  if (!bookExists(await params)) notFound();
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Content params={params} />
    </Suspense>
  );
}
