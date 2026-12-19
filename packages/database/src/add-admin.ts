import { loadAppEnv, missingSetting } from './app-env.js';
import { createDatabase } from './index.js';

// Makes someone an admin without a password, which they set with "Forgot your password?" (A1).
// The API's register call does both at once, but needs REGISTER_KEY:
//   pnpm db:admin name@example.com "Their name"
const [emailInput, ...nameParts] = process.argv.slice(2).filter((arg) => arg !== '--');
const email = emailInput?.trim().toLowerCase() ?? '';
const name = nameParts.join(' ').trim();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) {
  throw new Error('Use: pnpm db:admin name@example.com "Their name"');
}

const appEnv = loadAppEnv();
const url = process.env.DATABASE_URL;
if (!url) throw new Error(missingSetting('DATABASE_URL', appEnv));

const db = createDatabase(url);
try {
  await db.$transaction(async (tx) => {
    const admin = await tx.user.upsert({
      where: { email },
      create: { email, name, userType: 'ADMIN' },
      update: { userType: 'ADMIN', staffRole: null, active: true },
    });
    await tx.activityLog.create({
      data: {
        action: 'staff.admin',
        entity: 'staff',
        entityId: admin.id,
        summary: `Made ${admin.name} (${admin.email}) an admin from the command line`,
      },
    });
  });
  console.log(`Ready: ${email} is an admin on ${appEnv}. Open the admin panel and choose "Forgot your password?" to set one.`);
} finally {
  await db.$disconnect();
}
