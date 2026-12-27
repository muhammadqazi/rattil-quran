import { Alert } from '@/components/ui/alert';
import type { Locale } from '@/lib/i18n';
import type { Standing } from '@/lib/keys';
import { UI, dateTimeFormat } from '@/lib/ui';

/** Says the account is banned or suspended, why, and (for a suspension) until when. */
export function StandingNotice({ lang, standing }: { lang: Locale; standing: NonNullable<Standing> }) {
  const t = UI[lang].dash;
  // Reasons are stored in English; the guard's own reasons have an Arabic wording.
  const reason = standing.reason ? (t.reasons[standing.reason] ?? standing.reason) : null;
  return (
    <Alert tone="warn" title={standing.kind === 'banned' ? t.banned : t.suspended(dateTimeFormat(lang).format(new Date(standing.until)))}>
      {reason && <p>{t.reason(reason)}</p>}
      <p>{t.standingHelp}</p>
    </Alert>
  );
}
