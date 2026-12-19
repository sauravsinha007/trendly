import type { Prisma } from '@trendly/database';
import type { Staff } from '@trendly/shared';

/**
 * Records a change in the activity log (A17). Call it inside the same transaction
 * as the change, so neither can be saved without the other.
 */
export async function logActivity(
  tx: Prisma.TransactionClient,
  /** Null when nobody is signed in, such as a registration with the register key. */
  staff: Staff | null,
  entry: { action: string; entity: string; entityId: string; summary: string },
): Promise<void> {
  await tx.activityLog.create({ data: { ...entry, staffId: staff?.id ?? null } });
}
