import { db, projectsTable } from "@workspace/db";
import { eq, isNotNull, and } from "drizzle-orm";
import { logger } from "./logger";

export function startKeepAlivePinger() {
  const INTERVAL_MS = 20 * 60 * 1000; // 20 minutes

  async function pingAll() {
    try {
      const activeProjects = await db
        .select()
        .from(projectsTable)
        .where(and(eq(projectsTable.status, "ready"), isNotNull(projectsTable.deploymentUrl)));

      logger.info({ count: activeProjects.length }, "Keep-alive: pinging active deployments");

      for (const project of activeProjects) {
        if (!project.deploymentUrl) continue;
        const start = Date.now();
        try {
          const res = await fetch(project.deploymentUrl, {
            method: "GET",
            signal: AbortSignal.timeout(10000),
          });
          const latency = Date.now() - start;
          logger.info({ projectId: project.id, url: project.deploymentUrl, status: res.status, latencyMs: latency }, "Keep-alive ping success");
        } catch (e: any) {
          logger.warn({ projectId: project.id, url: project.deploymentUrl, error: e.message }, "Keep-alive ping failed");
        }
      }
    } catch (e: any) {
      logger.error({ err: e.message }, "Keep-alive pinger error");
    }
  }

  // Run immediately, then on interval
  pingAll();
  const handle = setInterval(pingAll, INTERVAL_MS);

  return () => clearInterval(handle);
}
