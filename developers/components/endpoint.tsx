import Link from 'next/link';
import { Fragment } from 'react';

import { localize, type Locale } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import type { Endpoint, Field } from '@/lib/reference';
import { SITE } from '@/lib/site';
import { UI } from '@/lib/ui';

import { highlightHtml } from './code';
import { CodeTabs } from './code-tabs';
import { CopyButton } from './copy-button';
import { Pager } from './pager';
import { Chip } from './ui/chip';

/** `code` spans in the hand-written descriptions. */
function Text({ children }: { children: string }) {
  return (
    <>
      {children.split(/(`[^`]+`)/).map((part, i) =>
        part.startsWith('`') && part.endsWith('`') ? <code key={i} dir="ltr">{part.slice(1, -1)}</code> : <Fragment key={i}>{part}</Fragment>,
      )}
    </>
  );
}

function Fields({ fields, lang }: { fields: Field[]; lang: Locale }) {
  return (
    <div className="fields">
      {fields.map((f) => (
        <div className="field" key={f.name}>
          <div className="field-head">
            <code dir="ltr">{f.name}</code>
            <span className="type" dir="ltr">
              {f.type}
              {f.required && <span className="req"> · {UI[lang].ref.required}</span>}
            </span>
          </div>
          <div className="field-body">
            <p>
              <Text>{f.description[lang]}</Text>
            </p>
            {f.constraints && <span className="cons">{f.constraints[lang]}</span>}
          </div>
          {f.children && <Fields fields={f.children} lang={lang} />}
        </div>
      ))}
    </div>
  );
}

export async function EndpointPage({ ep }: { ep: Endpoint }) {
  const lang = await getLang();
  const t = UI[lang].ref;
  const requestTabs = ep.examples.map((e) => ({ id: e.id, label: e.label, code: e.code, html: highlightHtml(e.code, e.lang) }));
  const responseTabs = ep.responses.map((r) => {
    const code = JSON.stringify(r.example, null, 2);
    return { id: r.status, label: r.status, code, html: highlightHtml(code, 'json') };
  });
  const href = `/reference/${ep.slug}`;
  return (
    <main className="amain" id="main">
      <div className="amain-doc">
        <div className="crumb">
          <span>{UI[lang].reference}</span>
          <span className="sep" aria-hidden>
            /
          </span>
          <span>v1</span>
        </div>
        <div className="page-title">
          <h1>{ep.title[lang]}</h1>
        </div>
        <div className="endpoint">
          <span className="verb">{ep.method}</span>
          <code dir="ltr">
            <span className="base">{SITE.api}</span>
            {ep.path}
          </code>
          <CopyButton text={`${SITE.api}${ep.path}`} label={t.copyAddress} />
        </div>
        <p className="lead">{ep.summary[lang]}</p>
        <div className="pills">
          <Chip tone={ep.auth ? 'on' : 'off'}>{ep.auth ? t.apiKey : t.noKey}</Chip>
          {ep.auth && <Chip tone="muted">{t.limits}</Chip>}
        </div>

        {ep.pathParams && (
          <section className="asec">
            <h2>{t.pathParams}</h2>
            <Fields fields={ep.pathParams} lang={lang} />
          </section>
        )}
        {ep.queryParams && (
          <section className="asec">
            <h2>{t.queryParams}</h2>
            <Fields fields={ep.queryParams} lang={lang} />
          </section>
        )}
        {ep.auth && (
          <section className="asec">
            <h2>{t.headers}</h2>
            <Fields
              fields={[{ name: 'Authorization', type: 'string', required: true, description: { en: UI.en.ref.authHeader, ar: UI.ar.ref.authHeader } }]}
              lang={lang}
            />
          </section>
        )}
        <section className="asec">
          <h2>{t.response}</h2>
          <p>
            <code className="text-[14px]">200</code> {t.responseWith} <code className="text-[14px]">application/json</code>
            {ep.auth && t.rateHeaders}.
          </p>
          <Fields fields={ep.fields} lang={lang} />
        </section>
        <section className="asec">
          <h2>{t.statuses}</h2>
          <div className="border-t border-divider">
            {ep.statuses.map((s) => (
              <div className="status-row" key={s.status}>
                <span className={`code-n${s.status.startsWith('2') ? ' ok' : ''}`} dir="ltr">
                  {s.status}
                </span>
                <span>
                  <Text>{s.description[lang]}</Text>
                </span>
              </div>
            ))}
          </div>
          {ep.statuses.length > 1 && (
            <p className="mt-3 text-[15px] text-ink-2">
              {t.errorsAre[0]}
              <Link className="text-ink underline underline-offset-3" href={localize(lang, '/docs/errors')}>
                {t.errorsAre[1]}
              </Link>
              {t.errorsAre[2]}
            </p>
          )}
        </section>
        {ep.notes && (
          <section className="asec">
            <h2>{t.goodToKnow}</h2>
            <ul className="list-disc space-y-2 ps-5 text-ink-2 marker:text-ink-3">
              {ep.notes.map((n) => (
                <li key={n.en}>
                  <Text>{n[lang]}</Text>
                </li>
              ))}
            </ul>
          </section>
        )}
        <Pager href={href} />
      </div>
      <aside className="apanel" aria-label={t.examples}>
        <div className="apanel-in">
          <CodeTabs title={t.request} tabs={requestTabs} />
          <CodeTabs title={t.responseTab} tabs={responseTabs} />
          <dl className="kv">
            <dt>{t.baseUrl}</dt>
            <dd>
              <code dir="ltr">{SITE.api}</code>
            </dd>
            <dt>OpenAPI</dt>
            <dd>
              <a href={SITE.openapi}>openapi.json</a>
            </dd>
          </dl>
        </div>
      </aside>
    </main>
  );
}
