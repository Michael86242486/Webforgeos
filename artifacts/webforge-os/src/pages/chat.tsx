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
  Send, Bot, User, Sparkles, Code2, Globe, Image as ImageIcon,
  Layers, Trash2, ChevronDown, Zap, Copy, Check,
  ExternalLink, Monitor, Maximize2, Smartphone, Tablet,
  X, Download, FileCode, Database, Server, Package,
  ChevronRight, Layout, Eye,
} from "lucide-react";

interface ProjectPlan {
  title: string;
  description: string;
  steps: string[];
  techStack: { name: string; role: string }[];
  architecture: string;
}

interface ProjectFile {
  path: string;
  language: string;
  description: string;
  preview: string;
}

interface ChatMsgProject {
  plan: ProjectPlan;
  files: ProjectFile[];
  zipBase64: string;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrl?: string | null;
  websiteId?: number | null;
  project?: ChatMsgProject | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

interface HistoryMsg { role: "user" | "assistant"; content: string; }

const SUGGESTIONS = [
  { icon: Layout, text: "Build a full-stack SaaS platform for SkillForge — AI-powered learning app" },
  { icon: Globe, text: "Create a stunning portfolio website for a senior full-stack developer" },
  { icon: Server, text: "Build a complete e-commerce platform with backend API and database" },
  { icon: Code2, text: "Generate a React dashboard with dark glassmorphism design and charts" },
  { icon: ImageIcon, text: "Generate an image of a futuristic AI command center" },
  { icon: Zap, text: "Create a complete landing page for a DevOps automation startup" },
];

const LANG_ICONS: Record<string, React.ElementType> = {
  html: Globe, javascript: Code2, sql: Database, yaml: Package,
  json: FileCode, bash: Server, markdown: FileCode,
};

function renderMarkdown(text: string): string {
  return text
    .replace(/```(\w+)?\n([\s\S]*?)```/g, (_, lang, code) => {
      const escaped = code.replace(/</g, "&lt;").replace(/>/g, "&gt;");
      return `<pre class="bg-[#060a14] border border-slate-700/60 rounded-xl p-4 overflow-x-auto my-3 text-xs font-mono text-emerald-300 leading-relaxed relative group"><div class="flex items-center gap-2 mb-2 text-slate-500 text-xs">${lang ?? "code"}</div><code>${escaped}</code></pre>`;
    })
    .replace(/`([^`]+)`/g, '<code class="bg-slate-800 px-1.5 py-0.5 rounded-md text-xs font-mono text-cyan-400 border border-slate-700">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong class='text-white font-semibold'>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em class='text-slate-400'>$1</em>")
    .replace(/^### (.+)$/gm, '<h3 class="text-sm font-bold mt-4 mb-2 text-white">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-base font-bold mt-5 mb-2 text-white">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-lg font-bold mt-5 mb-3 text-white">$1</h1>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc text-sm mt-1 text-slate-300">$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4 list-decimal text-sm mt-1 text-slate-300">$2</li>')
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="rounded-xl max-w-full my-3 border border-slate-700 shadow-xl" />')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" class="text-blue-400 hover:underline">$1</a>')
    .replace(/\n\n/g, '</p><p class="mt-2 text-sm">')
    .replace(/\n/g, "<br/>");
}

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="p-1 rounded bg-slate-700/50 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors" title="Copy">
      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
    </button>
  );
}

type Viewport = "desktop" | "tablet" | "mobile";
const VP: Record<Viewport, string> = { desktop: "100%", tablet: "768px", mobile: "390px" };

function WebsitePreview({ websiteId, title }: { websiteId: number; title?: string }) {
  const [vp, setVp] = useState<Viewport>("desktop");
  const [fullscreen, setFullscreen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const url = `/api/website/${websiteId}`;

  const toolbar = (
    <div className="flex items-center gap-2 px-3 py-2 bg-[#0d1117] border-b border-slate-700/60 rounded-t-xl">
      <div className="flex gap-1 mr-2">
        <span className="w-3 h-3 rounded-full bg-red-500/80" />
        <span className="w-3 h-3 rounded-full bg-yellow-500/80" />
        <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
      </div>
      <span className="flex-1 text-xs text-slate-500 font-mono truncate">
        {title ?? `forge-site-${websiteId}`}
      </span>
      <div className="flex items-center gap-0.5">
        {(["desktop", "tablet", "mobile"] as Viewport[]).map(v => {
          const I = { desktop: Monitor, tablet: Tablet, mobile: Smartphone }[v];
          return (
            <button key={v} onClick={() => setVp(v)}
              className={`p-1 rounded transition-colors ${vp === v ? "text-blue-400 bg-blue-500/10" : "text-slate-600 hover:text-slate-300"}`}>
              <I className="w-3.5 h-3.5" />
            </button>
          );
        })}
        <a href={url} target="_blank" rel="noreferrer"
          className="p-1 rounded text-slate-600 hover:text-slate-300 transition-colors ml-1" title="Open in new tab">
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
        <button onClick={() => setFullscreen(v => !v)}
          className="p-1 rounded text-slate-600 hover:text-slate-300 transition-colors">
          {fullscreen ? <X className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );

  const iframeContainer = (
    <div className="bg-slate-950 flex justify-center overflow-hidden" style={{ height: fullscreen ? "calc(100vh - 44px)" : "460px" }}>
      <div style={{ width: VP[vp], transition: "width 0.3s ease" }} className="relative h-full">
        {!loaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950 z-10">
            <div className="flex flex-col items-center gap-3">
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}>
                <Sparkles className="w-6 h-6 text-blue-400" />
              </motion.div>
              <p className="text-xs text-slate-500">Loading preview...</p>
            </div>
          </div>
        )}
        <iframe
          src={url}
          className="w-full h-full border-0 bg-white"
          title={title ?? "Website preview"}
          onLoad={() => setLoaded(true)}
        />
      </div>
    </div>
  );

  if (fullscreen) {
    return (
      <>
        <div className="fixed inset-0 z-50 flex flex-col bg-[#0d1117]">
          {toolbar}
          {iframeContainer}
        </div>
        <div className="fixed inset-0 z-40 bg-black/50" onClick={() => setFullscreen(false)} />
      </>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15 }}
      className="w-full rounded-xl border border-slate-700/60 overflow-hidden shadow-2xl">
      {toolbar}
      {iframeContainer}
    </motion.div>
  );
}

function ProjectCard({ project, websiteId, onDownload }: { project: ChatMsgProject; websiteId?: number | null; onDownload: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [activeFile, setActiveFile] = useState<number | null>(null);

  const fileIconColor: Record<string, string> = {
    html: "text-orange-400", javascript: "text-yellow-400", sql: "text-blue-400",
    yaml: "text-green-400", json: "text-purple-400", bash: "text-cyan-400", markdown: "text-slate-400",
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
      className="w-full rounded-xl border border-slate-700/60 overflow-hidden bg-[#0d1117]">
      {/* Plan header */}
      <div className="px-4 py-3 bg-gradient-to-r from-blue-500/10 to-violet-500/10 border-b border-slate-700/60">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-white">{project.plan.title}</h3>
            <p className="text-xs text-slate-400 mt-0.5">{project.plan.architecture}</p>
          </div>
          <button onClick={onDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors">
            <Download className="w-3.5 h-3.5" /> Download ZIP
          </button>
        </div>
        <div className="flex gap-1.5 mt-2 flex-wrap">
          {project.plan.techStack.map(t => (
            <span key={t.name} className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">{t.name}</span>
          ))}
        </div>
      </div>

      {/* Build steps */}
      <div className="px-4 py-3 border-b border-slate-700/60">
        <p className="text-xs text-slate-500 uppercase tracking-widest mb-2 font-mono">Build Steps</p>
        <div className="space-y-1.5">
          {project.plan.steps.map((step, i) => (
            <div key={i} className="flex items-start gap-2">
              <div className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-2.5 h-2.5 text-emerald-400" />
              </div>
              <p className="text-xs text-slate-300">{step}</p>
            </div>
          ))}
        </div>
      </div>

      {/* File tree */}
      <div className="px-4 py-3">
        <button onClick={() => setExpanded(v => !v)}
          className="flex items-center gap-2 text-xs text-slate-400 hover:text-white transition-colors mb-2 w-full">
          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <span className="uppercase tracking-widest font-mono">{project.files.length} Generated Files</span>
        </button>
        <AnimatePresence>
          {expanded && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden space-y-1">
              {project.files.map((f, i) => {
                const name = f.path.split("/").pop() ?? f.path;
                const Icon = LANG_ICONS[f.language] ?? FileCode;
                const color = fileIconColor[f.language] ?? "text-slate-400";
                return (
                  <div key={i}>
                    <button onClick={() => setActiveFile(activeFile === i ? null : i)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-800/50 transition-colors text-left">
                      <Icon className={`w-3.5 h-3.5 ${color} shrink-0`} />
                      <span className="text-xs font-mono text-slate-300 flex-1">{name}</span>
                      <span className="text-xs text-slate-600 hidden md:block truncate max-w-[160px]">{f.description}</span>
                    </button>
                    {activeFile === i && (
                      <pre className="mt-1 mb-2 ml-6 p-3 bg-[#060a14] border border-slate-700/60 rounded-lg text-xs font-mono text-slate-400 overflow-x-auto max-h-32">
                        {f.preview}...
                      </pre>
                    )}
                  </div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function MessageBubble({ msg, onDownloadZip }: { msg: ChatMsg; onDownloadZip: (base64: string, title: string) => void }) {
  const isUser = msg.role === "user";
  const websiteId = msg.websiteId ?? (msg.metadata?.websiteId as number | undefined) ?? null;
  const hasProject = !!(msg.project);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
        isUser ? "bg-primary/20 border-primary/30" : "bg-gradient-to-br from-blue-600/20 to-violet-600/20 border-blue-500/30"
      }`}>
        {isUser ? <User className="w-4 h-4 text-primary" /> : <Bot className="w-4 h-4 text-blue-400" />}
      </div>

      <div className={`flex-1 min-w-0 flex flex-col gap-2 ${isUser ? "items-end" : "items-start"}`}>
        <div className={`relative rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "bg-primary/10 border border-primary/20 max-w-[85%]"
            : "bg-slate-900/80 border border-slate-700/60 w-full"
        }`}>
          {isUser ? (
            <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
          ) : (
            <div className="relative group">
              <div className="absolute top-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <CopyBtn text={msg.content} />
              </div>
              <div className="text-sm leading-relaxed max-w-none" dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
            </div>
          )}
        </div>

        {/* Full project card */}
        {hasProject && msg.project && (
          <ProjectCard
            project={msg.project}
            websiteId={websiteId}
            onDownload={() => onDownloadZip(msg.project!.zipBase64, msg.project!.plan.title)}
          />
        )}

        {/* Website iframe preview */}
        {websiteId && !hasProject && (
          <WebsitePreview websiteId={websiteId} title={msg.content.match(/"([^"]+)"/)?.[1]} />
        )}
        {websiteId && hasProject && (
          <WebsitePreview websiteId={websiteId} title={msg.project?.plan.title} />
        )}

        <span className="text-xs text-slate-600 px-1">{new Date(msg.createdAt).toLocaleTimeString()}</span>
      </div>
    </motion.div>
  );
}

