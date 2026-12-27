import Link from '@/components/link';

import { BrandMark } from '@/components/brand-mark';
import { buttonClass } from '@/components/ui/button';
import { ArrowIcon } from '@/components/ui/icons';
import { getI18n } from '@/lib/i18n/server';

import { LanguageSwitcher } from './language-switcher';
import { NavDrawer } from './nav-drawer';
import { NavLinks } from './nav-links';
import { navItems } from './nav-items';
import { ThemeToggle } from './theme-toggle';

/** The top strip (37px) and the sticky header (80px) on every page. */
export async function SiteHeader() {
  const { t, lang } = await getI18n();
  // The sign-in link (and the auth client it brings) only when accounts are on. The flag is spelled
  // out here, not read from lib/features, so the build can drop the import when it's off.
  const AccountLink = process.env.NEXT_PUBLIC_ACCOUNTS === 'on' ? (await import('./account/account-link')).AccountLink : null;
  const NAV = navItems(t.ui, lang).filter((n) => n.tier < 3);
  return (
    <>
      {/* The strip's words (site.strip) are English only so far: other languages go without it. */}
      {lang === 'en' && (
        <aside aria-label={t.site.strip.label} className="relative z-50 flex h-[37px] items-center justify-center gap-2.5 border-b border-divider bg-page px-4 text-[13px] text-ink-2">
          <span className="inline-flex h-[18px] shrink-0 items-center rounded-full bg-accent px-2 text-[10px] font-semibold text-on-accent">{t.site.strip.free}</span>
          <span className="truncate">{t.site.strip.text}</span>
          <Link href="/#download" className="hidden shrink-0 items-center gap-1 font-semibold text-ink hover:text-ink-2 sm:inline-flex">
            {t.ui.nav.getApp}
            <ArrowIcon className="size-3.5" />
          </Link>
        </aside>
      )}
      <header className="sticky top-0 z-40 border-b border-divider bg-page/85 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] max-w-[1248px] items-center gap-4 px-5 sm:px-6 lg:h-20">
          <Link href="/" className="flex shrink-0 items-center text-ink" aria-label={t.ui.nav.home}>
            <BrandMark className="h-7 lg:h-[30px]" />
          </Link>
          <nav aria-label={t.ui.nav.main} className="ms-8 hidden lg:block">
            <NavLinks items={NAV} />
          </nav>
          <div className="ms-auto flex items-center gap-2">
            <LanguageSwitcher className="max-sm:hidden" align="end" />
            <ThemeToggle />
            {AccountLink && <AccountLink />}
            <Link href="/#download" className={buttonClass('primary', 'md', 'max-md:hidden')}>
              {t.ui.nav.getApp}
            </Link>
            <NavDrawer className="xl:hidden" />
          </div>
        </div>
      </header>
    </>
  );
}
