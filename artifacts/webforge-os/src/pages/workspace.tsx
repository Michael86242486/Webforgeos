import { useState, useEffect, useRef } from "react";
import { useLocation, useParams } from "wouter";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useGetProject, useGetProjectLogs, useRegenerateProject,
  getGetProjectQueryKey, getGetProjectLogsQueryKey
} from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { TeamPanel } from "@/components/team-panel";
import {
  RefreshCw, ExternalLink, Terminal, Activity,
  CheckCircle, AlertTriangle, Clock, Loader2, Users,
  Eye, ShieldAlert
} from "lucide-react";

const LOG_COLORS: Record<string, string> = {
  info: "text-blue-400",
  success: "text-emerald-400",
  warning: "text-yellow-400",
  error: "text-red-400",
};

const LOG_PREFIXES: Record<string, string> = {
  info: "ℹ",
  success: "✓",
  warning: "⚠",
  error: "✗",
};

const CANNED_RESPONSES: Record<string, string> = {
  help: `Available commands:
  status    Show project status
  logs      Show last 5 log entries
  clear     Clear terminal output
  ping      Ping deployment URL
  info      Show project info
  team      Open Team tab
  whoami    Show current user`,
  status: "Fetching project status... see status bar above",
  ping: "Sending keep-alive ping to deployment URL...",
  info: "WebForge OS Terminal v1.0 — Autonomous cloud-native engineering hub",
  ls: "app/  server/  infra/  README.md  Dockerfile  openshift.yaml",
  pwd: "/workspace/project",
  whoami: "__whoami__",
  version: "WebForge OS v2.4.1",
  clear: "__clear__",
};

type ActivePane = "logs" | "terminal" | "team";
type ProjectRole = "owner" | "editor" | "viewer";

interface TerminalLine {
  id: number;
  type: "input" | "output";
  text: string;
}

const ROLE_BADGE: Record<ProjectRole, { label: string; className: string }> = {
  owner:  { label: "Owner",  className: "bg-yellow-500/10 text-yellow-300 border-yellow-500/30" },
  editor: { label: "Editor", className: "bg-blue-500/10 text-blue-300 border-blue-500/30" },
  viewer: { label: "Viewer", className: "bg-secondary text-muted-foreground border-border" },
};

