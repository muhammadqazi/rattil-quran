/** Fills {name} placeholders: fmt('{n} verses', { n: 7 }) → "7 verses". */
export function fmt(template: string, vars: Record<string, string | number> = {}) {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
