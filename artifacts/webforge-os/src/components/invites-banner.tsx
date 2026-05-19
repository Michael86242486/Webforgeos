import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  useGetMyInvites,
  useAcceptInvite,
  useDeclineInvite,
  getGetMyInvitesQueryKey,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Bell, Check, X, Layers } from "lucide-react";

export function InvitesBanner() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const { data: invites } = useGetMyInvites({
    query: {
      enabled: isAuthenticated,
      queryKey: getGetMyInvitesQueryKey(),
      refetchInterval: 30_000,
    },
  });

  const acceptMutation = useAcceptInvite();
  const declineMutation = useDeclineInvite();

  if (!invites || invites.length === 0) return null;

  async function handleAccept(token: string, projectName: string) {
    try {
      await acceptMutation.mutateAsync({ token });
      queryClient.invalidateQueries({ queryKey: getGetMyInvitesQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      toast({ title: "Invite accepted", description: `You now have access to ${projectName}.` });
    } catch {
      toast({ title: "Failed to accept invite", variant: "destructive" });
    }
  }

  async function handleDecline(token: string) {
    try {
      await declineMutation.mutateAsync({ token });
      queryClient.invalidateQueries({ queryKey: getGetMyInvitesQueryKey() });
      toast({ title: "Invite declined" });
    } catch {
      toast({ title: "Failed to decline invite", variant: "destructive" });
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        className="border-b border-primary/20 bg-primary/5 px-6 py-2"
        data-testid="invites-banner"
      >
        <div className="max-w-7xl mx-auto flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-primary shrink-0">
            <Bell className="w-4 h-4" />
            <span className="text-sm font-medium">
              {invites.length === 1 ? "1 project invite" : `${invites.length} project invites`}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {invites.map(invite => (
              <div
                key={invite.id}
                className="flex items-center gap-2 bg-card border border-border rounded-lg px-3 py-1.5"
                data-testid={`invite-item-${invite.id}`}
              >
                <Layers className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="text-sm font-medium truncate max-w-[140px]">{invite.projectName}</span>
                <span className="text-xs text-muted-foreground">from {invite.invitedByName}</span>
                <Badge className="text-xs bg-secondary border-border text-muted-foreground">{invite.role}</Badge>
                <div className="flex items-center gap-1 ml-1">
                  <Button
                    size="sm"
                    className="h-6 px-2 text-xs gap-1"
                    onClick={() => handleAccept(invite.token, invite.projectName)}
                    disabled={acceptMutation.isPending}
                    data-testid={`button-accept-invite-${invite.id}`}
                  >
                    <Check className="w-3 h-3" /> Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                    onClick={() => handleDecline(invite.token)}
                    disabled={declineMutation.isPending}
                    data-testid={`button-decline-invite-${invite.id}`}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
