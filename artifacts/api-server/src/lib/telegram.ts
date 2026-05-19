import { callAI } from "./ai";
import { db, chatMessagesTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

const TELEGRAM_TOKEN = process.env["TELEGRAM_BOT_TOKEN"] ?? "8600399102:AAFZSMa4TQQLVVZuWR4O4SINGumpkmpcyX8";
const TELEGRAM_API = `https://api.telegram.org/bot${TELEGRAM_TOKEN}`;

interface TelegramMessage {
  message_id: number;
  from?: { id: number; username?: string; first_name?: string };
  chat: { id: number; type: string };
  text?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

// In-memory conversation history per Telegram chat_id
const conversations = new Map<number, Array<{ role: "user" | "assistant"; content: string }>>();

async function sendTelegramMessage(chatId: number, text: string): Promise<void> {
  const chunks = splitMessage(text);
  for (const chunk of chunks) {
    await fetch(`${TELEGRAM_API}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: chunk, parse_mode: "Markdown" }),
    }).catch(() => {});
  }
}

function splitMessage(text: string, maxLen = 4000): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let i = 0;
  while (i < text.length) {
    chunks.push(text.slice(i, i + maxLen));
    i += maxLen;
  }
  return chunks;
}

async function handleTelegramMessage(msg: TelegramMessage): Promise<void> {
  const chatId = msg.chat.id;
  const text = msg.text?.trim();
  if (!text) return;

  // Skip commands for now (just handle /start)
  if (text === "/start") {
    await sendTelegramMessage(
      chatId,
      `🔥 *Welcome to WebForge OS!*\n\nI'm FORGE, your AI engineering assistant. I can help you:\n\n• Design & build full-stack web applications\n• Generate production-ready code\n• Debug deployment issues\n• Architect scalable systems\n• Answer any technical question\n\nJust ask me anything! What would you like to build today?`
    );
    return;
  }

  if (text === "/clear") {
    conversations.delete(chatId);
    await sendTelegramMessage(chatId, "Conversation cleared! Start fresh anytime.");
    return;
  }

  if (text === "/help") {
    await sendTelegramMessage(
      chatId,
      `*FORGE Commands:*\n\n/start — Welcome message\n/clear — Clear conversation history\n/help — Show this help\n\nOr just chat naturally! I can:\n• Generate website code\n• Explain technical concepts\n• Help debug issues\n• Design system architecture\n• Generate images (say "generate image of...")`
    );
    return;
  }

  // Build conversation history
  const history = conversations.get(chatId) ?? [];
  history.push({ role: "user", content: text });
  if (history.length > 20) history.splice(0, history.length - 20);

  try {
    // Check for image generation request
    const imageMatch = text.match(/generate\s+(?:an?\s+)?image\s+(?:of\s+)?(.+)/i);
    if (imageMatch) {
      await sendTelegramMessage(chatId, "🎨 Generating your image...");
      const { generateImage } = await import("./ai");
      const imageUrl = await generateImage(imageMatch[1]);
      if (imageUrl) {
        await fetch(`${TELEGRAM_API}/sendPhoto`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, photo: imageUrl, caption: `Generated: ${imageMatch[1]}` }),
        }).catch(() => sendTelegramMessage(chatId, `Image URL: ${imageUrl}`));
      } else {
        await sendTelegramMessage(chatId, "Sorry, I couldn't generate that image. Please try a different description.");
      }
      history.push({ role: "assistant", content: "[Image generated]" });
      conversations.set(chatId, history);
      return;
    }

    const response = await callAI(history);
    history.push({ role: "assistant", content: response });
    conversations.set(chatId, history);

    await sendTelegramMessage(chatId, response);
  } catch (e: any) {
    logger.error({ err: e.message }, "Telegram AI error");
    await sendTelegramMessage(chatId, "Sorry, I encountered an error. Please try again in a moment.");
  }
}

let pollingOffset = 0;
let polling = false;

async function pollTelegram(): Promise<void> {
  if (polling) return;
  polling = true;

  const poll = async () => {
    try {
      const res = await fetch(
        `${TELEGRAM_API}/getUpdates?offset=${pollingOffset}&timeout=20&limit=10`,
        { signal: AbortSignal.timeout(30_000) }
      );
      if (!res.ok) {
        await new Promise(r => setTimeout(r, 5000));
        poll();
        return;
      }
      const data = await res.json() as { ok: boolean; result: TelegramUpdate[] };
      if (data.ok && data.result.length > 0) {
        for (const update of data.result) {
          pollingOffset = Math.max(pollingOffset, update.update_id + 1);
          if (update.message) {
            handleTelegramMessage(update.message).catch(e =>
              logger.error({ err: e.message }, "Telegram message handler error")
            );
          }
        }
      }
    } catch (e: any) {
      if (!e.message?.includes("aborted")) {
        logger.error({ err: e.message }, "Telegram poll error");
      }
      await new Promise(r => setTimeout(r, 3000));
    }
    poll();
  };

  poll();
  logger.info("Telegram bot polling started");
}

export function startTelegramBot(): void {
  if (!TELEGRAM_TOKEN) {
    logger.warn("TELEGRAM_BOT_TOKEN not set — Telegram bot disabled");
    return;
  }
  // Verify bot token first
  fetch(`${TELEGRAM_API}/getMe`)
    .then(r => r.json())
    .then((data: any) => {
      if (data.ok) {
        logger.info({ username: data.result?.username }, "Telegram bot connected");
        pollTelegram();
      } else {
        logger.warn({ err: data.description }, "Telegram bot token invalid");
      }
    })
    .catch(e => logger.error({ err: e.message }, "Telegram bot init failed"));
}
