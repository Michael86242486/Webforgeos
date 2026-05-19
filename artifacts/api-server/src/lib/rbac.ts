import { db, projectMembersTable, projectsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

export type ProjectRole = "owner" | "editor" | "viewer";

/**
 * Returns the effective role of a user in a project, or null if they have no access.
 * - "owner"  — user created the project
 * - "editor" — accepted member with editor role
 * - "viewer" — accepted member with viewer role
 * - null     — no access
 */
export async function getProjectRole(
  projectId: number,
  userId: number
): Promise<ProjectRole | null> {
  const [project] = await db
    .select({ userId: projectsTable.userId })
    .from(projectsTable)
    .where(eq(projectsTable.id, projectId));

  if (!project) return null;
  if (project.userId === userId) return "owner";

  const [member] = await db
    .select({ role: projectMembersTable.role })
    .from(projectMembersTable)
    .where(
      and(
        eq(projectMembersTable.projectId, projectId),
        eq(projectMembersTable.userId, userId),
        eq(projectMembersTable.status, "accepted")
      )
    );

  if (!member) return null;
  return member.role as ProjectRole;
}

/** Resolves to true if user has any access (owner, editor, or viewer). */
export async function canViewProject(projectId: number, userId: number): Promise<boolean> {
  return (await getProjectRole(projectId, userId)) !== null;
}

/** Resolves to true if user can make write changes (owner or editor). */
export async function canEditProject(projectId: number, userId: number): Promise<boolean> {
  const role = await getProjectRole(projectId, userId);
  return role === "owner" || role === "editor";
}

/** Resolves to true only if user owns the project. */
export async function isProjectOwner(projectId: number, userId: number): Promise<boolean> {
  return (await getProjectRole(projectId, userId)) === "owner";
}