function BuildingIndicator({ text }: { text: string }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600/20 to-violet-600/20 border border-blue-500/30 flex items-center justify-center">
        <Bot className="w-4 h-4 text-blue-400" />
      </div>
      <div className="bg-slate-900/80 border border-slate-700/60 rounded-2xl px-4 py-3 flex items-center gap-3">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}>
          <Sparkles className="w-4 h-4 text-blue-400" />
        </motion.div>
        <span className="text-sm text-slate-300">{text}</span>
        <div className="flex gap-1 ml-2">
          {[0, 1, 2].map(i => (
            <motion.div key={i} className="w-1.5 h-1.5 bg-blue-400 rounded-full"
              animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.3 }} />
          ))}
        </div>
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
  const [buildingText, setBuildingText] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(projectId);
  const [showProjectPicker, setShowProjectPicker] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const selectedProject = projects?.find(p => p.id === selectedProjectId);

  useEffect(() => { if (!isAuthenticated) setLocation("/login"); }, [isAuthenticated]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, sending, buildingText]);

  const loadHistory = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingHistory(true);
    try {
      const url = selectedProjectId ? `/api/chat?projectId=${selectedProjectId}&limit=50` : "/api/chat?limit=50";
      const token = localStorage.getItem("webforge_token");
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json() as Array<{ id: number; role: string; content: string; metadata: string | null; createdAt: string; }>;
        setMessages(data.map(m => {
          let meta: Record<string, unknown> | null = null;
          try { meta = m.metadata ? JSON.parse(m.metadata) : null; } catch {}
          return {
            id: String(m.id), role: m.role as "user" | "assistant", content: m.content,
            imageUrl: (meta?.imageUrl as string) ?? null,
            websiteId: (meta?.websiteId as number) ?? null,
            metadata: meta, project: null, createdAt: m.createdAt,
          };
        }));
      }
    } catch { /* ignore */ }
    finally { setLoadingHistory(false); }
  }, [isAuthenticated, selectedProjectId]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  function detectBuildType(msg: string): string {
    const lower = msg.toLowerCase();
    if (/full[\s-]?stack|complete|platform|system|with\s+backend|with\s+api/i.test(lower)) {
      return "🔨 FORGE is planning and building your full-stack project...";
    }
    if (/website|web\s*app|landing|saas|portfolio|dashboard/i.test(lower)) {
      return "🎨 FORGE is designing and building your website...";
    }
    if (/image|photo|picture|illustration|icon/i.test(lower)) {
      return "🖼️ Generating your image...";
    }
    return "🤖 FORGE is thinking...";
  }

  async function handleSend() {
    const msg = input.trim();
    if (!msg || sending) return;

    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`, role: "user", content: msg,
      createdAt: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setSending(true);
    setBuildingText(detectBuildType(msg));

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

      const data = await res.json() as {
        reply: string;
        imageUrl: string | null;
        websiteId: number | null;
        project: ChatMsgProject | null;
      };

      setMessages(prev => [...prev, {
        id: `a-${Date.now()}`, role: "assistant", content: data.reply,
        imageUrl: data.imageUrl, websiteId: data.websiteId,
        project: data.project, metadata: data.websiteId ? { websiteId: data.websiteId } : null,
        createdAt: new Date().toISOString(),
      }]);
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
      setMessages(prev => prev.filter(m => m.id !== userMsg.id));
    } finally {
      setSending(false);
      setBuildingText("");
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }

  function downloadZip(base64: string, title: string) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, "-")}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Downloading!", description: `${title} project zip is downloading.` });
  }

  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  }

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Sidebar */}
      <div className="w-56 shrink-0 border-r border-border flex-col hidden md:flex bg-[#0a0d14]">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Bot className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <p className="text-sm font-black tracking-tight">FORGE AI</p>
              <p className="text-xs text-muted-foreground">Autonomous Builder</p>
            </div>
          </div>
          <div className="space-y-1 text-xs">
            {[
              { icon: Globe, text: "Build complete websites", color: "text-blue-400" },
              { icon: Server, text: "Generate API servers", color: "text-emerald-400" },
              { icon: Database, text: "Design databases", color: "text-violet-400" },
              { icon: Package, text: "Docker + deployment", color: "text-yellow-400" },
              { icon: ImageIcon, text: "Create & edit images", color: "text-pink-400" },
              { icon: Code2, text: "Any code in any language", color: "text-cyan-400" },
            ].map(({ icon: Icon, text, color }) => (
              <div key={text} className="flex items-center gap-2 py-1 px-2 rounded-lg">
                <Icon className={`w-3 h-3 ${color} shrink-0`} />
                <span className="text-muted-foreground text-xs">{text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Project context picker */}
        <div className="p-3 border-b border-border">
          <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono mb-2">Context</p>
          <button onClick={() => setShowProjectPicker(v => !v)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-secondary/50 hover:bg-secondary text-xs transition-colors">
            <span className="truncate">{selectedProject ? selectedProject.name : "Global"}</span>
            <ChevronDown className="w-3 h-3 shrink-0 text-muted-foreground" />
          </button>
          <AnimatePresence>
            {showProjectPicker && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden mt-1">
                <div className="bg-card border border-border rounded-lg overflow-hidden text-xs">
                  <button onClick={() => { setSelectedProjectId(null); setShowProjectPicker(false); }}
                    className={`w-full text-left px-3 py-2 hover:bg-secondary transition-colors ${!selectedProjectId ? "text-primary" : "text-muted-foreground"}`}>
                    Global
                  </button>
                  {projects?.map(p => (
                    <button key={p.id} onClick={() => { setSelectedProjectId(p.id); setShowProjectPicker(false); }}
                      className={`w-full text-left px-3 py-2 hover:bg-secondary transition-colors truncate ${selectedProjectId === p.id ? "text-primary" : ""}`}>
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
              Live deployment <ExternalLink className="w-2.5 h-2.5 ml-auto shrink-0" />
            </a>
          </div>
        )}

        <div className="p-3 mt-auto border-t border-border">
          <button onClick={() => setMessages([])}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
            <Trash2 className="w-3.5 h-3.5" /> Clear history
          </button>
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3 border-b border-border bg-[#0a0d14]/60 flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-bold truncate">FORGE — Autonomous AI Builder</h1>
            <p className="text-xs text-muted-foreground truncate">
              {selectedProject ? `Project: ${selectedProject.name}` : "Ask me to build websites, APIs, databases, or anything"}
            </p>
          </div>
          <Badge className="bg-blue-500/10 text-blue-400 border-blue-500/30 text-xs gap-1 hidden sm:flex shrink-0">
            <Eye className="w-3 h-3" /> Live Preview
          </Badge>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 md:px-6 py-6 space-y-6">
          {loadingHistory ? (
            <div className="space-y-4">{[0,1,2].map(i => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
          ) : messages.length === 0 ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center min-h-[60vh] text-center">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-600/20 to-violet-600/20 border border-blue-500/20 flex items-center justify-center mb-5 shadow-2xl shadow-blue-500/10">
                <Bot className="w-10 h-10 text-blue-400" />
              </div>
              <h2 className="text-2xl font-black mb-2 bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
                What will you build?
              </h2>
              <p className="text-sm text-muted-foreground mb-8 max-w-md">
                I'm FORGE — an autonomous AI that plans, builds, and deploys complete full-stack applications. I generate real code, real designs, and real servers.
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-w-2xl w-full">
                {SUGGESTIONS.map((s, i) => (
                  <button key={i} onClick={() => { setInput(s.text); textareaRef.current?.focus(); }}
                    className="flex items-start gap-3 p-3 rounded-xl border border-slate-700/60 bg-slate-900/50 hover:border-blue-500/40 hover:bg-slate-800/60 text-left transition-all group">
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600/20 to-violet-600/20 flex items-center justify-center shrink-0 mt-0.5">
                      <s.icon className="w-3.5 h-3.5 text-blue-400" />
                    </div>
                    <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors">{s.text}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            messages.map(msg => (
              <MessageBubble key={msg.id} msg={msg}
                onDownloadZip={(b64, title) => downloadZip(b64, title)} />
            ))
          )}

          {sending && buildingText && <BuildingIndicator text={buildingText} />}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="px-4 md:px-6 py-4 border-t border-border bg-[#0a0d14]/60 shrink-0">
          <div className="flex gap-3 items-end max-w-4xl mx-auto">
            <div className="flex-1">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder={sending
                  ? "FORGE is building... please wait"
                  : "Build a website · Create a full-stack app · Generate code · Create an image · Ask anything..."}
                className="min-h-[56px] max-h-[180px] resize-none bg-slate-900/80 border-slate-700/60 text-sm font-mono focus:border-blue-500/50"
                disabled={sending}
                autoFocus
              />
            </div>
            <Button onClick={handleSend} disabled={!input.trim() || sending}
              className="h-14 w-14 shrink-0 p-0 bg-gradient-to-br from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 shadow-lg shadow-blue-500/20">
              {sending
                ? <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}><Sparkles className="w-5 h-5" /></motion.div>
                : <Send className="w-5 h-5" />}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground/40 mt-2 text-center">
            Enter to send · Shift+Enter for newline · Full-stack projects take ~60s to generate
          </p>
        </div>
      </div>
    </div>
  );
}
