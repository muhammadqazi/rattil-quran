// Gives an existing account a role (admin by default). The person signs up on the site first.
// Run: node --env-file=.env.local scripts/make-admin.mjs someone@example.com [admin|moderator|author|reader]
import { createClient } from '@libsql/client';

const [email, role = 'admin'] = process.argv.slice(2);
if (!email || !['admin', 'moderator', 'author', 'reader'].includes(role)) {
  console.error('Usage: node --env-file=.env.local scripts/make-admin.mjs <email> [admin|moderator|author|reader]');
  process.exit(1);
}
const db = createClient({ url: process.env.DATABASE_URL ?? 'file:local.db', authToken: process.env.DATABASE_AUTH_TOKEN });
const res = await db.execute({ sql: 'UPDATE user SET role = ? WHERE lower(email) = lower(?)', args: [role, email] });
console.log(res.rowsAffected ? `${email} is now ${role}.` : `No account for ${email}. Sign up on the site first.`);
