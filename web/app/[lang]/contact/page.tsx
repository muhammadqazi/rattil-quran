import type { Metadata } from 'next';

import { ContactForm } from '@/components/forms/contact-form';
import { FormPage } from '@/components/forms/form-page';
import Link from '@/components/link';
import { isSubject } from '@/lib/forms/rules';
import { pageMeta } from '@/lib/i18n/server';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/contact',
  title: 'Contact Rattil Quran',
  description: 'Write to the Rattil Quran team: questions, ideas, partnerships, press, or the API for developers.',
});

export default async function Contact({ searchParams }: PageProps<'/[lang]/contact'>) {
  const s = (await searchParams).subject;
  const subject = typeof s === 'string' && isSubject(s) ? s : '';
  return (
    <FormPage
      title="Contact"
      path="/contact"
      table="messages"
      intro={
        <p>
          Questions, ideas, or something you’d like to work on with us: write here and we’ll reply by email. For a mistake in the Quran text, a
          mosque or prayer times, <Link href="/report">Report a problem</Link> is quicker to sort.
        </p>
      }>
      <ContactForm subject={subject} />
    </FormPage>
  );
}
