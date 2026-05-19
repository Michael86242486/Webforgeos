import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useListProjects, useGetDashboardStats, useGetRecentActivity,
  useDeleteProject, getListProjectsQueryKey, getGetDashboardStatsQueryKey
} from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Plus, Trash2, ExternalLink, Globe, Activity,
  Layers, AlertTriangle, Clock, CheckCircle, Loader2,
  Terminal, Bot, Shield, User, ChevronDown, ChevronRight,
  Rocket
} from "lucide-react";
import { SiReact, SiVuedotjs, SiAngular, SiSvelte, SiNodedotjs, SiFastapi, SiPostgresql, SiMysql, SiSqlite, SiMongodb } from "react-icons/si";

function stackIcon(tech: string) {
  const map: Record<string, React.ElementType> = {
    "React": SiReact, "Vue": SiVuedotjs, "Angular": SiAngular, "Svelte": SiSvelte,
    "Node.js/Express": SiNodedotjs, "Python/FastAPI": SiFastapi,
    "PostgreSQL": SiPostgresql, "MySQL": SiMysql, "SQLite": SiSqlite, "MongoDB": SiMongodb,
  };
  return map[tech] ?? Layers;
}

function StatusBadge({ status }: { status: string }) {
  const cfg: Record<string, { label: string; className: string; icon: React.ElementType }> = {
    queued: { label: "Queued", className: "bg-yellow-500/10 text-yellow-300 border-yellow-500/30", icon: Clock },
    generating: { label: "Generating", className: "bg-blue-500/10 text-blue-300 border-blue-500/30 animate-pulse", icon: Loader2 },
    ready: { label: "Ready", className: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30", icon: CheckCircle },
    failed: { label: "Failed", className: "bg-destructive/10 text-red-300 border-destructive/30", icon: AlertTriangle },
  };
  const { label, className, icon: Icon } = cfg[status] ?? cfg.queued;
  return (
    <Badge className={`${className} flex items-center gap-1 text-xs`} data-testid={`status-badge-${status}`}>
      <Icon className="w-3 h-3" /> {label}
    </Badge>
  );
}

interface AuditEntry {
  id: number;
  projectId: number;
  userId: number;
  userEmail: string;
  userName: string;
  action: string;
  details: string | null;
  createdAt: string;
}

const ACTION_ICONS: Record<string, React.ElementType> = {
  regeneration: Activity,
  generation_complete: CheckCircle,
  deployment: Rocket,
  invite: User,
  remove_member: Shield,
  delete: Trash2,
};

const ACTION_COLORS: Record<string, string> = {
  regeneration: "text-blue-400",
  generation_complete: "text-emerald-400",
  deployment: "text-violet-400",
  invite: "text-yellow-400",
  remove_member: "text-red-400",
  delete: "text-red-400",
};

function AuditLog({ projectId }: { projectId: number }) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("webforge_token");
    fetch(`/api/projects/${projectId}/audit`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then((data: AuditEntry[]) => { setEntries(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [projectId]);

  if (loading) return <div className="py-2 space-y-2">{[0,1].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>;
  if (entries.length === 0) return <p className="text-xs text-muted-foreground py-2 text-center">No audit events yet</p>;

  return (
    <div className="space-y-1 py-1">
      {entries.slice(0, 5).map(e => {
        const ActionIcon = ACTION_ICONS[e.action] ?? Activity;
        const color = ACTION_COLORS[e.action] ?? "text-muted-foreground";
        return (
          <div key={e.id} className="flex items-start gap-2 py-1" data-testid={`audit-entry-${e.id}`}>
            <ActionIcon className={`w-3 h-3 ${color} shrink-0 mt-0.5`} />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-foreground truncate">
                <span className="font-medium">{e.userName}</span>
                {" · "}
                <span className="text-muted-foreground">{e.action.replace(/_/g, " ")}</span>
              </p>
              <p className="text-xs text-muted-foreground/60 font-mono">
                {new Date(e.createdAt).toLocaleString()}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ProjectCard({
  project,
  onDelete,
  onChat,
  onWorkspace,
  onPreview,
  deleting,
  index,
}: {
  project: { id: number; name: string; description: string; status: string; frontend: string; backend: string; database: string; generatedFiles?: number | null; deploymentUrl?: string | null };
  onDelete: () => void;
  onChat: () => void;
  onWorkspace: () => void;
  onPreview: () => void;
  deleting: boolean;
  index: number;
}) {
  const [showAudit, setShowAudit] = useState(false);
  const Frontend = stackIcon(project.frontend);
  const Backend = stackIcon(project.backend);
  const Db = stackIcon(project.database);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }}
      className="bg-card border border-border rounded-xl p-5 flex flex-col gap-3 hover:border-primary/30 transition-colors"
      data-testid={`card-project-${project.id}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold truncate" data-testid={`text-project-name-${project.id}`}>{project.name}</h3>
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{project.description}</p>
        </div>
        <StatusBadge status={project.status} />
      </div>

      {/* Stack */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {[
          { Icon: Frontend, label: project.frontend, color: "text-blue-400" },
          { Icon: Backend, label: project.backend.split("/")[1] ?? project.backend, color: "text-emerald-400" },
          { Icon: Db, label: project.database, color: "text-violet-400" },
        ].map(({ Icon, label, color }) => (
          <div key={label} className="flex items-center gap-1 bg-secondary/50 rounded px-2 py-0.5">
            <Icon className={`w-3 h-3 ${color}`} />
            <span className="text-xs text-muted-foreground">{label}</span>
          </div>
        ))}
        {project.generatedFiles && (
          <span className="text-xs text-muted-foreground font-mono ml-auto">{project.generatedFiles} files</span>
        )}
      </div>

      {/* Preview URL — shown prominently when available */}
      {project.deploymentUrl && (
        <a
          href={project.deploymentUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 p-2 rounded-lg bg-emerald-500/5 border border-emerald-500/20 hover:bg-emerald-500/10 transition-colors group"
          data-testid={`link-preview-${project.id}`}
        >
          <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse shrink-0" />
          <span className="text-xs text-emerald-400 truncate flex-1 font-mono">
            {project.deploymentUrl.replace("https://", "")}
          </span>
          <ExternalLink className="w-3 h-3 text-emerald-400 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
        </a>
      )}

      {/* Actions */}
      <div className="flex items-center gap-1.5 mt-auto pt-2 border-t border-border flex-wrap">
        <Button
          size="sm" variant="outline" className="flex-1 gap-1 text-xs min-w-0"
          onClick={onWorkspace} data-testid={`button-workspace-${project.id}`}
        >
          <Terminal className="w-3 h-3 shrink-0" /> Console
        </Button>
        <Button
          size="sm" variant="outline" className="flex-1 gap-1 text-xs min-w-0"
          onClick={onChat} data-testid={`button-chat-${project.id}`}
        >
          <Bot className="w-3 h-3 shrink-0" /> AI Chat
        </Button>
        {project.deploymentUrl && (
          <Button
            size="sm" variant="outline" className="flex-1 gap-1 text-xs min-w-0"
            onClick={onPreview} data-testid={`button-preview-${project.id}`}
          >
            <ExternalLink className="w-3 h-3 shrink-0" /> Preview
          </Button>
        )}
        <Button
          size="sm" variant="outline"
          className="text-destructive hover:text-destructive px-2 shrink-0"
          onClick={onDelete} disabled={deleting}
          data-testid={`button-delete-${project.id}`}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Audit log toggle */}
      <button
        onClick={() => setShowAudit(v => !v)}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        data-testid={`button-audit-${project.id}`}
      >
        {showAudit ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        <Shield className="w-3 h-3" />
        Audit Log
      </button>
      <AnimatePresence>
        {showAudit && (
          <motion.div
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-border pt-2"
          >
            <AuditLog projectId={project.id} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: projects, isLoading: loadingProjects } = useListProjects();
  const { data: stats, isLoading: loadingStats } = useGetDashboardStats();
  const { data: activity, isLoading: loadingActivity } = useGetRecentActivity();
  const deleteProjectMutation = useDeleteProject();

  useEffect(() => {
    if (!isAuthenticated) setLocation("/login");
  }, [isAuthenticated]);

  useEffect(() => {
    const hasActive = projects?.some(p => p.status === "generating" || p.status === "queued");
    if (!hasActive) return;
    const interval = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
    }, 5000);
    return () => clearInterval(interval);
  }, [projects]);

  async function handleDelete(id: number, name: string) {
    try {
      await deleteProjectMutation.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
      toast({ title: "Project deleted", description: `${name} has been removed.` });
    } catch {
      toast({ title: "Delete failed", variant: "destructive" });
    }
  }

  const statCards = [
    { label: "Total Projects", value: stats?.totalProjects ?? 0, icon: Layers, color: "text-blue-400" },
    { label: "Live Deployments", value: stats?.activeDeployments ?? 0, icon: Globe, color: "text-emerald-400" },
    { label: "Generating Now", value: stats?.generatingNow ?? 0, icon: Activity, color: "text-yellow-400" },
    { label: "Failed", value: stats?.failedProjects ?? 0, icon: AlertTriangle, color: "text-red-400" },
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8 gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold">Control Dashboard</h1>
            <p className="text-sm text-muted-foreground mt-1">Manage your forged applications and deployments</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="gap-2" onClick={() => setLocation("/chat")} data-testid="button-ai-chat">
              <Bot className="w-4 h-4" /> AI Chat
            </Button>
            <Button className="gap-2" onClick={() => setLocation("/forge")} data-testid="button-new-project">
              <Plus className="w-4 h-4" /> New Project
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {statCards.map((s, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
              className="bg-card border border-border rounded-lg p-4"
              data-testid={`stat-card-${i}`}
            >
              {loadingStats ? (
                <Skeleton className="h-12 w-full" />
              ) : (
                <>
                  <s.icon className={`w-4 h-4 ${s.color} mb-2`} />
                  <div className="text-2xl font-bold font-mono">{s.value}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
                </>
              )}
            </motion.div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Projects */}
          <div className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest mb-4 font-mono">Your Projects</h2>
            {loadingProjects ? (
              <div className="grid md:grid-cols-2 gap-4">
                {[0,1,2,3].map(i => <Skeleton key={i} className="h-64 rounded-xl" />)}
              </div>
            ) : projects?.length === 0 ? (
              <div className="border border-dashed border-border rounded-xl p-12 text-center">
                <Terminal className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
                <h3 className="font-semibold mb-2">No projects yet</h3>
                <p className="text-sm text-muted-foreground mb-6">Launch the Forge Wizard to generate your first full-stack app.</p>
                <Button onClick={() => setLocation("/forge")} data-testid="button-first-project">Start Forging</Button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {projects?.map((project, i) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    index={i}
                    deleting={deleteProjectMutation.isPending}
                    onDelete={() => handleDelete(project.id, project.name)}
                    onWorkspace={() => setLocation(`/workspace/${project.id}`)}
                    onChat={() => setLocation(`/chat/${project.id}`)}
                    onPreview={() => setLocation(`/preview/${project.id}`)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Quick AI access */}
            <div className="bg-gradient-to-br from-primary/10 to-blue-500/5 border border-primary/20 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Bot className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold">FORGE AI Assistant</span>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Conversational AI that can build websites, generate code, manage deployments, and answer any technical question.
              </p>
              <Button className="w-full gap-2 text-xs" size="sm" onClick={() => setLocation("/chat")} data-testid="button-open-ai">
                <Bot className="w-3.5 h-3.5" /> Open AI Chat
              </Button>
            </div>

            {/* Recent Activity */}
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest mb-3 font-mono">Recent Activity</h2>
              <div className="bg-card border border-border rounded-xl p-4 space-y-3 max-h-[400px] overflow-y-auto">
                {loadingActivity ? (
                  Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-12" />)
                ) : activity?.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No activity yet</p>
                ) : (
                  activity?.map((item, i) => {
                    const dotColor = item.status === "ready" ? "bg-emerald-400" :
                      item.status === "failed" ? "bg-red-400" :
                      item.status === "generating" ? "bg-blue-400 animate-pulse" : "bg-yellow-400";
                    return (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                        className="flex items-start gap-3 py-2 border-b border-border last:border-0"
                        data-testid={`activity-item-${item.id}`}
                      >
                        <div className={`w-2 h-2 rounded-full ${dotColor} mt-1.5 shrink-0`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{item.projectName}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{item.action}</p>
                          <p className="text-xs text-muted-foreground/60 mt-0.5 font-mono">
                            {new Date(item.timestamp).toLocaleString()}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
