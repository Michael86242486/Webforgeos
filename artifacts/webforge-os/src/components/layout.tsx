import React from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import logoPath from "@assets/20260504_201444_1779183863836.jpg";
import { useLogout, useGetMyInvites, getGetMyInvitesQueryKey } from "@workspace/api-client-react";
import { InvitesBanner } from "@/components/invites-banner";
import { Bell } from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, setToken, user } = useAuth();
  const [, setLocation] = useLocation();
  const logout = useLogout();

  const { data: invites } = useGetMyInvites({
    query: {
      enabled: isAuthenticated,
      queryKey: getGetMyInvitesQueryKey(),
      refetchInterval: 30_000,
    },
  });
  const pendingCount = invites?.length ?? 0;

  const handleLogout = async () => {
    try { await logout.mutateAsync(); } catch {}
    setToken(null);
    setLocation("/login");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground dark">
      <header className="h-16 border-b border-border bg-card flex items-center justify-between px-6 shrink-0">
        <Link href={isAuthenticated ? "/dashboard" : "/"} className="flex items-center gap-3">
          <img src={logoPath} alt="WebForge OS" className="h-8 w-8 rounded bg-primary" />
          <span className="font-bold tracking-tight text-lg">WebForge OS</span>
        </Link>

        <nav className="flex items-center gap-4">
          {isAuthenticated ? (
            <>
              <Link href="/dashboard" className="text-sm font-medium hover:text-primary transition-colors">
                Dashboard
              </Link>
              <Link href="/chat" className="text-sm font-medium hover:text-primary transition-colors flex items-center gap-1">
                AI Chat
              </Link>
              <Link href="/forge" className="text-sm font-medium hover:text-primary transition-colors">
                Forge
              </Link>
              {/* Invite notification bell */}
              {pendingCount > 0 && (
                <div className="relative" data-testid="invite-bell">
                  <Bell className="w-4 h-4 text-muted-foreground" />
                  <Badge className="absolute -top-1.5 -right-1.5 w-4 h-4 p-0 flex items-center justify-center text-[10px] bg-primary text-primary-foreground border-0">
                    {pendingCount}
                  </Badge>
                </div>
              )}
              <div className="h-4 w-[1px] bg-border mx-2" />
              <span className="text-sm text-muted-foreground mr-2">{user?.email}</span>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm font-medium hover:text-primary transition-colors">
                Log In
              </Link>
              <Button size="sm" onClick={() => setLocation("/register")}>
                Get Started
              </Button>
            </>
          )}
        </nav>
      </header>

      {/* Pending invites banner — shown globally when user has invites */}
      {isAuthenticated && <InvitesBanner />}

      <main className="flex-1 flex flex-col relative overflow-hidden">
        {children}
      </main>
    </div>
  );
}
