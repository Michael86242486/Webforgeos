import { Router, type IRouter } from "express";
import { requireAuth } from "../middlewares/requireAuth";
import { callAI, generateImage, saveChatMessage, getChatHistory } from "../lib/ai";
import { canViewProject } from "../lib/rbac";
import { generateWebsiteHtml, saveWebsite, getWebsite, isWebsiteRequest } from "../lib/websiteGen";

const router: IRouter = Router();

// GET /website/:id — serve generated website HTML (public, no auth required)
router.get("/website/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).send("Invalid ID"); return; }

  const website = await getWebsite(id);
  if (!website) { res.status(404).send("Website not found"); return; }

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.send(website.html);
});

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

  if (projectId) {
    if (!(await canViewProject(projectId, uid))) {
      res.status(403).json({ error: "Access denied" });
      return;
    }
  }

  await saveChatMessage(uid, projectId ?? null, "user", message);

  // ── IMAGE GENERATION ──────────────────────────────────────────────────────
  const imageMatch = message.match(/generate\s+(?:an?\s+)?image\s+(?:of\s+)?(.+)/i);
  if (imageMatch) {
    const imageUrl = await generateImage(imageMatch[1]);
    const assistantContent = imageUrl
      ? `Here's your generated image!\n\n![Generated Image](${imageUrl})\n\n*Prompt: ${imageMatch[1]}*`
      : "Sorry, I couldn't generate that image. Please try a different description.";
    await saveChatMessage(uid, projectId ?? null, "assistant", assistantContent, imageUrl ? { imageUrl } : undefined);
    res.json({ reply: assistantContent, imageUrl: imageUrl ?? null, websiteId: null });
    return;
  }

  // ── WEBSITE GENERATION ────────────────────────────────────────────────────
  if (isWebsiteRequest(message)) {
    await saveChatMessage(uid, projectId ?? null, "assistant",
      "🔨 **Building your website...** I'm generating a complete, stunning website with real content. This takes about 30 seconds.",
      { type: "building" }
    );

    let websiteId: number | null = null;
    let websiteTitle = "";
    let buildReply = "";

    try {
      const { html, title } = await generateWebsiteHtml(message);
      websiteTitle = title;
      websiteId = await saveWebsite(uid, projectId ?? null, message, html, title);
      req.log.info({ userId: uid, websiteId, htmlLength: html.length }, "Website generated in chat");

      buildReply = `✅ **Your website is ready!** I built "${websiteTitle}" — a complete, production-ready website with real content, modern design, animations, and full responsive layout.

**What's included:**
- 🎨 Modern glassmorphism design with gradients and animations
- 📱 Fully responsive (mobile, tablet, desktop)  
- ⚡ Interactive navigation with smooth scrolling
- 🖼️ All sections: hero, features, pricing, testimonials, footer
- 💻 Real content tailored to your project

You can see the live preview below. Want me to adjust the design, add more sections, or change anything?`;

      await saveChatMessage(uid, projectId ?? null, "assistant", buildReply, { websiteId, type: "website" });
    } catch (e: any) {
      req.log.error({ err: e.message }, "Website generation failed");
      buildReply = `Sorry, I encountered an error building your website: ${e.message?.slice(0, 100)}. Please try again.`;
      await saveChatMessage(uid, projectId ?? null, "assistant", buildReply);
    }

    res.json({ reply: buildReply, imageUrl: null, websiteId });
    return;
  }

  // ── STANDARD AI CHAT ──────────────────────────────────────────────────────
  const messages: Array<{ role: "user" | "assistant"; content: string }> = [
    ...history.slice(-20),
    { role: "user", content: message },
  ];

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
  res.json({ reply, imageUrl: null, websiteId: null });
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
