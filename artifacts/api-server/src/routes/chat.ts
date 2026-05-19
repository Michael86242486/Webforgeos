import { Router, type IRouter } from "express";
import { requireAuth } from "../middlewares/requireAuth";
import { callAI, generateImage, saveChatMessage, getChatHistory } from "../lib/ai";
import { canViewProject } from "../lib/rbac";

const router: IRouter = Router();

// POST /chat — global or project-scoped AI chat
router.post("/chat", requireAuth, async (req, res): Promise<void> => {
  const { message, projectId, history = [] } = req.body as {
    message: string;
    projectId?: number;
    history?: Array<{ role: "user" | "assistant"; content: string }>;
  };

  if (!message?.trim()) {
    res.status(400).json({ error: "Message is required" });
    return;
  }

  const uid = req.user!.id;

  // If project-scoped, verify access
  if (projectId) {
    if (!(await canViewProject(projectId, uid))) {
      res.status(403).json({ error: "Access denied" });
      return;
    }
  }

  // Check for image generation request
  const imageMatch = message.match(/generate\s+(?:an?\s+)?image\s+(?:of\s+)?(.+)/i);
  if (imageMatch) {
    await saveChatMessage(uid, projectId ?? null, "user", message);
    const imageUrl = await generateImage(imageMatch[1]);
    const assistantContent = imageUrl
      ? `Here's your generated image!\n\n![Generated Image](${imageUrl})\n\n*Prompt: ${imageMatch[1]}*`
      : "Sorry, I couldn't generate that image. Please try a different description.";
    await saveChatMessage(uid, projectId ?? null, "assistant", assistantContent, imageUrl ? { imageUrl } : undefined);
    res.json({ reply: assistantContent, imageUrl: imageUrl ?? null });
    return;
  }

  // Build conversation with provided history
  const messages: Array<{ role: "user" | "assistant"; content: string }> = [
    ...history.slice(-20),
    { role: "user", content: message },
  ];

  await saveChatMessage(uid, projectId ?? null, "user", message);

  let reply: string;
  try {
    reply = await callAI(messages);
  } catch (e: any) {
    req.log.error({ err: e.message }, "AI chat error");
    res.status(503).json({ error: "AI service temporarily unavailable. Please try again." });
    return;
  }

  await saveChatMessage(uid, projectId ?? null, "assistant", reply);
  req.log.info({ userId: uid, projectId }, "Chat message processed");
  res.json({ reply, imageUrl: null });
});

// GET /chat — get chat history (global or project-scoped)
router.get("/chat", requireAuth, async (req, res): Promise<void> => {
  const projectId = req.query.projectId ? parseInt(req.query.projectId as string, 10) : null;
  const limit = Math.min(parseInt(req.query.limit as string || "50", 10), 100);

  if (projectId && !(await canViewProject(projectId, req.user!.id))) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const history = await getChatHistory(req.user!.id, projectId, limit);
  res.json(history);
});

// GET /projects/:id/audit — audit log for a project
router.get("/projects/:id/audit", requireAuth, async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid project ID" }); return; }

  if (!(await canViewProject(projectId, req.user!.id))) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const { getProjectAuditLog } = await import("../lib/audit");
  const log = await getProjectAuditLog(projectId);
  res.json(log);
});

export default router;
