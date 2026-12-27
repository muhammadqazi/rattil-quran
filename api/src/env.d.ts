// Secrets of the Worker, which `wrangler types` can't see (worker-configuration.d.ts is regenerated).
// Both Env names, as worker-configuration.d.ts declares both.
interface AlertSecrets {
  /** Where the abuse guard's alerts go (wrangler secret put ALERT_TO). No ALERT_TO, no email. */
  ALERT_TO?: string;
}
interface Env extends AlertSecrets {}
declare namespace Cloudflare {
  interface Env extends AlertSecrets {}
}
