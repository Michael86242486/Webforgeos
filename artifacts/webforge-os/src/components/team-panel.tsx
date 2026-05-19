import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import {
  useListProjectMembers,
  useInviteProjectMember,
  useRemoveProjectMember,
  getListProjectMembersQueryKey,
} from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { UserPlus, X, Mail, Crown, Eye, Pen, Clock, CheckCircle, XCircle, Users } from "lucide-react";

const inviteSchema = z.object({
  email: z.string().email("Valid email required"),
  role: z.enum(["editor", "viewer"]),
});
type InviteData = z.infer<typeof inviteSchema>;

const ROLE_CONFIG = {
  owner: { label: "Owner", icon: Crown, className: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30" },
  editor: { label: "Editor", icon: Pen, className: "text-blue-400 bg-blue-500/10 border-blue-500/30" },
  viewer: { label: "Viewer", icon: Eye, className: "text-muted-foreground bg-secondary border-border" },
};

const STATUS_CONFIG = {
  pending: { label: "Pending", icon: Clock, className: "text-yellow-400" },
  accepted: { label: "Accepted", icon: CheckCircle, className: "text-emerald-400" },
  declined: { label: "Declined", icon: XCircle, className: "text-red-400" },
};

interface TeamPanelProps {
  projectId: number;
  projectOwnerId: number;
  isOwner: boolean;
}

export function TeamPanel({ projectId, projectOwnerId, isOwner }: TeamPanelProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showInviteForm, setShowInviteForm] = useState(false);

  const { data: members, isLoading } = useListProjectMembers(projectId, {
    query: { queryKey: getListProjectMembersQueryKey(projectId) },
  });

  const inviteMutation = useInviteProjectMember();
  const removeMutation = useRemoveProjectMember();

  const form = useForm<InviteData>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: "", role: "viewer" },
  });

  async function onInvite(data: InviteData) {
    try {
      await inviteMutation.mutateAsync({ id: projectId, data });
      queryClient.invalidateQueries({ queryKey: getListProjectMembersQueryKey(projectId) });
      toast({ title: "Invite sent", description: `${data.email} has been invited as ${data.role}.` });
      form.reset();
      setShowInviteForm(false);
    } catch (e: any) {
      toast({
        title: "Invite failed",
        description: e?.data?.message ?? "Could not send invite",
        variant: "destructive",
      });
    }
  }

  async function onRemove(memberId: number, email: string) {
    try {
      await removeMutation.mutateAsync({ id: projectId, memberId });
      queryClient.invalidateQueries({ queryKey: getListProjectMembersQueryKey(projectId) });
      toast({ title: "Member removed", description: `${email} has been removed.` });
    } catch {
      toast({ title: "Failed to remove member", variant: "destructive" });
    }
  }

  const accepted = members?.filter(m => m.status === "accepted") ?? [];
  const pending = members?.filter(m => m.status === "pending") ?? [];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Users className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="text-xs font-mono text-muted-foreground uppercase tracking-widest">Team</span>
          <Badge className="bg-secondary text-muted-foreground border-border text-xs px-1.5 py-0">
            {1 + accepted.length}
          </Badge>
        </div>
        {isOwner && (
          <Button
            size="sm"
            variant="outline"
            className="h-6 px-2 text-xs gap-1"
            onClick={() => setShowInviteForm(v => !v)}
            data-testid="button-invite-toggle"
          >
            <UserPlus className="w-3 h-3" />
            Invite
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Invite form */}
        <AnimatePresence>
          {showInviteForm && isOwner && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 mb-3">
                <p className="text-xs text-muted-foreground mb-3 font-mono">Invite a collaborator by email</p>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onInvite)} className="space-y-2">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <div className="flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                              <Input
                                {...field}
                                type="email"
                                placeholder="colleague@company.com"
                                className="h-7 text-xs font-mono"
                                data-testid="input-invite-email"
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />
                    <div className="flex items-center gap-2">
                      <FormField
                        control={form.control}
                        name="role"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger className="h-7 text-xs" data-testid="select-invite-role">
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="viewer">Viewer — read logs only</SelectItem>
                                <SelectItem value="editor">Editor — manage project</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                      <Button
                        type="submit"
                        size="sm"
                        className="h-7 text-xs shrink-0"
                        disabled={inviteMutation.isPending}
                        data-testid="button-send-invite"
                      >
                        {inviteMutation.isPending ? "Sending…" : "Send"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map(i => <Skeleton key={i} className="h-10 w-full rounded-lg" />)}
          </div>
        ) : (
          <>
            {/* Owner row */}
            <div className="flex items-center gap-2 py-1.5 px-2 rounded-lg bg-secondary/30" data-testid="member-owner">
              <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                {String(user?.name?.[0] ?? "?").toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">{user?.name ?? "You"}</p>
                <p className="text-xs text-muted-foreground/60 truncate font-mono">{user?.email}</p>
              </div>
              <Badge className={`${ROLE_CONFIG.owner.className} text-xs shrink-0 flex items-center gap-1`}>
                <Crown className="w-2.5 h-2.5" /> Owner
              </Badge>
            </div>

            {/* Accepted members */}
            {accepted.map((m, i) => {
              const roleConf = ROLE_CONFIG[m.role as keyof typeof ROLE_CONFIG] ?? ROLE_CONFIG.viewer;
              const initial = m.inviteEmail[0]?.toUpperCase() ?? "?";
              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                  className="flex items-center gap-2 py-1.5 px-2 rounded-lg hover:bg-secondary/30 transition-colors group"
                  data-testid={`member-${m.id}`}
                >
                  <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center text-xs font-bold text-emerald-400 shrink-0">
                    {initial}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate font-mono">{m.inviteEmail}</p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <CheckCircle className="w-2.5 h-2.5 text-emerald-400" />
                      <span className="text-xs text-emerald-400/80">Active</span>
                    </div>
                  </div>
                  <Badge className={`${roleConf.className} text-xs shrink-0`}>
                    {roleConf.label}
                  </Badge>
                  {isOwner && (
                    <button
                      onClick={() => onRemove(m.id, m.inviteEmail)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive ml-1"
                      data-testid={`button-remove-${m.id}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </motion.div>
              );
            })}

            {/* Pending invites */}
            {pending.length > 0 && (
              <div className="mt-2">
                <p className="text-xs text-muted-foreground/60 uppercase tracking-widest font-mono px-2 mb-1.5">Pending</p>
                {pending.map((m, i) => {
                  const roleConf = ROLE_CONFIG[m.role as keyof typeof ROLE_CONFIG] ?? ROLE_CONFIG.viewer;
                  return (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                      className="flex items-center gap-2 py-1.5 px-2 rounded-lg hover:bg-secondary/30 transition-colors group"
                      data-testid={`pending-member-${m.id}`}
                    >
                      <div className="w-7 h-7 rounded-full bg-yellow-500/10 flex items-center justify-center text-xs font-bold text-yellow-400 shrink-0 border border-yellow-500/20 border-dashed">
                        {m.inviteEmail[0]?.toUpperCase() ?? "?"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate font-mono">{m.inviteEmail}</p>
                        <div className="flex items-center gap-1 mt-0.5">
                          <Clock className="w-2.5 h-2.5 text-yellow-400" />
                          <span className="text-xs text-yellow-400/80">Invite pending</span>
                        </div>
                      </div>
                      <Badge className={`${roleConf.className} text-xs shrink-0`}>
                        {roleConf.label}
                      </Badge>
                      {isOwner && (
                        <button
                          onClick={() => onRemove(m.id, m.inviteEmail)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive ml-1"
                          data-testid={`button-revoke-${m.id}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}

            {accepted.length === 0 && pending.length === 0 && (
              <div className="text-center py-6">
                <Users className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">No collaborators yet.</p>
                {isOwner && (
                  <button
                    onClick={() => setShowInviteForm(true)}
                    className="text-xs text-primary hover:underline mt-1"
                  >
                    Invite someone
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
