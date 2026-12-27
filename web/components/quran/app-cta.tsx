import { StoreButtons } from '@/components/landing/store-buttons';
import { getI18n } from '@/lib/i18n/server';

/**
 * "Read it in the app", with the store buttons, on surah and verse pages.
 * `wide`: a full-width card under the text (verse pages) instead of the narrow side card.
 */
export async function AppCta({ wide = false, className = '' }: { wide?: boolean; className?: string }) {
  const { t } = await getI18n();
  const title = t.site.surah.appTitle;
  const body = t.site.surah.appBody;
  return (
    <section aria-labelledby="app-title" className={`rounded-[24px] border border-hairline bg-surface-2 p-6 ${wide ? 'sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8' : ''} ${className}`}>
      <div className={wide ? 'max-w-md' : undefined}>
        <h2 id="app-title" className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
          {title}
        </h2>
        <p className="mt-2 text-[15px] leading-[23px] text-ink-2">{body}</p>
      </div>
      <StoreButtons className={wide ? 'mt-5 shrink-0 sm:mt-0 sm:flex-col' : 'mt-5 [&>a]:w-full sm:flex-col'} />
    </section>
  );
}
