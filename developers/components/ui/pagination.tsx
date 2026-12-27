import Link from 'next/link';

import { Icon } from './icon';

/**
 * Previous / Next as outlined pills with where you are between them. A side with no page is drawn
 * dimmed and is not a link. Labels come from the caller (the admin is English, the dashboard is not).
 */
export function Pagination({
  prev,
  next,
  status,
  label = 'Pages',
  prevLabel = 'Previous',
  nextLabel = 'Next',
}: {
  prev: string | null;
  next: string | null;
  status?: React.ReactNode;
  label?: string;
  prevLabel?: string;
  nextLabel?: string;
}) {
  if (!prev && !next && !status) return null;
  return (
    <nav className="ui-pager" aria-label={label}>
      {status && <p className="ui-pager-status">{status}</p>}
      <div className="ui-pager-buttons">
        {prev ? (
          <Link className="btn btn-sm" href={prev} rel="prev">
            <Icon name="prev" size={15} className="rtl:rotate-180" />
            {prevLabel}
          </Link>
        ) : (
          <span className="btn btn-sm" aria-disabled="true" data-disabled>
            <Icon name="prev" size={15} className="rtl:rotate-180" />
            {prevLabel}
          </span>
        )}
        {next ? (
          <Link className="btn btn-sm" href={next} rel="next">
            {nextLabel}
            <Icon name="next" size={15} className="rtl:rotate-180" />
          </Link>
        ) : (
          <span className="btn btn-sm" aria-disabled="true" data-disabled>
            {nextLabel}
            <Icon name="next" size={15} className="rtl:rotate-180" />
          </span>
        )}
      </div>
    </nav>
  );
}
