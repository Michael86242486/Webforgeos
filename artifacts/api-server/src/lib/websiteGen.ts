import { db, websitesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

const LLM_BASE_URL = "https://aimodelapi.onrender.com/v1";
const LLM_TOKEN = "devx-jil1s5favekhajvjsm75vahuqmw1mcna";
const CHAT_MODEL = "llama-3.3-70b-instruct";
const IMAGE_MODEL = "image-gen";

const WEBSITE_SYSTEM_PROMPT = `You are an elite, award-winning web designer and developer. You generate ONLY raw HTML — no markdown, no code fences, no explanation. Just the raw HTML file.

CRITICAL RULES:
1. Output starts directly with <!DOCTYPE html> — nothing before it
2. Use Tailwind CSS via CDN for all styling
3. Use Font Awesome 6 icons via CDN
4. Use Google Fonts (Plus Jakarta Sans or Inter) via CDN
5. Generate REAL, compelling content — absolutely no "Lorem ipsum", no placeholder text
6. All content must be specific and relevant to the project described
7. Include working JavaScript for navigation, animations, interactivity
8. Make it VISUALLY STUNNING — gradients, glassmorphism, animations, shadows

ALWAYS include these CDN scripts in the <head>:
<script src="https://cdn.tailwindcss.com"></script>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800;900&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">

ALWAYS include this Tailwind config after the CDN script:
<script>
tailwind.config = {
  theme: {
    extend: {
      fontFamily: { sans: ['Plus Jakarta Sans', 'Inter', 'sans-serif'] },
      animation: {
        'fade-up': 'fadeUp 0.6s ease-out forwards',
        'fade-in': 'fadeIn 0.8s ease-out forwards',
        'float': 'float 6s ease-in-out infinite',
        'glow-pulse': 'glowPulse 3s ease-in-out infinite',
        'slide-in': 'slideIn 0.5s ease-out forwards',
        'gradient': 'gradient 8s ease infinite',
      },
      keyframes: {
        fadeUp: { '0%': { opacity: '0', transform: 'translateY(30px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        float: { '0%, 100%': { transform: 'translateY(0px)' }, '50%': { transform: 'translateY(-20px)' } },
        glowPulse: { '0%, 100%': { boxShadow: '0 0 20px rgba(99,102,241,0.4)' }, '50%': { boxShadow: '0 0 60px rgba(99,102,241,0.8)' } },
        slideIn: { '0%': { opacity: '0', transform: 'translateX(-20px)' }, '100%': { opacity: '1', transform: 'translateX(0)' } },
        gradient: { '0%, 100%': { backgroundPosition: '0% 50%' }, '50%': { backgroundPosition: '100% 50%' } },
      }
    }
  }
}
</script>`;

export async function generateWebsiteHtml(prompt: string): Promise<{ html: string; title: string }> {
  logger.info({ prompt: prompt.slice(0, 100) }, "Generating website HTML");

  const response = await fetch(`${LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LLM_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages: [
        { role: "system", content: WEBSITE_SYSTEM_PROMPT },
        {
          role: "user",
          content: `Build a complete, stunning, production-quality website for: ${prompt}

MANDATORY sections to include (ALL of them):
1. Fixed navigation bar with logo, nav links, CTA button, mobile hamburger menu
2. Hero section with large headline, subheadline, CTA buttons, animated visual element
3. Features/Services section with icon cards (3-6 features)
4. How it works / Process section (3-4 steps)
5. Pricing section (3 tiers: Free, Pro, Enterprise)
6. Testimonials section (3 testimonials with avatars made from initials)
7. FAQ section (4-5 questions)
8. Call-to-action banner
9. Footer with links, social icons, copyright

DESIGN REQUIREMENTS:
- Dark theme with deep navy/slate background (#0a0e1a or similar)
- Vibrant accent colors (indigo, violet, cyan gradient)
- Glassmorphism cards: backdrop-filter blur, rgba backgrounds, border opacity
- Gradient text for headings using CSS gradient + background-clip
- Smooth scroll behavior
- Scroll-triggered animations using IntersectionObserver
- Mobile hamburger menu with smooth toggle
- Floating/animated decorative elements in hero
- Hover effects on all interactive elements
- Professional box shadows and glows

JAVASCRIPT to include:
- Smooth scroll for nav links
- Mobile menu toggle
- IntersectionObserver for scroll animations
- Navbar background change on scroll
- Counter animation for stats
- FAQ accordion toggle

Output ONLY the raw HTML. Start directly with <!DOCTYPE html>`,
        },
      ],
      max_tokens: 6000,
      temperature: 0.8,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`AI API error ${response.status}: ${err}`);
  }

  const data = await response.json() as { choices: Array<{ message: { content: string } }> };
  let html = data.choices[0]?.message?.content ?? "";

  // Strip any markdown fences the AI might have added
  html = html.replace(/^```html?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  html = html.replace(/^```\s*/i, "").replace(/\s*```\s*$/, "").trim();

  // Find doctype if buried
  if (!html.toLowerCase().startsWith("<!doctype")) {
    const idx = html.toLowerCase().indexOf("<!doctype");
    if (idx > 0) html = html.slice(idx);
  }

  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const title = titleMatch?.[1]?.trim() ?? prompt.slice(0, 60);

  logger.info({ htmlLength: html.length, title }, "Website HTML generated");
  return { html, title };
}

export async function generateHeroImage(description: string): Promise<string | null> {
  try {
    const res = await fetch(`${LLM_BASE_URL}/images/generations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${LLM_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: IMAGE_MODEL, prompt: description, n: 1, size: "1024x1024" }),
    });
    if (!res.ok) return null;
    const data = await res.json() as { data?: Array<{ url?: string; b64_json?: string }> };
    return data.data?.[0]?.url ?? data.data?.[0]?.b64_json ?? null;
  } catch { return null; }
}

export async function saveWebsite(
  userId: number,
  projectId: number | null,
  prompt: string,
  html: string,
  title: string
): Promise<number> {
  const [row] = await db.insert(websitesTable).values({ userId, projectId, prompt, html, title }).returning({ id: websitesTable.id });
  return row.id;
}

export async function getWebsite(id: number) {
  const [row] = await db.select().from(websitesTable).where(eq(websitesTable.id, id));
  return row ?? null;
}

export function isWebsiteRequest(message: string): boolean {
  const lower = message.toLowerCase();
  const buildVerbs = /\b(build|create|make|design|generate|write|code|develop)\b/;
  const webNouns = /\b(website|web\s*site|web\s*app|web\s*application|landing\s*page|homepage|saas|portfolio|dashboard|blog|store|e[\s-]?commerce|app)\b/;
  return buildVerbs.test(lower) && webNouns.test(lower);
}

export function isFullProjectRequest(message: string): boolean {
  const lower = message.toLowerCase();
  const fullKeywords = /\b(full[\s-]?stack|complete|entire|full|whole|all|platform|system|with\s+backend|with\s+api|with\s+database|with\s+server)\b/;
  return isWebsiteRequest(message) && fullKeywords.test(lower);
}
