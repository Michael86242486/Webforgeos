import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useParams } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useListProjects } from "@workspace/api-client-react";
import {
  Send, Bot, User, Sparkles, Code2, Globe, Image, Layers,
  Trash2, ChevronDown, Zap, Copy, Check, ExternalLink
} from "lucide-react";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrl?: string | null;
  createdAt: string;
}

interface HistoryMsg {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  { icon: Code2, text: "Build a React landing page with hero section and CTA" },
  { icon: Globe, text: "Create a REST API with Node.js and PostgreSQL" },
  { icon: Image, text: "Generate an image of a futuristic dashboard UI" },
  { icon: Sparkles, text: "Design a SaaS pricing page with three tiers" },
  { icon: Layers, text: "Help me architect a microservices backend" },
  { icon: Zap, text: "Write a Dockerfile for a Node.js + React monorepo" },
];

function renderMarkdown(text: string): string {
  return text
    .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre class="bg-[#0a0e17] border border-border rounded-lg p-3 overflow-x-auto my-2 text-sm font-mono text-green-400"><code>$2</code></pre>')
    .replace(/`([^`]+)`/g, '<code class="bg-secondary px-1.5 py-0.5 rounded text-xs font-mono text-blue-400">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em class='text-muted-foreground'>$1</em>")
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-bold mt-3 mb-1">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold mt-4 mb-2">$2</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-4 mb-2">$1</h1>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc text-sm">$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4 list-decimal text-sm">$2</li>')
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="rounded-lg max-w-full my-2 border border-border" />')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" class="text-primary hover:underline">$1</a>')
    .replace(/\n\n/g, '</p><p class="mt-2">')
    .replace(/\n/g, "<br/>");
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="absolute top-2 right-2 p-1.5 rounded bg-secondary/80 hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
    >
      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
    </button>
  );
}

function MessageBubble({ msg }: { msg: ChatMsg }) {
  const isUser = msg.role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
    >
      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
        isUser ? "bg-primary/20 border border-primary/30" : "bg-blue-500/20 border border-blue-500/30"
      }`}>
        {isUser ? <User className="w-4 h-4 text-primary" /> : <Bot className="w-4 h-4 text-blue-400" />}
      </div>
      <div className={`flex-1 max-w-[85%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1`}>
        <div className={`relative group rounded-xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "bg-primary/15 border border-primary/20 text-foreground"
            : "bg-card border border-border"
        }`}>
          {isUser ? (
            <p className="whitespace-pre-wrap">{msg.content}</p>
          ) : (
            <div className="relative">
              <CopyButton text={msg.content} />
              <div
                className="prose-sm max-w-none leading-relaxed"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
              />
            </div>
          )}
        </div>
        <span className="text-xs text-muted-foreground/50 px-1">
          {new Date(msg.createdAt).toLocaleTimeString()}
        </span>
      </div>
    </motion.div>
  );
}

