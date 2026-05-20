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
  Trash2, ChevronDown, Zap, Copy, Check, ExternalLink,
  Monitor, Maximize2, RefreshCw, X, Layout, Smartphone, Tablet
} from "lucide-react";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrl?: string | null;
  websiteId?: number | null;
  metadata?: { websiteId?: number; imageUrl?: string; type?: string } | null;
  createdAt: string;
}

interface HistoryMsg {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  { icon: Layout, text: "Build a stunning SaaS landing page for a project management tool" },
  { icon: Globe, text: "Create a modern portfolio website for a full-stack developer" },
  { icon: Sparkles, text: "Build a SkillForge AI learning platform with beautiful UI" },
  { icon: Code2, text: "Create a React dashboard with glassmorphism design" },
  { icon: Image, text: "Generate an image of a futuristic cyberpunk city" },
  { icon: Zap, text: "Build an e-commerce store homepage for luxury watches" },
];

function renderMarkdown(text: string): string {
  return text
    .replace(/```(\w+)?\n([\s\S]*?)```/g, (_, lang, code) =>
      `<pre class="bg-[#0a0e17] border border-slate-700 rounded-lg p-4 overflow-x-auto my-3 text-sm font-mono text-emerald-400 leading-relaxed"><code>${code.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code></pre>`
    )
    .replace(/`([^`]+)`/g, '<code class="bg-slate-800 px-1.5 py-0.5 rounded text-xs font-mono text-blue-400">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong class='text-white'>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em class='text-slate-400'>$1</em>")
    .replace(/^### (.+)$/gm, '<h3 class="text-sm font-bold mt-4 mb-1.5 text-white">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-base font-bold mt-4 mb-2 text-white">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-lg font-bold mt-4 mb-2 text-white">$1</h1>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc text-sm mt-0.5">$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4 list-decimal text-sm mt-0.5">$2</li>')
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="rounded-xl max-w-full my-3 border border-slate-700 shadow-lg" />')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" class="text-blue-400 hover:underline">$1</a>')
    .replace(/\n\n/g, '</p><p class="mt-3">')
    .replace(/\n/g, "<br/>");
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="p-1.5 rounded-md bg-slate-700/60 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
      title="Copy to clipboard"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

type ViewportSize = "desktop" | "tablet" | "mobile";
const VIEWPORT_WIDTHS: Record<ViewportSize, string> = {
  desktop: "100%",
  tablet: "768px",
  mobile: "390px",
};

function WebsitePreview({ websiteId, title }: { websiteId: number; title?: string }) {
  const [viewport, setViewport] = useState<ViewportSize>("desktop");
  const [fullscreen, setFullscreen] = useState(false);
  const previewUrl = `/api/website/${websiteId}`;

  const inner = (
    <div className={`${fullscreen ? "fixed inset-0 z-50 bg-[#0a0e17] flex flex-col" : "rounded-xl overflow-hidden border border-slate-700"}`}>
      {/* Preview toolbar */}
      <div className={`flex items-center gap-2 px-3 py-2 bg-slate-900 border-b border-slate-700 ${fullscreen ? "" : "rounded-t-xl"}`}>
        <div className="flex gap-1.5 mr-2">
          <span className="w-3 h-3 rounded-full bg-red-500/70" />
          <span className="w-3 h-3 rounded-full bg-yellow-500/70" />
          <span className="w-3 h-3 rounded-full bg-emerald-500/70" />
        </div>
        <span className="flex-1 text-xs text-slate-500 font-mono truncate">{title ?? `Website #${websiteId}`}</span>
        <div className="flex items-center gap-1">
          {(["desktop", "tablet", "mobile"] as ViewportSize[]).map(v => {
            const icons = { desktop: Monitor, tablet: Tablet, mobile: Smartphone };
            const Icon = icons[v];
            return (
              <button
                key={v}
                onClick={() => setViewport(v)}
                className={`p-1 rounded transition-colors ${viewport === v ? "text-blue-400 bg-blue-500/10" : "text-slate-500 hover:text-white"}`}
                title={v}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
          <a href={previewUrl} target="_blank" rel="noreferrer" className="p-1 rounded text-slate-500 hover:text-white transition-colors ml-1" title="Open in new tab">
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button onClick={() => setFullscreen(v => !v)} className="p-1 rounded text-slate-500 hover:text-white transition-colors" title={fullscreen ? "Exit fullscreen" : "Fullscreen"}>
            {fullscreen ? <X className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* iFrame */}
      <div className={`bg-slate-950 flex justify-center overflow-auto ${fullscreen ? "flex-1" : "h-[420px]"}`}>
        <div style={{ width: VIEWPORT_WIDTHS[viewport], transition: "width 0.3s ease", minWidth: 0, flexShrink: 0 }} className="h-full">
          <iframe
            src={previewUrl}
            className="w-full h-full border-0"
            title={title ?? `Website preview`}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          />
        </div>
      </div>
    </div>
  );

  return (
    <>
      {inner}
      {fullscreen && <div className="fixed inset-0 z-40 bg-black/70" onClick={() => setFullscreen(false)} />}
    </>
  );
}

function MessageBubble({ msg }: { msg: ChatMsg }) {
  const isUser = msg.role === "user";
  const websiteId = msg.websiteId ?? msg.metadata?.websiteId ?? null;
  const isBuilding = msg.metadata?.type === "building";

  if (isBuilding) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-blue-500/20 border border-blue-500/30 shrink-0 mt-0.5">
          <Bot className="w-4 h-4 text-blue-400" />
        </div>
        <div className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-3">
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}>
            <RefreshCw className="w-4 h-4 text-blue-400" />
          </motion.div>
          <span className="text-sm text-slate-300">Building your website with AI...</span>
        </div>
      </motion.div>
    );
  }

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
      <div className={`flex-1 min-w-0 ${isUser ? "items-end" : "items-start"} flex flex-col gap-2`}>
        <div className={`relative group rounded-xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "bg-primary/15 border border-primary/20 max-w-[85%]"
            : "bg-card border border-border w-full"
        }`}>
          {isUser ? (
            <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
          ) : (
            <div className="relative">
              <div className="absolute top-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <CopyButton text={msg.content} />
              </div>
              <div
                className="text-sm leading-relaxed max-w-none"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
              />
            </div>
          )}
        </div>

        {/* Website Preview */}
        {websiteId && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }}
            className="w-full"
          >
            <WebsitePreview websiteId={websiteId} title={msg.content.match(/"([^"]+)"/)?.[1]} />
          </motion.div>
        )}

        <span className="text-xs text-muted-foreground/40 px-1">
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
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.12 }}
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
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const { data: projects } = useListProjects();

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(projectId);
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [buildingWebsite, setBuildingWebsite] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const selectedProject = projects?.find(p => p.id === selectedProjectId);

  useEffect(() => {
    if (!isAuthenticated) setLocation("/login");
  }, [isAuthenticated]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending, buildingWebsite]);

  const loadHistory = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingHistory(true);
    try {
      const url = selectedProjectId
        ? `/api/chat?projectId=${selectedProjectId}&limit=50`
        : "/api/chat?limit=50";
      const token = localStorage.getItem("webforge_token");
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json() as Array<{
          id: number; role: string; content: string; metadata: string | null; createdAt: string;
        }>;
        setMessages(data.map(m => {
          let meta: ChatMsg["metadata"] = null;
          try { meta = m.metadata ? JSON.parse(m.metadata) : null; } catch {}
          return {
            id: String(m.id),
            role: m.role as "user" | "assistant",
            content: m.content,
            imageUrl: meta?.imageUrl ?? null,
            websiteId: meta?.websiteId ?? null,
            metadata: meta,
            createdAt: m.createdAt,
          };
        }));
      }
    } catch { /* ignore */ }
    finally { setLoadingHistory(false); }
  }, [isAuthenticated, selectedProjectId]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  // Detect website build request to show building indicator
  function isWebsiteMsg(msg: string): boolean {
    return /build|create|make|design|generate/.test(msg.toLowerCase()) &&
      /website|web\s*(site|app|page|application)|landing\s*page|saas|portfolio|dashboard/i.test(msg);
  }

  async function handleSend() {
    const msg = input.trim();
    if (!msg || sending) return;

    const willBuildWebsite = isWebsiteMsg(msg);

    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      content: msg,
      createdAt: new Date().toISOString(),
    };

    // Add a building indicator message immediately if website request
    const buildingMsg: ChatMsg | null = willBuildWebsite ? {
      id: `b-${Date.now()}`,
      role: "assistant",
      content: "Building your website...",
      metadata: { type: "building" },
      createdAt: new Date().toISOString(),
    } : null;

    setMessages(prev => willBuildWebsite ? [...prev, userMsg, buildingMsg!] : [...prev, userMsg]);
    setInput("");
    setSending(true);
    if (willBuildWebsite) setBuildingWebsite(true);

    const history: HistoryMsg[] = messages.slice(-20).map(m => ({ role: m.role, content: m.content }));

    try {
      const token = localStorage.getItem("webforge_token");
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: msg, projectId: selectedProjectId, history }),
      });

      if (!res.ok) {
        const err = await res.json() as { error?: string };
        throw new Error(err.error ?? "Request failed");
      }

      const data = await res.json() as { reply: string; imageUrl: string | null; websiteId: number | null };

      // Remove building indicator, add actual response
      setMessages(prev => {
        const filtered = buildingMsg ? prev.filter(m => m.id !== buildingMsg.id) : prev;
        return [...filtered, {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          imageUrl: data.imageUrl,
          websiteId: data.websiteId,
          metadata: data.websiteId ? { websiteId: data.websiteId, type: "website" } : null,
          createdAt: new Date().toISOString(),
        }];
      });
    } catch (e: any) {
      toast({ title: "Send failed", description: e.message, variant: "destructive" });
      setMessages(prev => {
        let filtered = prev.filter(m => m.id !== userMsg.id);
        if (buildingMsg) filtered = filtered.filter(m => m.id !== buildingMsg.id);
        return filtered;
      });
    } finally {
      setSending(false);
      setBuildingWebsite(false);
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }

  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  }

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Sidebar */}
      <div className="w-60 shrink-0 border-r border-border flex-col bg-card/20 hidden md:flex">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold">FORGE AI</p>
              <p className="text-xs text-muted-foreground">Engineering Assistant</p>
            </div>
          </div>
          <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 text-xs gap-1.5 mt-1">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
            Llama 3.3 70B
          </Badge>
        </div>

        {/* Capabilities */}
        <div className="p-3 border-b border-border space-y-1">
          {[
            { icon: Layout, label: "Build complete websites", color: "text-blue-400" },
            { icon: Code2, label: "Generate any code", color: "text-emerald-400" },
            { icon: Image, label: "Create images", color: "text-violet-400" },
            { icon: Globe, label: "Deploy to OpenShift", color: "text-yellow-400" },
          ].map(({ icon: Icon, label, color }) => (
            <div key={label} className="flex items-center gap-2 py-1 px-2 rounded-lg hover:bg-secondary/50 cursor-default">
              <Icon className={`w-3.5 h-3.5 ${color}`} />
              <span className="text-xs text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>

        {/* Project context */}
        <div className="p-3 border-b border-border">
          <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono mb-2">Context</p>
          <button
            onClick={() => setShowProjectPicker(v => !v)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-secondary/50 hover:bg-secondary text-sm transition-colors"
          >
            <span className="truncate text-left text-xs">
              {selectedProject ? selectedProject.name : "Global — no project"}
            </span>
            <ChevronDown className="w-3 h-3 shrink-0 text-muted-foreground" />
          </button>
          <AnimatePresence>
            {showProjectPicker && (
              <motion.div
                initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden mt-1"
              >
                <div className="bg-card border border-border rounded-lg overflow-hidden text-xs">
                  <button
                    onClick={() => { setSelectedProjectId(null); setShowProjectPicker(false); }}
                    className={`w-full text-left px-3 py-2 hover:bg-secondary transition-colors ${!selectedProjectId ? "text-primary" : "text-muted-foreground"}`}
                  >
                    Global (no project)
                  </button>
                  {projects?.map(p => (
                    <button
                      key={p.id}
                      onClick={() => { setSelectedProjectId(p.id); setShowProjectPicker(false); }}
                      className={`w-full text-left px-3 py-2 hover:bg-secondary transition-colors truncate ${selectedProjectId === p.id ? "text-primary" : "text-foreground"}`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {selectedProject?.deploymentUrl && (
          <div className="p-3 border-b border-border">
            <a href={selectedProject.deploymentUrl} target="_blank" rel="noreferrer"
              className="flex items-center gap-1.5 text-xs text-emerald-400 hover:underline truncate">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse shrink-0" />
              Live deployment
              <ExternalLink className="w-3 h-3 ml-auto shrink-0" />
            </a>
          </div>
        )}

        <div className="p-3 mt-auto border-t border-border">
          <button
            onClick={() => setMessages([])}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear conversation
          </button>
        </div>
      </div>

      {/* Main chat */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-3 border-b border-border bg-card/20 flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold">FORGE — AI Website & Code Builder</h1>
            <p className="text-xs text-muted-foreground">
              {selectedProject ? `Project: ${selectedProject.name}` : "Ask me to build any website, generate code, or create images"}
            </p>
          </div>
          <Badge className="ml-auto bg-blue-500/10 text-blue-400 border-blue-500/30 text-xs hidden md:flex gap-1">
            <Sparkles className="w-3 h-3" /> Website Builder
          </Badge>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 md:px-6 py-6 space-y-6">
          {loadingHistory ? (
            <div className="space-y-4">{[0,1,2].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
          ) : messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center h-full text-center py-8"
            >
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-600/20 to-violet-600/20 border border-blue-500/20 flex items-center justify-center mb-5">
                <Bot className="w-10 h-10 text-blue-400" />
              </div>
              <h2 className="text-2xl font-black mb-2">What will you build?</h2>
              <p className="text-sm text-muted-foreground mb-8 max-w-lg">
                I'm FORGE — I can build complete, stunning websites from a single description, generate production code, create images, and answer any technical question.
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-w-2xl w-full">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => { setInput(s.text); textareaRef.current?.focus(); }}
                    className="flex items-start gap-3 p-3 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-card/60 text-left transition-all group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600/20 to-violet-600/20 flex items-center justify-center shrink-0 mt-0.5 group-hover:from-blue-600/30 group-hover:to-violet-600/30 transition-all">
                      <s.icon className="w-3.5 h-3.5 text-blue-400" />
                    </div>
                    <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors">{s.text}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)
          )}

          {sending && !buildingWebsite && <TypingIndicator />}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="px-4 md:px-6 py-4 border-t border-border bg-card/10 shrink-0">
          <div className="flex gap-3 items-end max-w-4xl mx-auto">
            <div className="flex-1 relative">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder={buildingWebsite
                  ? "Building your website... please wait"
                  : "Describe a website to build, ask for code, request an image, or ask any question..."}
                className="min-h-[56px] max-h-[200px] resize-none bg-card border-border text-sm font-mono"
                disabled={sending}
                autoFocus
              />
            </div>
            <Button
              onClick={handleSend}
              disabled={!input.trim() || sending}
              className="h-14 w-14 shrink-0 p-0 bg-gradient-to-br from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500"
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
          <p className="text-xs text-muted-foreground/40 mt-2 text-center">
            Enter to send · Shift+Enter for newline · "build a website for [desc]" to generate live sites · "generate image of [desc]" for images
          </p>
        </div>
      </div>
    </div>
  );
}
