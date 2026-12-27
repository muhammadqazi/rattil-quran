import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { EndpointPage } from '@/components/endpoint';
import { LANGUAGES, alternates } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { ENDPOINTS, endpoint } from '@/lib/reference';

export const dynamicParams = false;

export function generateStaticParams() {
  return ENDPOINTS.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: PageProps<'/[lang]/reference/[slug]'>): Promise<Metadata> {
  const lang = await getLang();
  const ep = endpoint((await params).slug);
  if (!ep) return {};
  const title = `${ep.title[lang]}: ${ep.method} ${ep.path}`;
  const meta = alternates(lang, `/reference/${ep.slug}`);
  return { title, description: ep.summary[lang], alternates: meta, openGraph: { title, description: ep.summary[lang], url: meta.canonical, locale: LANGUAGES[lang].og } };
}

export default async function ReferencePage({ params }: PageProps<'/[lang]/reference/[slug]'>) {
  const ep = endpoint((await params).slug);
  if (!ep) notFound();
  return <EndpointPage ep={ep} />;
}
