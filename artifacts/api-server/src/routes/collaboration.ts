import { Router, type IRouter } from "express";
import { db, projectMembersTable, projectsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import crypto from "crypto";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

function formatMember(m: typeof projectMembersTable.$inferSelect) {
  return {
    id: m.id,
    projectId: m.projectId,
    invitedByUserId: m.invitedByUserId,
    userId: m.userId ?? null,
    inviteEmail: m.inviteEmail,
    role: m.role,
    status: m.status,
    token: m.token,
    createdAt: m.createdAt.toISOString(),
  };
}

async function assertProjectOwner(projectId: number, userId: number, res: any): Promise<boolean> {
  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, projectId), eq(projectsTable.userId, userId)));
  if (!project) {
    res.status(403).json({ success: false, message: "Not the project owner" });
    return false;
  }
  return true;
}

async function assertProjectAccess(projectId: number, userId: number, res: any): Promise<boolean> {
  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, projectId));
  if (!project) {
    res.status(404).json({ success: false, message: "Project not found" });
    return false;
  }
  if (project.userId === userId) return true;
  const [member] = await db
    .select()
    .from(projectMembersTable)
    .where(
      and(
        eq(projectMembersTable.projectId, projectId),
        eq(projectMembersTable.userId, userId),
        eq(projectMembersTable.status, "accepted")
      )
    );
  if (!member) {
    res.status(403).json({ success: false, message: "Access denied" });
    return false;
  }
  return true;
}

// GET /projects/:id/members
router.get("/projects/:id/members", requireAuth, async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) { res.status(400).json({ success: false, message: "Invalid project ID" }); return; }

  if (!(await assertProjectAccess(projectId, req.user!.id, res))) return;

  const members = await db
    .select()
    .from(projectMembersTable)
    .where(eq(projectMembersTable.projectId, projectId));

  res.json(members.map(formatMember));
});

// POST /projects/:id/members/invite
router.post("/projects/:id/members/invite", requireAuth, async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) { res.status(400).json({ success: false, message: "Invalid project ID" }); return; }

  if (!(await assertProjectOwner(projectId, req.user!.id, res))) return;

  const { email, role = "viewer" } = req.body as { email: string; role?: string };
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ success: false, message: "Valid email required" });
    return;
  }
  if (!["editor", "viewer"].includes(role)) {
    res.status(400).json({ success: false, message: "Role must be editor or viewer" });
    return;
  }

  // Check for existing invite
  const [existing] = await db
    .select()
    .from(projectMembersTable)
    .where(
      and(
        eq(projectMembersTable.projectId, projectId),
        eq(projectMembersTable.inviteEmail, email.toLowerCase())
      )
    );
  if (existing && existing.status === "accepted") {
    res.status(409).json({ success: false, message: "This user is already a member" });
    return;
  }

  // Look up if user already exists
  const [existingUser] = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase()));

  const token = crypto.randomBytes(32).toString("hex");

  if (existing) {
    // Re-send: update the existing invite
    const [updated] = await db
      .update(projectMembersTable)
      .set({ token, role, status: "pending", userId: existingUser?.id ?? null })
      .where(eq(projectMembersTable.id, existing.id))
      .returning();
    req.log.info({ projectId, inviteEmail: email }, "Invite resent");
    res.status(201).json(formatMember(updated));
    return;
  }

  const [member] = await db
    .insert(projectMembersTable)
    .values({
      projectId,
      invitedByUserId: req.user!.id,
      userId: existingUser?.id ?? null,
      inviteEmail: email.toLowerCase(),
      role,
      status: "pending",
      token,
    })
    .returning();

  req.log.info({ projectId, inviteEmail: email, memberId: member.id }, "Member invited");
  res.status(201).json(formatMember(member));
});

// DELETE /projects/:id/members/:memberId
router.delete("/projects/:id/members/:memberId", requireAuth, async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.id, 10);
  const memberId = parseInt(req.params.memberId, 10);
  if (isNaN(projectId) || isNaN(memberId)) {
    res.status(400).json({ success: false, message: "Invalid IDs" });
    return;
  }

  if (!(await assertProjectOwner(projectId, req.user!.id, res))) return;

  const [removed] = await db
    .delete(projectMembersTable)
    .where(and(eq(projectMembersTable.id, memberId), eq(projectMembersTable.projectId, projectId)))
    .returning();

  if (!removed) {
    res.status(404).json({ success: false, message: "Member not found" });
    return;
  }

  req.log.info({ projectId, memberId }, "Member removed");
  res.json({ success: true, message: "Member removed" });
});

// GET /me/invites — pending invites for the current user
router.get("/me/invites", requireAuth, async (req, res): Promise<void> => {
  const user = req.user!;
  // Match by userId if set, or by email
  const byUserId = await db
    .select()
    .from(projectMembersTable)
    .where(and(eq(projectMembersTable.userId, user.id), eq(projectMembersTable.status, "pending")));

  const byEmail = await db
    .select()
    .from(projectMembersTable)
    .where(and(eq(projectMembersTable.inviteEmail, user.email), eq(projectMembersTable.status, "pending")));

  // Dedupe
  const seen = new Set<number>();
  const invites = [...byUserId, ...byEmail].filter(m => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });

  // Enrich with project + inviter names
  const enriched = await Promise.all(
    invites.map(async (m) => {
      const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, m.projectId));
      const [inviter] = await db.select().from(usersTable).where(eq(usersTable.id, m.invitedByUserId));
      return {
        id: m.id,
        token: m.token,
        projectId: m.projectId,
        projectName: project?.name ?? "Unknown project",
        invitedByName: inviter?.name ?? "Someone",
        role: m.role,
        createdAt: m.createdAt.toISOString(),
      };
    })
  );

  res.json(enriched);
});

// POST /me/invites/:token/accept
router.post("/me/invites/:token/accept", requireAuth, async (req, res): Promise<void> => {
  const { token } = req.params;
  const user = req.user!;

  const [invite] = await db
    .select()
    .from(projectMembersTable)
    .where(eq(projectMembersTable.token, token));

  if (!invite || invite.status !== "pending") {
    res.status(404).json({ success: false, message: "Invite not found or already used" });
    return;
  }

  await db
    .update(projectMembersTable)
    .set({ status: "accepted", userId: user.id })
    .where(eq(projectMembersTable.id, invite.id));

  req.log.info({ inviteId: invite.id, userId: user.id }, "Invite accepted");
  res.json({ success: true, message: "Invite accepted" });
});

// POST /me/invites/:token/decline
router.post("/me/invites/:token/decline", requireAuth, async (req, res): Promise<void> => {
  const { token } = req.params;

  const [invite] = await db
    .select()
    .from(projectMembersTable)
    .where(eq(projectMembersTable.token, token));

  if (!invite || invite.status !== "pending") {
    res.status(404).json({ success: false, message: "Invite not found or already used" });
    return;
  }

  await db
    .update(projectMembersTable)
    .set({ status: "declined" })
    .where(eq(projectMembersTable.id, invite.id));

  req.log.info({ inviteId: invite.id }, "Invite declined");
  res.json({ success: true, message: "Invite declined" });
});

export default router;
