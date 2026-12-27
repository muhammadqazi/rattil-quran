import type { Metadata } from 'next';

import { FormPage } from '@/components/forms/form-page';
import { MosqueForm } from '@/components/forms/mosque-form';
import { pageMeta } from '@/lib/i18n/server';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/mosques/add',
  title: 'Add a Mosque',
  description: 'Know a Sunni mosque or prayer room that’s missing from Rattil Quran? Send its name and place, and a photo if you have one.',
});

export default function AddMosque() {
  return (
    <FormPage
      title="Add a mosque"
      path="/mosques/add"
      table="mosque_submissions"
      intro={
        <>
          <p>Know a mosque or prayer room that’s missing? Send its name and put a pin where it is. We check each one before it’s shown.</p>
          <p className="text-[16px] text-ink-3">
            We list Sunni mosques and prayer rooms only. “Use my location” only moves the pin: we keep where the mosque is, not where you were.
          </p>
        </>
      }>
      <MosqueForm />
    </FormPage>
  );
}