export default function Workspace() {
  const params = useParams<{ id: string }>();
  const projectId = parseInt(params.id ?? "0", 10);
  const [, setLocation] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activePane, setActivePane] = useState<ActivePane>("logs");
  const [termLines, setTermLines] = useState<TerminalLine[]>([
    { id: 0, type: "output", text: "WebForge OS Terminal — type 'help' for commands" },
  ]);
  const [termInput, setTermInput] = useState("");
  const [termCounter, setTermCounter] = useState(1);
  const termEndRef = useRef<HTMLDivElement>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: project, isLoading: loadingProject } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) },
  });
  const { data: logs, isLoading: loadingLogs } = useGetProjectLogs(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectLogsQueryKey(projectId) },
  });
  const regenerate = useRegenerateProject();

  // Extract the effective role returned by the API
  const myRole: ProjectRole = ((project as any)?.myRole as ProjectRole) ?? "viewer";
  const canEdit = myRole === "owner" || myRole === "editor";
  const isOwner = myRole === "owner";

  useEffect(() => {
    if (!isAuthenticated) setLocation("/login");
  }, [isAuthenticated]);

  // Auto-refresh while generating
  useEffect(() => {
    const isActive = project?.status === "generating" || project?.status === "queued";
    if (!isActive) return;
    const interval = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
      queryClient.invalidateQueries({ queryKey: getGetProjectLogsQueryKey(projectId) });
    }, 2500);
    return () => clearInterval(interval);
  }, [project?.status, projectId]);

  useEffect(() => { logsEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [logs]);
  useEffect(() => { termEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [termLines]);

  function addTermLine(text: string, type: "input" | "output" = "output") {
    setTermLines(prev => [...prev, { id: termCounter, type, text }]);
    setTermCounter(c => c + 1);
  }

  function handleTermCommand(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    const cmd = termInput.trim().toLowerCase();
    if (!cmd) return;

    const inputLine: TerminalLine = { id: termCounter, type: "input", text: cmd };
    const response = CANNED_RESPONSES[cmd];

    if (response === "__clear__") {
      setTermLines([{ id: termCounter + 1, type: "output", text: "Terminal cleared." }]);
      setTermCounter(c => c + 2);
    } else if (response === "__whoami__") {
      setTermLines(prev => [...prev, inputLine, {
        id: termCounter + 1, type: "output",
        text: `${user?.name ?? "unknown"} <${user?.email ?? "unknown"}>\nRole: ${myRole} on this project`,
      }]);
      setTermCounter(c => c + 2);
    } else if (cmd === "team") {
      setTermLines(prev => [...prev, inputLine, {
        id: termCounter + 1, type: "output", text: "Opening Team panel...",
      }]);
      setTermCounter(c => c + 2);
      setActivePane("team");
    } else if (cmd === "regen" || cmd === "regenerate") {
      if (!canEdit) {
        setTermLines(prev => [...prev, inputLine, {
          id: termCounter + 1, type: "output",
          text: "Permission denied: Viewers cannot trigger regeneration.\nContact the project owner to request editor access.",
        }]);
        setTermCounter(c => c + 2);
      } else {
        setTermLines(prev => [...prev, inputLine, {
          id: termCounter + 1, type: "output", text: "Triggering regeneration pipeline...",
        }]);
        setTermCounter(c => c + 2);
        handleRegenerate();
      }
    } else if (response) {
      setTermLines(prev => [...prev, inputLine, { id: termCounter + 1, type: "output", text: response }]);
      setTermCounter(c => c + 2);

      if (cmd === "status" && project) {
        setTermLines(prev => [...prev, {
          id: termCounter + 2, type: "output",
          text: `Project: ${project.name}\nStatus: ${project.status}\nFiles: ${project.generatedFiles ?? "pending"}\nURL: ${project.deploymentUrl ?? "not deployed"}\nYour role: ${myRole}`,
        }]);
        setTermCounter(c => c + 1);
      }
      if (cmd === "logs" && logs) {
        const lastLogs = logs.slice(-5).map(l => `[${l.step}] ${l.message}`).join("\n");
        setTermLines(prev => [...prev, { id: termCounter + 3, type: "output", text: lastLogs || "No logs yet" }]);
        setTermCounter(c => c + 1);
      }
    } else {
      setTermLines(prev => [...prev, inputLine, {
        id: termCounter + 1, type: "output", text: `wf: command not found: ${cmd}`,
      }]);
      setTermCounter(c => c + 2);
    }
    setTermInput("");
  }

  async function handleRegenerate() {
    if (!canEdit) {
      toast({
        title: "Permission denied",
        description: "Viewers cannot trigger regeneration. You need editor or owner access.",
        variant: "destructive",
      });
      return;
    }
    try {
      await regenerate.mutateAsync({ id: projectId });
      queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
      queryClient.invalidateQueries({ queryKey: getGetProjectLogsQueryKey(projectId) });
      toast({ title: "Regeneration started", description: "Pipeline restarted." });
    } catch {
      toast({ title: "Failed to regenerate", variant: "destructive" });
    }
  }

  const statusConfig: Record<string, { label: string; icon: React.ElementType; className: string }> = {
    queued:     { label: "Queued",     icon: Clock,         className: "bg-yellow-500/10 text-yellow-300 border-yellow-500/30" },
    generating: { label: "Generating", icon: Loader2,       className: "bg-blue-500/10 text-blue-300 border-blue-500/30 animate-pulse" },
    ready:      { label: "Ready",      icon: CheckCircle,   className: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30" },
    failed:     { label: "Failed",     icon: AlertTriangle, className: "bg-destructive/10 text-red-300 border-destructive/30" },
  };
  const sc = statusConfig[project?.status ?? "queued"] ?? statusConfig.queued;
  const roleBadge = ROLE_BADGE[myRole];

  const tabConfig: Array<{ id: ActivePane; label: string; icon: React.ElementType }> = [
    { id: "logs",     label: "Pipeline", icon: Activity },
    { id: "terminal", label: "Terminal", icon: Terminal },
    { id: "team",     label: "Team",     icon: Users },
  ];

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Status bar */}
      <div className="border-b border-border bg-card/50 px-6 py-3 flex items-center gap-3 shrink-0 flex-wrap">
        {loadingProject ? (
          <Skeleton className="h-6 w-48" />
        ) : (
          <>
            <span className="font-semibold truncate" data-testid="text-project-name">
              {project?.name ?? "Unknown Project"}
            </span>
            <Badge className={`${sc.className} flex items-center gap-1 text-xs shrink-0`}>
              <sc.icon className="w-3 h-3" /> {sc.label}
            </Badge>
            {project?.generatedFiles && (
              <span className="text-xs text-muted-foreground font-mono">{project.generatedFiles} files</span>
            )}
            {/* Role badge */}
            {!loadingProject && (
              <Badge className={`${roleBadge.className} flex items-center gap-1 text-xs shrink-0`} data-testid="badge-my-role">
                {myRole === "viewer" && <Eye className="w-3 h-3" />}
                {roleBadge.label}
              </Badge>
            )}
            <div className="ml-auto flex items-center gap-2">
              {/* Viewer read-only notice */}
              {myRole === "viewer" && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Eye className="w-3 h-3" /> Read-only access
                </span>
              )}
              {/* Regenerate — owner or editor only */}
              {project?.status === "failed" && canEdit && (
                <Button size="sm" variant="outline" className="gap-1 text-xs"
                  onClick={handleRegenerate} disabled={regenerate.isPending}
                  data-testid="button-regenerate">
                  <RefreshCw className="w-3 h-3" /> Regenerate
                </Button>
              )}
              {/* Viewer sees a disabled regenerate with tooltip */}
              {project?.status === "failed" && !canEdit && (
                <Button size="sm" variant="outline" className="gap-1 text-xs opacity-40 cursor-not-allowed"
                  disabled title="Viewers cannot trigger regeneration"
                  data-testid="button-regenerate-disabled">
                  <ShieldAlert className="w-3 h-3" /> Regenerate
                </Button>
              )}
              {project?.deploymentUrl && (
                <Button size="sm" variant="outline" className="gap-1 text-xs"
                  onClick={() => setLocation(`/preview/${projectId}`)}
                  data-testid="button-preview">
                  <ExternalLink className="w-3 h-3" /> Preview
                </Button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1 px-4 pt-2 pb-0 border-b border-border bg-card/20 shrink-0">
        {tabConfig.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActivePane(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t transition-colors border-b-2 -mb-px ${
              activePane === tab.id
                ? "text-foreground border-primary"
                : "text-muted-foreground border-transparent hover:text-foreground"
            }`}
            data-testid={`tab-${tab.id}`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Viewer read-only banner */}
      {myRole === "viewer" && !loadingProject && (
        <div className="px-4 py-2 bg-secondary/50 border-b border-border flex items-center gap-2 shrink-0"
          data-testid="viewer-banner">
          <Eye className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <span className="text-xs text-muted-foreground">
            You have <strong>viewer</strong> access — you can watch pipeline logs and browse the terminal, but cannot modify this project.
            Ask the owner to grant you editor access to enable regeneration and deployment management.
          </span>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 overflow-hidden">
        {/* Pipeline Logs */}
        {activePane === "logs" && (
          <div className="h-full flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-1" data-testid="log-container">
              {loadingLogs ? (
                Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-5 w-full" />)
              ) : logs?.length === 0 ? (
                <p className="text-xs text-muted-foreground font-mono text-center py-8">
                  Waiting for pipeline to start...
                </p>
              ) : (
                logs?.map((log, i) => (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(i * 0.03, 0.3) }}
                    className="flex items-start gap-2 font-mono text-xs py-0.5"
                    data-testid={`log-line-${log.id}`}
                  >
                    <span className={`${LOG_COLORS[log.level] ?? "text-muted-foreground"} shrink-0`}>
                      {LOG_PREFIXES[log.level] ?? "·"}
                    </span>
                    <span className="text-muted-foreground/60 shrink-0">[{log.step}]</span>
                    <span className={LOG_COLORS[log.level] ?? "text-foreground"}>{log.message}</span>
                  </motion.div>
                ))
              )}
              {(project?.status === "generating" || project?.status === "queued") && (
                <div className="flex items-center gap-2 font-mono text-xs text-blue-400 py-1">
                  <span className="animate-pulse">▋</span>
                  <span>Pipeline running...</span>
                </div>
              )}
              <div ref={logsEndRef} />
            </div>
          </div>
        )}

        {/* Terminal */}
        {activePane === "terminal" && (
          <div className="h-full flex flex-col overflow-hidden bg-[#0a0e17]"
            onClick={() => inputRef.current?.focus()}>
            <div className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-0.5"
              data-testid="terminal-container">
              {termLines.map(line => (
                <div key={line.id} className={line.type === "input" ? "text-white" : "text-green-400"}>
                  {line.type === "input" ? (
                    <span><span className="text-emerald-400">wf@forge:~$</span> {line.text}</span>
                  ) : (
                    <pre className="whitespace-pre-wrap leading-relaxed">{line.text}</pre>
                  )}
                </div>
              ))}
              <div className="flex items-center gap-1 text-emerald-400">
                <span>wf@forge:~$</span>
                <input
                  ref={inputRef}
                  value={termInput}
                  onChange={e => setTermInput(e.target.value)}
                  onKeyDown={handleTermCommand}
                  className="flex-1 bg-transparent outline-none text-white caret-green-400 ml-1"
                  autoComplete="off"
                  spellCheck={false}
                  data-testid="terminal-input"
                  autoFocus
                />
                <span className="w-2 h-4 bg-emerald-400 inline-block" />
              </div>
              <div ref={termEndRef} />
            </div>
          </div>
        )}

        {/* Team */}
        {activePane === "team" && project && (
          <TeamPanel
            projectId={projectId}
            projectOwnerId={project.userId}
            isOwner={isOwner}
          />
        )}
      </div>
    </div>
  );
}
