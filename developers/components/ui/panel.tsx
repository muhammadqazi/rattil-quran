/**
 * A framed box with hairline borders (the boards' sections): an optional head with a title and
 * something at its end (a count, a link), then the content. `as` picks the element.
 */
export function Panel({
  title,
  end,
  children,
  className = '',
  as: Tag = 'section',
  tone = 'plain',
  headingLevel = 2,
  id,
  labelledBy,
}: {
  title?: React.ReactNode;
  end?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article' | 'aside';
  /** plain: hairline only. raised: the dark surface. strong: outlined in the text colour (needs a look first). */
  tone?: 'plain' | 'raised' | 'strong';
  headingLevel?: 2 | 3;
  id?: string;
  labelledBy?: string;
}) {
  const H = headingLevel === 3 ? 'h3' : 'h2';
  return (
    <Tag id={id} aria-labelledby={labelledBy} className={`ui-panel${tone !== 'plain' ? ` ui-panel-${tone}` : ''} ${className}`}>
      {(title || end) && (
        <div className="ui-panel-head">
          {title && <H className="ui-panel-title">{title}</H>}
          {end && <div className="ui-panel-end">{end}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}

/** The page's title block: a crumb line, the title, a lead, and actions at the end. */
export function PageHead({ crumb, title, lead, actions }: { crumb?: React.ReactNode; title: React.ReactNode; lead?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="ui-pagehead">
      <div className="min-w-0 flex-1">
        {crumb && <div className="crumb">{crumb}</div>}
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
      </div>
      {actions && <div className="ui-pagehead-actions">{actions}</div>}
    </div>
  );
}

/** Label / value pairs. */
export function DefinitionList({ items, className = '' }: { items: [React.ReactNode, React.ReactNode][]; className?: string }) {
  return (
    <dl className={`ui-dl ${className}`}>
      {items.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
