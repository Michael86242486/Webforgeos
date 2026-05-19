import { Router, type IRouter } from "express";
import { db, projectsTable, stepLogsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";
import { CreateProjectBody, GetProjectParams, DeleteProjectParams, GetProjectLogsParams, RegenerateProjectParams, PingProjectParams } from "@workspace/api-zod";
import { runGenerationPipeline } from "../lib/generation";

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

  // Fire and forget — run async pipeline
  setImmediate(() => runGenerationPipeline(project.id));

  res.status(201).json(formatProject(project));
});

router.get("/projects/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, params.data.id), eq(projectsTable.userId, req.user!.id)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.json(formatProject(project));
});

router.delete("/projects/:id", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const [project] = await db
    .delete(projectsTable)
    .where(and(eq(projectsTable.id, params.data.id), eq(projectsTable.userId, req.user!.id)))
    .returning();

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.json({ success: true, message: "Project deleted" });
});

router.get("/projects/:id/logs", requireAuth, async (req, res): Promise<void> => {
  const params = GetProjectLogsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  // Verify ownership
  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, params.data.id), eq(projectsTable.userId, req.user!.id)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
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

router.post("/projects/:id/regenerate", requireAuth, async (req, res): Promise<void> => {
  const params = RegenerateProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, params.data.id), eq(projectsTable.userId, req.user!.id)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  // Reset to queued
  await db.update(projectsTable).set({ status: "queued", deploymentUrl: null }).where(eq(projectsTable.id, project.id));

  // Clear old logs
  await db.delete(stepLogsTable).where(eq(stepLogsTable.projectId, project.id));

  // Restart pipeline
  setImmediate(() => runGenerationPipeline(project.id));

  const [updated] = await db.select().from(projectsTable).where(eq(projectsTable.id, project.id));
  res.json(formatProject(updated));
});

router.post("/projects/:id/ping", requireAuth, async (req, res): Promise<void> => {
  const params = PingProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, params.data.id), eq(projectsTable.userId, req.user!.id)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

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
  } catch (e: any) {
    const latencyMs = Date.now() - start;
    res.json({ projectId: project.id, url, success: false, statusCode: null, latencyMs });
  }
});

export default router;
