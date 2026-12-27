/**
 * Rattil Quran's emails: one layout in the site's black and white (a white card on light grey, a black button),
 * built for mail apps: tables, inline styles, system fonts, a 560 px column that also fits a phone, and
 * a dark version for the apps that honour prefers-color-scheme. Every email also has a plain-text copy.
 * Everything put into the HTML is escaped.
 */
export type Email = { subject: string; text: string; html: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const C = {
  page: '#F5F5F5',
  card: '#FFFFFF',
  line: '#E5E5E5',
  ink: '#000000',
  ink2: '#555555',
  ink3: '#888888',
  button: '#000000', // white text on it
};
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const LOGO = 'https://ratilquran.com/icon-192.png';

type Block = { kind: 'p'; text: string } | { kind: 'steps'; items: string[] } | { kind: 'note'; text: string } | { kind: 'link'; label: string; url: string };

export function layout(o: { preheader: string; heading: string; blocks: Block[]; button?: { label: string; url: string }; after?: Block[]; footer: string }): string {
  const p = (t: string, color = C.ink2, size = 16) => `<p style="margin:0 0 16px;font:${size}px/1.6 ${FONT};color:${color};">${t}</p>`;
  const render = (blocks: Block[]) =>
    blocks
    .map((b) => {
      if (b.kind === 'p') return p(esc(b.text));
      if (b.kind === 'note') return `<div class="note" style="margin:0 0 16px;padding:12px 16px;border-left:3px solid ${C.ink};background:${C.page};border-radius:8px;font:14px/1.6 ${FONT};color:${C.ink2};">${esc(b.text)}</div>`;
      if (b.kind === 'link')
        return p(`${esc(b.label)}<br><a class="link" href="${esc(b.url)}" style="color:${C.ink2};word-break:break-all;">${esc(b.url)}</a>`, C.ink3, 13);
      return `<ol style="margin:0 0 16px;padding:0 0 0 22px;font:16px/1.6 ${FONT};color:${C.ink2};">${b.items.map((i) => `<li style="margin:0 0 6px;">${esc(i)}</li>`).join('')}</ol>`;
    })
    .join('');
  const body = render(o.blocks);
  const button = o.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;"><tr><td class="btn" bgcolor="${C.button}" style="border-radius:999px;">
<a class="btn-a" href="${esc(o.button.url)}" style="display:inline-block;padding:14px 28px;font:600 16px/1 ${FONT};color:#ffffff;text-decoration:none;border-radius:999px;">${esc(o.button.label)}</a>
</td></tr></table>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(o.heading)}</title>
<style>
  @media (prefers-color-scheme: dark) {
    body, .page { background: #000000 !important; }
    .card { background: #141414 !important; border-color: #2A2A2A !important; }
    .card h1, .brand { color: #FFFFFF !important; }
    .card p, .card li, .note, .card a.link { color: #B5B5B5 !important; }
    .note { background: #000000 !important; border-left-color: #FFFFFF !important; }
    .btn { background: #FFFFFF !important; }
    .btn a, a.btn-a { color: #000000 !important; }
    .foot, .foot a { color: #7A7A7A !important; }
  }
  @media (max-width: 600px) { .inner { padding: 28px 22px !important; } }
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background:${C.page};">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
    <tr><td style="padding:0 4px 20px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="padding-right:10px;"><img src="${LOGO}" width="36" height="36" alt="" style="display:block;border:0;border-radius:9px;background:#000000;"></td>
        <td class="brand" style="font:700 17px/1 ${FONT};color:${C.ink};">Rattil Quran</td>
      </tr></table>
    </td></tr>
    <tr><td class="card inner" bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.line};border-radius:20px;padding:36px 36px 20px;">
      <h1 style="margin:0 0 16px;font:700 24px/1.3 ${FONT};color:${C.ink};letter-spacing:-0.01em;">${esc(o.heading)}</h1>
      ${body}
      ${button}
      ${render(o.after ?? [])}
    </td></tr>
    <tr><td class="foot" style="padding:20px 8px 0;font:13px/1.6 ${FONT};color:${C.ink3};">
      ${esc(o.footer)}<br>
      <a href="https://ratilquran.com" style="color:${C.ink3};">ratilquran.com</a>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

/** The invitation to join the staff. */
export function inviteEmail(o: { to: string; role: string; fromName: string; fromEmail: string; link: string }): Email {
  const who = o.fromName.replace(/[\r\n]/g, ' ').trim() || o.fromEmail;
  const role = o.role.toLowerCase();
  const intro = `${who} (${o.fromEmail}) has invited you to join the Rattil Quran team as a ${role}.`;
  const steps = [
    'Press the button below.',
    `Sign in with Google or GitHub using ${o.to}. There is no password to set.`,
    'On the page that opens, press “Accept the invitation”.',
  ];
  const expiry = 'The link works once and expires in 3 days. If you weren’t expecting this, you can ignore this email; nothing changes until the link is used.';
  const text = ['Assalamu alaikum,', '', intro, '', 'To accept:', `1. Open this link: ${o.link}`, `2. ${steps[1]}`, `3. ${steps[2]}`, '', expiry, '', '— Rattil Quran', 'https://ratilquran.com'].join('\n');
  const html = layout({
    preheader: `${who} invited you to the Rattil Quran team as a ${role}.`,
    heading: 'You’re invited to the Rattil Quran team',
    blocks: [
      { kind: 'p', text: 'Assalamu alaikum,' },
      { kind: 'p', text: intro },
      { kind: 'steps', items: steps },
    ],
    button: { label: 'Accept the invitation', url: o.link },
    after: [{ kind: 'link', label: 'Button not working? Open this link:', url: o.link }],
    footer: expiry,
  });
  return { subject: 'You’re invited to the Rattil Quran team', text, html };
}

export const __test = { esc };
