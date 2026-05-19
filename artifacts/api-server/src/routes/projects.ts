import { Router, type IRouter } from "express";
import { db, projectsTable, stepLogsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";
import { CreateProjectBody, GetProjectParams, DeleteProjectParams, GetProjectLogsParams, RegenerateProjectParams, PingProjectParams } from "@workspace/api-zod";
import { runGenerationPipeline } from "../lib/generation";
import { canViewProject, canEditProject, isProjectOwner, getProjectRole } from "../lib/rbac";

const router: IRouter = Router();

function formatProject(p: typeof projectsTable.$inferSelect) {
  return {
    id: p.id,
    userId: p.userId,
    name: p.name,
    description: p.description,
    prompt: p.prompt,
    frontend: p.frontend,
    backend: p.backend,
    database: p.database,
    status: p.status,
    deploymentUrl: p.deploymentUrl ?? null,
    generatedFiles: p.generatedFiles ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

// GET /projects — only own projects (collaborations accessed via project/:id directly)
router.get("/projects", requireAuth, async (req, res): Promise<void> => {
  const projects = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.userId, req.user!.id))
    .orderBy(desc(projectsTable.createdAt));
  res.json(projects.map(formatProject));
});

router.post("/projects", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [project] = await db.insert(projectsTable).values({
    ...parsed.data,
    userId: req.user!.id,
    status: "queued",
  }).returning();

  req.log.info({ projectId: project.id }, "Project created, starting generation");
  setImmediate(() => runGenerationPipeline(project.id));
  res.status(201).json(formatProject(project));
});

// GET /projects/:id — owner OR accepted member (viewer/editor)
router.get("/projects/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetProjectParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: "Invalid project ID" }); return; }

  const role = await getProjectRole(params.data.id, req.user!.id);
  if (!role) { res.status(404).json({ error: "Project not found" }); return; }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, params.data.id));

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }

  // Attach effective role so the frontend can gate actions
  res.json({ ...formatProject(project), myRole: role });
});

// DELETE /projects/:id — owner only
router.delete("/projects/:id", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteProjectParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: "Invalid project ID" }); return; }

  if (!(await isProjectOwner(params.data.id, req.user!.id))) {
    res.status(403).json({ error: "Only the project owner can delete it" });
    return;
  }

  const [project] = await db
    .delete(projectsTable)
    .where(eq(projectsTable.id, params.data.id))
    .returning();

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }

  res.json({ success: true, message: "Project deleted" });
});

// GET /projects/:id/logs — owner OR accepted member (viewer/editor can watch logs)
router.get("/projects/:id/logs", requireAuth, async (req, res): Promise<void> => {
  const params = GetProjectLogsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: "Invalid project ID" }); return; }

  if (!(await canViewProject(params.data.id, req.user!.id))) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const logs = await db
    .select()
    .from(stepLogsTable)
    .where(eq(stepLogsTable.projectId, params.data.id))
    .orderBy(stepLogsTable.createdAt);

  res.json(logs.map(l => ({
    id: l.id,
    projectId: l.projectId,
    step: l.step,
    message: l.message,
    level: l.level,
    createdAt: l.createdAt.toISOString(),
  })));
});

// POST /projects/:id/regenerate — owner OR editor (viewers cannot trigger regeneration)
router.post("/projects/:id/regenerate", requireAuth, async (req, res): Promise<void> => {
  const params = RegenerateProjectParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: "Invalid project ID" }); return; }

  if (!(await canEditProject(params.data.id, req.user!.id))) {
    res.status(403).json({ error: "Viewers cannot trigger regeneration — editor or owner access required" });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, params.data.id));

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }

  await db.update(projectsTable).set({ status: "queued", deploymentUrl: null }).where(eq(projectsTable.id, project.id));
  await db.delete(stepLogsTable).where(eq(stepLogsTable.projectId, project.id));
  setImmediate(() => runGenerationPipeline(project.id));

  const [updated] = await db.select().from(projectsTable).where(eq(projectsTable.id, project.id));
  req.log.info({ projectId: project.id, triggeredBy: req.user!.id }, "Regeneration triggered via RBAC");
  res.json(formatProject(updated));
});

// POST /projects/:id/ping — owner OR accepted member
router.post("/projects/:id/ping", requireAuth, async (req, res): Promise<void> => {
  const params = PingProjectParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: "Invalid project ID" }); return; }

  if (!(await canViewProject(params.data.id, req.user!.id))) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, params.data.id));

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }

  const url = project.deploymentUrl ?? "";
  if (!url) {
    res.json({ projectId: project.id, url: "", success: false, statusCode: null, latencyMs: null });
    return;
  }

  const start = Date.now();
  try {
    const pingRes = await fetch(url, { method: "GET", signal: AbortSignal.timeout(8000) });
    const latencyMs = Date.now() - start;
    res.json({ projectId: project.id, url, success: pingRes.ok, statusCode: pingRes.status, latencyMs });
  } catch {
    const latencyMs = Date.now() - start;
    res.json({ projectId: project.id, url, success: false, statusCode: null, latencyMs });
  }
});

export default router;
