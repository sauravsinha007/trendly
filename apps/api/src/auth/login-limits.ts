import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { PrismaClient } from '@trendly/database';
import { DATABASE } from '../database.module.js';

const limits = { 'sign-in': 10, code: 5, 'set-password': 15 } as const;
export type LimitedAction = keyof typeof limits;

/**
 * Stops password and code guessing by counting tries per email address over 15
 * minutes. Counted by address, not by visitor, so many computers do not help a guesser.
 */
@Injectable()
export class LoginLimits {
  private readonly db: PrismaClient;
  constructor(@Inject(DATABASE) db: object) {
    this.db = db as PrismaClient;
  }

  /** Counts this try before it is checked, in one statement, so tries sent together all count. */
  async take(action: LimitedAction, email: string): Promise<void> {
    await this.db.$executeRaw`DELETE FROM "LoginLimit" WHERE "resetsAt" < now() AT TIME ZONE 'UTC'`;
    const [row] = await this.db.$queryRaw<{ count: number }[]>`
      INSERT INTO "LoginLimit" ("key", "count", "resetsAt")
      VALUES (${`${action}:${email}`}, 1, now() AT TIME ZONE 'UTC' + interval '15 minutes')
      ON CONFLICT ("key") DO UPDATE SET "count" = "LoginLimit"."count" + 1
      RETURNING "count"`;
    if (row!.count > limits[action]) {
      throw new HttpException('Too many tries. Wait 15 minutes, then try again', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  async clear(action: LimitedAction, email: string): Promise<void> {
    await this.db.loginLimit.deleteMany({ where: { key: `${action}:${email}` } });
  }
}
