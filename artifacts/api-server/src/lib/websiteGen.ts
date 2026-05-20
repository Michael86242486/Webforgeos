import { db, websitesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

const LLM_BASE_URL = "https://aimodelapi.onrender.com/v1";
const LLM_TOKEN = "devx-jil1s5favekhajvjsm75vahuqmw1mcna";
const CHAT_MODEL = "llama-3.3-70b-instruct";

const WEBSITE_SYSTEM_PROMPT = `You are an elite web designer and developer. When asked to build a website, you generate ONLY a complete, self-contained HTML file — no explanations, no markdown, no code fences. Just raw HTML starting with <!DOCTYPE html>.

Your websites must be:
- Visually STUNNING with beautiful design (not generic/boring)
- Use Tailwind CSS via CDN for all styling
- Include Font Awesome icons via CDN
- Use Google Fonts via CDN for typography
- Fully responsive for mobile, tablet, and desktop
- Include smooth CSS animations and transitions
- Use glassmorphism, gradients, or other modern effects where appropriate
- Generate REAL, compelling content — no Lorem Ipsum, no placeholder text
- Include working JavaScript for interactivity
- Include ALL sections appropriate to the project (nav, hero, features, pricing, CTA, footer, etc.)

CDN links to always include:
<script src="https://cdn.tailwindcss.com"></script>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css"/>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>

Always include Tailwind config with custom colors:
<script>
  tailwind.config = {
    theme: {
      extend: {
        fontFamily: { sans: ['Plus Jakarta Sans', 'Inter', 'sans-serif'] },
        animation: {
          'float': 'float 6s ease-in-out infinite',
          'glow': 'glow 2s ease-in-out infinite',
        },
        keyframes: {
          float: { '0%, 100%': { transform: 'translateY(0px)' }, '50%': { transform: 'translateY(-20px)' } },
          glow: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '.6' } },
        }
      }
    }
  }
</script>

Output ONLY the raw HTML. No markdown. No explanation. Start directly with <!DOCTYPE html>.`;

export async function generateWebsiteHtml(prompt: string): Promise<{ html: string; title: string }> {
  logger.info({ prompt: prompt.slice(0, 100) }, "Generating website HTML");

  const response = await fetch(`${LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${LLM_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages: [
        { role: "system", content: WEBSITE_SYSTEM_PROMPT },
        {
          role: "user",
          content: `Build a complete, stunning, production-ready website for: ${prompt}

Requirements:
- Generate REAL content specific to this project
- Make it visually impressive and professional
- Include all appropriate sections
- Add working navigation (smooth scroll)
- Add mobile hamburger menu
- Use modern design trends (glassmorphism, gradients, animations)
- Every piece of text should be real and relevant to the project

Output ONLY the raw HTML starting with <!DOCTYPE html>`,
        },
      ],
      max_tokens: 8000,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`AI API error ${response.status}: ${err}`);
  }

  const data = await response.json() as { choices: Array<{ message: { content: string } }> };
  let html = data.choices[0]?.message?.content ?? "";

  // Strip markdown code fences if AI added them
  html = html.replace(/^```html?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  html = html.replace(/^```\s*/i, "").replace(/\s*```\s*$/, "").trim();

  // Ensure it starts with doctype
  if (!html.toLowerCase().startsWith("<!doctype")) {
    const doctypeIdx = html.toLowerCase().indexOf("<!doctype");
    if (doctypeIdx > 0) {
      html = html.slice(doctypeIdx);
    }
  }

  // Extract title from HTML
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const title = titleMatch?.[1]?.trim() ?? prompt.slice(0, 60);

  logger.info({ htmlLength: html.length, title }, "Website generated");
  return { html, title };
}

export async function saveWebsite(
  userId: number,
  projectId: number | null,
  prompt: string,
  html: string,
  title: string
): Promise<number> {
  const [row] = await db.insert(websitesTable).values({
    userId,
    projectId,
    prompt,
    html,
    title,
  }).returning({ id: websitesTable.id });
  return row.id;
}

export async function getWebsite(id: number) {
  const [row] = await db.select().from(websitesTable).where(eq(websitesTable.id, id));
  return row ?? null;
}

export function isWebsiteRequest(message: string): boolean {
  const patterns = [
    /build\s+(a\s+|me\s+a\s+|an?\s+)?website/i,
    /create\s+(a\s+|me\s+a\s+|an?\s+)?website/i,
    /make\s+(a\s+|me\s+a\s+|an?\s+)?website/i,
    /design\s+(a\s+|me\s+a\s+|an?\s+)?website/i,
    /generate\s+(a\s+|me\s+a\s+|an?\s+)?website/i,
    /build\s+(a\s+|me\s+a\s+|an?\s+)?web\s*(site|app|page|application)/i,
    /create\s+(a\s+|me\s+a\s+|an?\s+)?web\s*(site|app|page|application)/i,
    /make\s+(a\s+|me\s+a\s+|an?\s+)?web\s*(site|app|page|application)/i,
    /build\s+(a\s+|me\s+a\s+|an?\s+)?landing\s*page/i,
    /create\s+(a\s+|me\s+a\s+|an?\s+)?landing\s*page/i,
    /build\s+(a\s+|me\s+a\s+|an?\s+)?saas/i,
    /create\s+(a\s+|me\s+a\s+|an?\s+)?saas/i,
    /build\s+(a\s+|me\s+a\s+|an?\s+)?portfolio/i,
    /create\s+(a\s+|me\s+a\s+|an?\s+)?portfolio/i,
    /build\s+(a\s+|me\s+a\s+|an?\s+)?dashboard/i,
    /create\s+(a\s+|me\s+a\s+|an?\s+)?dashboard/i,
  ];
  return patterns.some(p => p.test(message));
}
