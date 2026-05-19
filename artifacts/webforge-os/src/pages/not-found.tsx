import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Terminal } from "lucide-react";

export default function NotFound() {
  const [, setLocation] = useLocation();
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center">
        <div className="font-mono text-8xl font-bold text-primary/20 mb-4">404</div>
        <h1 className="text-2xl font-bold mb-2">Page Not Found</h1>
        <p className="text-muted-foreground mb-8 font-mono text-sm">The route you requested does not exist in this namespace.</p>
        <Button onClick={() => setLocation("/")} className="gap-2">
          <Terminal className="w-4 h-4" /> Return to Base
        </Button>
      </div>
    </div>
  );
}
