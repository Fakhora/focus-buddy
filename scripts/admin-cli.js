// Server-side administrator provisioning. This script runs on the machine that
// owns the database; it never runs in the browser and accepts no password.
// Usage: npm run admin -- invite mariamfakher0@gmail.com
//        npm run admin -- revoke mariamfakher0@gmail.com
import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

// Load configuration before importing modules that read DB_PATH at import time.
if (existsSync(join(process.cwd(), '.env.local'))) loadEnvFile(join(process.cwd(), '.env.local'));
const { db } = await import('../server/db.js');
const { createAdminInvite } = await import('../server/auth.js');

const [command, ...rest] = process.argv.slice(2);
const email = rest[0] || '';

if (command === 'invite') {
  const { code } = createAdminInvite(email, 'operator-cli');
  console.log('One-time administrator invitation created.');
  console.log(`Email: ${email.toLowerCase()}`);
  console.log(`Code:  ${code}`);
  console.log('Give the code privately to the account holder. It expires in 24 hours and works once.');
  console.log('The account must already exist and its email must match exactly.');
} else if (command === 'revoke') {
  const mail = email.toLowerCase();
  db.prepare('DELETE FROM admin_invites WHERE email = ? AND consumed_at IS NULL').run(mail);
  db.prepare('UPDATE users SET role = ? WHERE email = ? AND role = ?').run('user', mail, 'admin');
  db.prepare('DELETE FROM admin_claims WHERE email = ?').run(mail);
  console.log(`Administrator access and pending invitations revoked for ${mail}.`);
} else {
  console.log('Usage: npm run admin -- invite <email> | revoke <email>');
  process.exitCode = 1;
}