function TypingIndicator() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
      <div className="w-8 h-8 rounded-full flex items-center justify-center bg-blue-500/20 border border-blue-500/30">
        <Bot className="w-4 h-4 text-blue-400" />
      </div>
      <div className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-1.5">
        {[0, 1, 2].map(i => (
          <motion.div
            key={i}
            className="w-1.5 h-1.5 bg-blue-400 rounded-full"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </div>
    </motion.div>
  );
}

export default function Chat() {
  const params = useParams<{ projectId?: string }>();
  const projectId = params.projectId ? parseInt(params.projectId, 10) : null;
  const [, setLocation] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const { data: projects } = useListProjects();

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(projectId);
  const [showProjectPicker, setShowProjectPicker] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const selectedProject = projects?.find(p => p.id === selectedProjectId);

  useEffect(() => {
    if (!isAuthenticated) setLocation("/login");
  }, [isAuthenticated]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const loadHistory = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingHistory(true);
    try {
      const url = selectedProjectId
        ? `/api/chat?projectId=${selectedProjectId}&limit=50`
        : "/api/chat?limit=50";
      const token = localStorage.getItem("webforge_token");
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as Array<{
          id: number; role: string; content: string; metadata: string | null; createdAt: string;
        }>;
        setMessages(data.map(m => ({
          id: String(m.id),
          role: m.role as "user" | "assistant",
          content: m.content,
          imageUrl: m.metadata ? (() => { try { return JSON.parse(m.metadata)?.imageUrl ?? null; } catch { return null; } })() : null,
          createdAt: m.createdAt,
        })));
      }
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false);
    }
  }, [isAuthenticated, selectedProjectId]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  async function handleSend() {
    const msg = input.trim();
    if (!msg || sending) return;

    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      content: msg,
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setSending(true);

    const history: HistoryMsg[] = messages.slice(-20).map(m => ({ role: m.role, content: m.content }));

    try {
      const token = localStorage.getItem("webforge_token");
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: msg, projectId: selectedProjectId, history }),
      });

      if (!res.ok) {
        const err = await res.json() as { error?: string };
        throw new Error(err.error ?? "Request failed");
      }

      const data = await res.json() as { reply: string; imageUrl: string | null };
      const assistantMsg: ChatMsg = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: data.reply,
        imageUrl: data.imageUrl,
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (e: any) {
      toast({ title: "Send failed", description: e.message, variant: "destructive" });
      setMessages(prev => prev.filter(m => m.id !== userMsg.id));
    } finally {
      setSending(false);
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }

  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function clearHistory() {
    setMessages([]);
  }

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Sidebar */}
      <div className="w-64 shrink-0 border-r border-border flex flex-col bg-card/30 hidden md:flex">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center">
              <Bot className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-bold">FORGE AI</p>
              <p className="text-xs text-muted-foreground">Your engineering assistant</p>
            </div>
          </div>
          <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 text-xs gap-1">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse inline-block" />
            Powered by Llama 3.3 70B
          </Badge>
        </div>

        {/* Project context */}
        <div className="p-3 border-b border-border">
          <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono mb-2">Context</p>
          <button
            onClick={() => setShowProjectPicker(v => !v)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-secondary/50 hover:bg-secondary text-sm transition-colors"
            data-testid="button-project-picker"
          >
            <span className="truncate text-left">
              {selectedProject ? selectedProject.name : "Global — no project"}
            </span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
          </button>
          <AnimatePresence>
            {showProjectPicker && (
              <motion.div
                initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden mt-1"
              >
                <div className="bg-card border border-border rounded-lg overflow-hidden">
                  <button
                    onClick={() => { setSelectedProjectId(null); setShowProjectPicker(false); }}
                    className={`w-full text-left px-3 py-2 text-xs hover:bg-secondary transition-colors ${!selectedProjectId ? "text-primary" : "text-muted-foreground"}`}
                  >
                    Global (no project)
                  </button>
                  {projects?.map(p => (
                    <button
                      key={p.id}
                      onClick={() => { setSelectedProjectId(p.id); setShowProjectPicker(false); }}
                      className={`w-full text-left px-3 py-2 text-xs hover:bg-secondary transition-colors truncate ${selectedProjectId === p.id ? "text-primary" : "text-foreground"}`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Project quick info */}
        {selectedProject && (
          <div className="p-3 border-b border-border space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Status</span>
              <Badge className={`text-xs ${
                selectedProject.status === "ready" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" :
                selectedProject.status === "generating" ? "bg-blue-500/10 text-blue-400 border-blue-500/30" :
                "bg-secondary text-muted-foreground border-border"
              }`}>{selectedProject.status}</Badge>
            </div>
            {selectedProject.deploymentUrl && (
              <a
                href={selectedProject.deploymentUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 text-xs text-primary hover:underline truncate"
              >
                <ExternalLink className="w-3 h-3 shrink-0" />
                {selectedProject.deploymentUrl.replace("https://", "")}
              </a>
            )}
            <div className="flex gap-1">
              <button
                onClick={() => setLocation(`/workspace/${selectedProject.id}`)}
                className="flex-1 text-xs px-2 py-1.5 rounded bg-secondary hover:bg-secondary/80 text-muted-foreground transition-colors"
              >
                Console
              </button>
              {selectedProject.deploymentUrl && (
                <button
                  onClick={() => setLocation(`/preview/${selectedProject.id}`)}
                  className="flex-1 text-xs px-2 py-1.5 rounded bg-secondary hover:bg-secondary/80 text-muted-foreground transition-colors"
                >
                  Preview
                </button>
              )}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="p-3 mt-auto border-t border-border">
          <button
            onClick={clearHistory}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            data-testid="button-clear-chat"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear conversation
          </button>
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Chat header */}
        <div className="px-6 py-3 border-b border-border bg-card/20 flex items-center gap-3 shrink-0">
          <Bot className="w-5 h-5 text-primary" />
          <div>
            <h1 className="text-sm font-bold">FORGE — AI Engineering Assistant</h1>
            <p className="text-xs text-muted-foreground">
              {selectedProject ? `Project: ${selectedProject.name}` : "Global workspace — no project selected"}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Badge className="bg-blue-500/10 text-blue-400 border-blue-500/30 text-xs hidden md:flex">
              Llama 3.3 70B
            </Badge>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
          {loadingHistory ? (
            <div className="space-y-4">
              {[0, 1, 2].map(i => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
            </div>
          ) : messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center h-full text-center py-12"
            >
              <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-4">
                <Bot className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-bold mb-2">What will you build today?</h2>
              <p className="text-sm text-muted-foreground mb-8 max-w-md">
                I'm FORGE — your AI engineering assistant. I can build full-stack apps, generate code, debug issues, design systems, create images, and more.
              </p>
              <div className="grid sm:grid-cols-2 gap-2 max-w-xl w-full">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => { setInput(s.text); textareaRef.current?.focus(); }}
                    className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-card/80 text-left transition-colors group"
                    data-testid={`suggestion-${i}`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-secondary flex items-center justify-center shrink-0 group-hover:bg-primary/10 transition-colors">
                      <s.icon className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary" />
                    </div>
                    <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors line-clamp-2">{s.text}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)
          )}

          {sending && <TypingIndicator />}
          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div className="px-6 py-4 border-t border-border bg-card/20 shrink-0">
          {selectedProject?.deploymentUrl && (
            <div className="flex items-center gap-2 mb-3 p-2 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse shrink-0" />
              <span className="text-xs text-emerald-400 truncate flex-1">
                Live: <a href={selectedProject.deploymentUrl} target="_blank" rel="noreferrer" className="hover:underline">{selectedProject.deploymentUrl}</a>
              </span>
              <a href={selectedProject.deploymentUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="w-3 h-3 text-emerald-400" />
              </a>
            </div>
          )}
          <div className="flex gap-3 items-end">
            <div className="flex-1 relative">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Ask FORGE anything — build a website, generate code, design a system, create an image..."
                className="min-h-[60px] max-h-[200px] resize-none bg-card border-border text-sm pr-3 font-mono"
                disabled={sending}
                autoFocus
                data-testid="chat-input"
              />
            </div>
            <Button
              onClick={handleSend}
              disabled={!input.trim() || sending}
              className="h-[60px] w-[60px] shrink-0 p-0"
              data-testid="button-send"
            >
              {sending ? (
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>
                  <Sparkles className="w-5 h-5" />
                </motion.div>
              ) : (
                <Send className="w-5 h-5" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground/50 mt-2 text-center">
            Enter to send · Shift+Enter for new line · "generate image of [desc]" for images
          </p>
        </div>
      </div>
    </div>
  );
}
