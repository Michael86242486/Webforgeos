import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetProject, usePingProject, getGetProjectQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Monitor, Tablet, Smartphone, RefreshCw, ExternalLink, Wifi, WifiOff, Terminal } from "lucide-react";
import { useLocation as useWLocation } from "wouter";

const VIEWPORTS = [
  { id: "desktop", label: "Desktop", icon: Monitor, width: "100%" },
  { id: "tablet", label: "Tablet", icon: Tablet, width: "768px" },
  { id: "mobile", label: "Mobile", icon: Smartphone, width: "390px" },
] as const;

type ViewportId = typeof VIEWPORTS[number]["id"];

export default function Preview() {
  const params = useParams<{ id: string }>();
  const projectId = parseInt(params.id ?? "0", 10);
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [viewport, setViewport] = useState<ViewportId>("desktop");
  const [iframeKey, setIframeKey] = useState(0);

  const { data: project, isLoading } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) }
  });
  const pingMutation = usePingProject();

  useEffect(() => {
    if (!isAuthenticated) setLocation("/login");
  }, [isAuthenticated]);

  const currentVp = VIEWPORTS.find(v => v.id === viewport) ?? VIEWPORTS[0];

  async function handlePing() {
    try {
      const result = await pingMutation.mutateAsync({ id: projectId });
      toast({
        title: result.success ? "Ping successful" : "Ping failed",
        description: result.success
          ? `Status ${result.statusCode} — ${result.latencyMs}ms`
          : "Deployment URL not responding",
        variant: result.success ? "default" : "destructive",
      });
    } catch {
      toast({ title: "Ping failed", variant: "destructive" });
    }
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="border-b border-border bg-card/50 px-6 py-3 flex items-center gap-4 shrink-0 flex-wrap">
        {isLoading ? (
          <Skeleton className="h-6 w-48" />
        ) : (
          <span className="font-semibold text-sm truncate" data-testid="text-project-name">
            {project?.name ?? "Preview"}
          </span>
        )}

        {/* Viewport toggles */}
        <div className="flex items-center gap-1 bg-secondary/50 rounded-lg p-1 mx-auto">
          {VIEWPORTS.map(vp => (
            <button
              key={vp.id}
              onClick={() => setViewport(vp.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                viewport === vp.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
              data-testid={`button-viewport-${vp.id}`}
            >
              <vp.icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{vp.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {project?.deploymentUrl && (
            <>
              <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={handlePing} disabled={pingMutation.isPending} data-testid="button-ping">
                {pingMutation.isPending ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Wifi className="w-3 h-3" />}
                Ping
              </Button>
              <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={() => window.open(project.deploymentUrl!, "_blank")} data-testid="button-open-external">
                <ExternalLink className="w-3 h-3" /> Open
              </Button>
            </>
          )}
          <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={() => setIframeKey(k => k + 1)} data-testid="button-refresh">
            <RefreshCw className="w-3 h-3" /> Refresh
          </Button>
          <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={() => setLocation(`/workspace/${projectId}`)} data-testid="button-workspace">
            <Terminal className="w-3 h-3" /> Console
          </Button>
        </div>
      </div>

      {/* Preview area */}
      <div className="flex-1 overflow-auto bg-[#0a0e17] flex items-start justify-center py-6 px-4">
        {isLoading ? (
          <Skeleton className="w-full max-w-4xl h-[600px] rounded-xl" />
        ) : !project?.deploymentUrl ? (
          <div className="flex flex-col items-center justify-center py-24 text-center max-w-md mx-auto">
            <WifiOff className="w-16 h-16 text-muted-foreground mb-6" />
            <h2 className="text-xl font-semibold mb-2" data-testid="text-no-deployment">
              {project?.status === "generating" || project?.status === "queued"
                ? "Deployment in progress..."
                : "No deployment yet"}
            </h2>
            <p className="text-sm text-muted-foreground mb-6">
              {project?.status === "ready"
                ? "This project deployed but no public URL was captured. Configure OpenShift credentials to enable live deployments."
                : "The application is still being generated. Check the workspace console for progress."}
            </p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setLocation(`/workspace/${projectId}`)} data-testid="button-go-console">
                <Terminal className="w-4 h-4 mr-2" /> Go to Console
              </Button>
            </div>
          </div>
        ) : (
          <div
            className="transition-all duration-300 overflow-hidden rounded-lg border border-border shadow-2xl bg-white"
            style={{ width: currentVp.width, maxWidth: "100%" }}
            data-testid="preview-container"
          >
            <div className="bg-card border-b border-border px-3 py-2 flex items-center gap-2">
              <div className="flex gap-1">
                <div className="w-2.5 h-2.5 rounded-full bg-destructive" />
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              </div>
              <div className="flex-1 bg-background rounded px-2 py-0.5 text-xs font-mono text-muted-foreground truncate">
                {project.deploymentUrl}
              </div>
            </div>
            <iframe
              key={iframeKey}
              src={project.deploymentUrl}
              className="w-full border-0"
              style={{ height: viewport === "mobile" ? "844px" : "700px" }}
              title={`Preview: ${project.name}`}
              sandbox="allow-scripts allow-same-origin allow-forms"
              data-testid="preview-iframe"
            />
          </div>
        )}
      </div>
    </div>
  );
}
