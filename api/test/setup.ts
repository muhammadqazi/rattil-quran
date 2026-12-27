import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';

await applyD1Migrations(env.MOSQUES_DB, env.MOSQUES_SQL);
await applyD1Migrations(env.DEV_DB, env.DEVELOPERS_SQL);
