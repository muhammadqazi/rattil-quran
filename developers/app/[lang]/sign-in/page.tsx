import type { Metadata } from 'next';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Ribbon } from '@/components/ribbon';
import { SitePage } from '@/components/shell';
import { SignInButtons } from '@/components/sign-in-buttons';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { signInSetup } from '@/lib/auth';
import { alternates, localize } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { currentUser } from '@/lib/session';
import { UI } from '@/lib/ui';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const t = UI[lang].signIn;
  return { title: t.title, description: t.description, alternates: alternates(lang, '/sign-in'), robots: { index: false, follow: true } };
}

/** Where to go after signing in, if not the dashboard: only the admin panel and its invitation page. */
function safeNext(v: unknown): string | null {
  return typeof v === 'string' && /^\/admin(\/[a-z-]+)*(\?token=[0-9a-f]{64})?$/.test(v) ? v : null;
}

// Rendered on each request: which buttons to show depends on the Worker's secrets.
export default async function SignInPage({ searchParams }: PageProps<'/[lang]/sign-in'>) {
  const lang = await getLang();
  const t = UI[lang].signIn;
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await currentUser()) redirect(next ?? localize(lang, '/dashboard'));
  const { env } = await getCloudflareContext({ async: true });
  const setup = signInSetup(env);
  const error = sp.error;
  const message = typeof error === 'string' ? (t.errors[error] ?? t.failed) : null;
  const open = setup.google || setup.github;
  const link = 'text-ink-2 underline underline-offset-3 hover:text-ink';

  return (
    <SitePage footer={false}>
      <main id="main" className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
        <section className="flex items-center justify-center px-5 py-[clamp(48px,8vw,96px)]">
          <div className="flex w-full max-w-[420px] flex-col items-center text-center">
            <Badge icon={<Icon name="key" size={14} />}>{t.eyebrow}</Badge>
            <h1 className="mt-[22px] text-[clamp(38px,5vw,48px)] leading-[1.12] font-semibold tracking-[-1.6px]">{t.title}</h1>
            <p className="mt-3.5 text-[17px] leading-[26px] text-ink-2">{open ? t.open : t.closed}</p>
            <div className="mt-9 w-full text-start">
              {message && (
                <Alert tone="warn" className="mb-5">
                  {message}
                </Alert>
              )}
              {open ? (
                <SignInButtons google={setup.google} github={setup.github} turnstileSiteKey={setup.turnstileSiteKey} next={next} />
              ) : (
                <div className="py-2 text-center">
                  <p className="text-[19px] font-semibold">{t.soon}</p>
                  <p className="mt-2 text-[15.5px] leading-relaxed text-ink-2">
                    {t.until[0]}
                    <Link className="text-ink underline underline-offset-3" href={localize(lang, '/docs/quickstart')}>
                      {t.until[1]}
                    </Link>
                    {t.until[2]}
                  </p>
                </div>
              )}
            </div>
            <p className="mt-7 text-[14px] leading-[21px] text-ink-3">
              {t.agree[0]}
              <Link className={link} href={localize(lang, '/terms')}>
                {t.agree[1]}
              </Link>
              {t.agree[2]}
              <Link className={link} href={localize(lang, '/privacy')}>
                {t.agree[3]}
              </Link>
              {t.agree[4]}
            </p>
          </div>
        </section>
        <aside className="art hidden min-h-[520px] border-s border-divider lg:block" aria-labelledby="what-h">
          <Ribbon />
          <div className="art-note absolute inset-x-10 bottom-10 rounded-[20px] p-[22px]">
            <h2 id="what-h" className="text-[13px] font-normal text-[#9a9a9a]">
              {t.what}
            </h2>
            <p className="mt-2.5 text-[18px] leading-[26px] font-semibold tracking-[-0.2px]">{t.whatText}</p>
          </div>
        </aside>
      </main>
    </SitePage>
  );
}
