import Link from '@/components/link';
import { RubElHizb } from '@/components/rub-el-hizb';
import { getI18n } from '@/lib/i18n/server';

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center">
      <RubElHizb className="mx-auto size-12 text-accent" />
      <h1 className="mt-8 text-[36px] leading-tight text-ink font-semibold tracking-[-0.02em]">{t.notFound.title}</h1>
      <p className="mt-4 text-[17px] leading-relaxed text-ink-2">{t.notFound.body}</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/" className="rounded-full border border-hairline px-5 py-2.5 text-[15px] font-medium text-ink hover:border-accent">
          {t.notFound.home}
        </Link>
        <Link href="/quran" className="rounded-full bg-ink px-5 py-2.5 text-[15px] font-semibold text-page">
          {t.notFound.quran}
        </Link>
      </div>
    </div>
  );
}
