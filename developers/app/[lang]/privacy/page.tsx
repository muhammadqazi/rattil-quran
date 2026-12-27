import type { Metadata } from 'next';

import { ProsePage } from '@/components/prose-page';
import { readDoc } from '@/lib/content';
import { alternates } from '@/lib/i18n';
import { getLang } from '@/lib/lang';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const doc = (await readDoc(lang, 'privacy'))!;
  return { title: doc.title, description: doc.description, alternates: alternates(lang, '/privacy') };
}

export default async function Page() {
  return <ProsePage doc={(await readDoc(await getLang(), 'privacy'))!} />;
}
