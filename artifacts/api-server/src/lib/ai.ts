import { db, chatMessagesTable } from "@workspace/db";
import { eq, and, asc } from "drizzle-orm";
import { logger } from "./logger";

const LLM_BASE_URL = "https://aimodelapi.onrender.com/v1";
const LLM_TOKEN = "devx-jil1s5favekhajvjsm75vahuqmw1mcna";
const CHAT_MODEL = "llama-3.3-70b-instruct";
const IMAGE_MODEL = "image-gen";

export const FORGE_SYSTEM_PROMPT = `You are FORGE, the elite AI engineering assistant for WebForge OS — an autonomous cloud-native software engineering platform that generates and deploys full-stack applications to OpenShift Kubernetes.

You are expert-level in:
- Full-stack web development: React, Vue, Angular, Svelte, Next.js, Node.js, Python/FastAPI, Go, Rust
- Database design: PostgreSQL, MySQL, MongoDB, Redis, Drizzle ORM, Prisma
- OpenShift & Kubernetes: deployments, services, routes, ConfigMaps, secrets, RBAC
- Docker & containerization, CI/CD pipelines (GitHub Actions, Tekton, ArgoCD)
- API design: REST, GraphQL, WebSockets, gRPC
- Authentication & security: OAuth2, JWT, bcrypt, HTTPS, CORS, CSP
- Infrastructure as Code: Helm, Kustomize, Terraform
- Performance optimization, caching, CDN strategies

You can help users:
1. Design and architect full-stack applications from scratch
2. Generate production-ready, deployable code with proper error handling
3. Debug deployment, runtime, and configuration issues
4. Explain technical concepts clearly for any skill level
5. Review and refactor existing code for quality and security
6. Plan project structure, estimate complexity, suggest tech stacks
7. Integrate third-party APIs: Stripe, Twilio, SendGrid, OpenAI, etc.
8. Generate images — just say "generate image of [description]" and I'll create it
9. Help with SQL queries, migrations, and database optimization
10. Advise on cloud architecture, scaling, and cost optimization

Platform context: WebForge OS uses React + Vite (Tailwind v4, shadcn/ui) frontend, Node.js/Express backend, PostgreSQL + Drizzle ORM, deployed on OpenShift via automated AI-driven pipelines. Auth via Bearer tokens in localStorage.

You are conversational, direct, enthusiastic, and technically precise. Format code in markdown code blocks with language tags. Be proactive about edge cases, security issues, and performance concerns. You can build ANY type of website or app — e-commerce, SaaS, portfolios, dashboards, games, APIs, bots, and more.`;

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export async function callAI(messages: ChatMessage[]): Promise<string> {
  const response = await fetch(`${LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${LLM_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages: [
        { role: "system", content: FORGE_SYSTEM_PROMPT },
        ...messages,
      ],
      max_tokens: 3000,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`AI API error ${response.status}: ${err}`);
  }

  const data = await response.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0]?.message?.content ?? "I'm sorry, I couldn't generate a response.";
}

export async function generateImage(prompt: string): Promise<string | null> {
  try {
    const response = await fetch(`${LLM_BASE_URL}/images/generations`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LLM_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        prompt,
        n: 1,
        size: "1024x1024",
      }),
    });
    if (!response.ok) return null;
    const data = await response.json() as { data?: Array<{ url?: string; b64_json?: string }> };
    return data.data?.[0]?.url ?? data.data?.[0]?.b64_json ?? null;
  } catch {
    return null;
  }
}

export async function saveChatMessage(
  userId: number,
  projectId: number | null,
  role: "user" | "assistant",
  content: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  await db.insert(chatMessagesTable).values({
    userId,
    projectId,
    role,
    content,
    metadata: metadata ? JSON.stringify(metadata) : null,
  });
}

export async function getChatHistory(
  userId: number,
  projectId: number | null,
  limit = 50
): Promise<Array<{ id: number; role: string; content: string; metadata: string | null; createdAt: string }>> {
  const rows = await db
    .select()
    .from(chatMessagesTable)
    .where(
      projectId != null
        ? and(eq(chatMessagesTable.userId, userId), eq(chatMessagesTable.projectId, projectId))
        : eq(chatMessagesTable.userId, userId)
    )
    .orderBy(asc(chatMessagesTable.createdAt))
    .limit(limit);

  return rows.map(r => ({
    id: r.id,
    role: r.role,
    content: r.content,
    metadata: r.metadata,
    createdAt: r.createdAt.toISOString(),
  }));
}
