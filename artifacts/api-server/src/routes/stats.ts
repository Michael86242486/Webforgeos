import { Router, type IRouter } from "express";
import { db, projectsTable, stepLogsTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";
import { desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stats/dashboard", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;

  const [projects, logs] = await Promise.all([
    db.select().from(projectsTable).where(eq(projectsTable.userId, userId)),
    db.select({ count: count() }).from(stepLogsTable),
  ]);

  const totalProjects = projects.length;
  const activeDeployments = projects.filter(p => p.status === "ready" && p.deploymentUrl).length;
  const generatingNow = projects.filter(p => p.status === "generating" || p.status === "queued").length;
  const failedProjects = projects.filter(p => p.status === "failed").length;
  const totalLogsGenerated = Number(logs[0]?.count ?? 0);

  res.json({ totalProjects, activeDeployments, generatingNow, failedProjects, totalLogsGenerated });
});

router.get("/stats/recent-activity", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;

  const projects = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.userId, userId))
    .orderBy(desc(projectsTable.updatedAt))
    .limit(10);

  const activity = projects.map((p, i) => ({
    id: p.id * 10 + i,
    projectId: p.id,
    projectName: p.name,
    action: p.status === "ready" ? "Deployment complete" :
            p.status === "generating" ? "Generation in progress" :
            p.status === "failed" ? "Generation failed" : "Project queued",
    status: p.status,
    timestamp: p.updatedAt.toISOString(),
  }));

  res.json(activity);
});

export default router;
