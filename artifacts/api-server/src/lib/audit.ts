import { db, auditLogsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

export interface AuditActor {
  id: number;
  email: string;
  name: string;
}

export async function logAudit(
  projectId: number,
  actor: AuditActor,
  action: string,
  details?: string
): Promise<void> {
  await db.insert(auditLogsTable).values({
    projectId,
    userId: actor.id,
    userEmail: actor.email,
    userName: actor.name,
    action,
    details: details ?? null,
  }).catch(() => {});
}

export async function getProjectAuditLog(projectId: number, limit = 50) {
  const rows = await db
    .select()
    .from(auditLogsTable)
    .where(eq(auditLogsTable.projectId, projectId))
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(limit);

  return rows.map(r => ({
    id: r.id,
    projectId: r.projectId,
    userId: r.userId,
    userEmail: r.userEmail,
    userName: r.userName,
    action: r.action,
    details: r.details,
    createdAt: r.createdAt.toISOString(),
  }));
}
