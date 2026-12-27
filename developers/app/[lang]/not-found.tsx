import { SitePage } from '@/components/shell';
import { ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/chip';
import { localize } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { UI } from '@/lib/ui';

export default async function NotFound() {
  const lang = await getLang();
  const t = UI[lang];
  return (
    <SitePage>
      <main id="main" className="mx-auto flex w-full max-w-[680px] flex-1 flex-col items-start gap-6 px-5 py-[clamp(64px,10vw,120px)]">
        <Badge>404</Badge>
        <h1 className="text-[clamp(36px,5vw,52px)] leading-[1.1] font-semibold tracking-[-1.6px]">{t.notFound.title}</h1>
        <p className="text-[18px] leading-[28px] text-ink-2">{t.notFound.text}</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={localize(lang, '/docs/quickstart')} variant="primary">
            {t.readDocs}
          </ButtonLink>
          <ButtonLink href={localize(lang, '/')}>{t.notFound.home}</ButtonLink>
        </div>
      </main>
    </SitePage>
  );
}
