import { prisma } from './prisma';
import type { Prisma } from '../prisma/generated/client';

export interface AuditActor {
  id: string;
  email: string;
}

/** Append-only admin audit trail. Call after the guarded mutation succeeds. */
export async function writeAudit(
  actor: AuditActor,
  action: string,
  targetType: string,
  targetId: string,
  metadata?: Prisma.InputJsonValue,
): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      actorEmail: actor.email,
      action,
      targetType,
      targetId,
      metadata: metadata ?? undefined,
    },
  });
}

export async function listRecentAudit(limit = 50) {
  return prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: limit });
}
