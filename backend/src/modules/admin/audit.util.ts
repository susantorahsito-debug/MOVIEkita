import crypto from 'crypto';
import { COLLECTIONS, getDb } from '../../lib/firebase';
import { AuditLogDoc } from '../../lib/types';

export async function recordAuditLog(input: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}) {
  const db = getDb();
  const id = crypto.randomUUID();
  const logDoc: AuditLogDoc = {
    id,
    actorId: input.actorId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
    createdAt: new Date(),
  };
  await db.collection(COLLECTIONS.auditLogs).doc(id).set(logDoc);
}
