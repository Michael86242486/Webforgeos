import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { useCreateProject } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { ChevronRight, ChevronLeft, Zap, Code2, Server, Database, Layers, CheckCircle } from "lucide-react";

const FRONTENDS = ["React", "Vue", "Angular", "Svelte"] as const;
const BACKENDS = ["Node.js/Express", "Python/FastAPI", "Go/Gin", "Rust/Actix"] as const;
const DATABASES = ["PostgreSQL", "MySQL", "SQLite", "MongoDB"] as const;

const forgeSchema = z.object({
  name: z.string().min(1, "Project name required"),
  description: z.string().min(1, "Brief description required"),
  prompt: z.string().min(10, "Please describe your app in at least 10 characters"),
  frontend: z.enum(FRONTENDS),
  backend: z.enum(BACKENDS),
  database: z.enum(DATABASES),
});

type ForgeData = z.infer<typeof forgeSchema>;

const steps = [
  { id: 1, label: "System Intent", icon: Layers },
  { id: 2, label: "Stack Blueprint", icon: Code2 },
  { id: 3, label: "Review & Launch", icon: Zap },
];

export default function Forge() {
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const createProject = useCreateProject();

  useEffect(() => {
    if (!isAuthenticated) setLocation("/login");
  }, [isAuthenticated]);

  const form = useForm<ForgeData>({
    resolver: zodResolver(forgeSchema),
    defaultValues: {
      name: "",
      description: "",
      prompt: "",
      frontend: "React",
      backend: "Node.js/Express",
      database: "PostgreSQL",
    },
  });

  const values = form.watch();

  async function goNext() {
    let valid = false;
    if (step === 1) valid = await form.trigger(["name", "description", "prompt"]);
    else if (step === 2) valid = await form.trigger(["frontend", "backend", "database"]);
    else valid = true;
    if (valid) setStep(s => s + 1);
  }

  async function onSubmit(data: ForgeData) {
    try {
      const project = await createProject.mutateAsync({ data });
      toast({ title: "Forge launched!", description: `${project.name} is now generating.` });
      setLocation(`/workspace/${project.id}`);
    } catch (e: any) {
      toast({ title: "Launch failed", description: e?.data?.error ?? "Could not start generation", variant: "destructive" });
    }
  }

  return (
    <div className="flex-1 overflow-y-auto flex items-start justify-center py-12 px-6">
      <div className="w-full max-w-2xl">
        {/* Step indicator */}
        <div className="flex items-center justify-between mb-10">
          {steps.map((s, i) => (
            <div key={s.id} className="flex items-center flex-1">
              <motion.div
                className={`flex items-center gap-2 ${step >= s.id ? "text-foreground" : "text-muted-foreground"}`}
                animate={{ opacity: step >= s.id ? 1 : 0.5 }}
              >
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono font-bold border transition-colors ${
                  step > s.id ? "bg-emerald-500 border-emerald-500 text-white" :
                  step === s.id ? "bg-primary/10 border-primary text-primary" :
                  "bg-secondary border-border"
                }`}>
                  {step > s.id ? <CheckCircle className="w-4 h-4" /> : s.id}
                </div>
                <span className="text-xs font-medium hidden sm:block">{s.label}</span>
              </motion.div>
              {i < steps.length - 1 && (
                <div className={`flex-1 h-px mx-3 transition-colors ${step > s.id ? "bg-emerald-500/50" : "bg-border"}`} />
              )}
            </div>
          ))}
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}
                  className="space-y-6"
                >
                  <div className="mb-8">
                    <div className="flex items-center gap-2 mb-2">
                      <Layers className="w-5 h-5 text-primary" />
                      <h2 className="text-xl font-bold">Core System Intent</h2>
                    </div>
                    <p className="text-sm text-muted-foreground">Describe what you want to build. Be specific — the AI agents use this to architect your entire application.</p>
                  </div>

                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Name</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="My Awesome App" data-testid="input-project-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="description" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Brief Description</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="A SaaS platform for managing customer orders" data-testid="input-description" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="prompt" render={({ field }) => (
                    <FormItem>
                      <FormLabel>System Prompt</FormLabel>
                      <FormDescription>Describe your app in detail. Include features, user roles, data models, and any specific requirements.</FormDescription>
                      <FormControl>
                        <Textarea
                          {...field}
                          rows={8}
                          placeholder={`Build a multi-tenant SaaS platform for restaurant management. Include:
- Menu management with categories and items
- Order tracking with real-time status updates
- Customer-facing ordering interface
- Admin dashboard with revenue analytics
- Role-based access control (admin, staff, customer)`}
                          className="font-mono text-sm resize-none"
                          data-testid="textarea-prompt"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}
                  className="space-y-6"
                >
                  <div className="mb-8">
                    <div className="flex items-center gap-2 mb-2">
                      <Code2 className="w-5 h-5 text-primary" />
                      <h2 className="text-xl font-bold">Stack Blueprint</h2>
                    </div>
                    <p className="text-sm text-muted-foreground">Configure your technology stack. The Architect Agent will tailor the generated code to these specifications.</p>
                  </div>

                  <FormField control={form.control} name="frontend" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Code2 className="w-3.5 h-3.5" /> Frontend Framework</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-frontend">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {FRONTENDS.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="backend" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Server className="w-3.5 h-3.5" /> Backend Runtime</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-backend">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {BACKENDS.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="database" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Database className="w-3.5 h-3.5" /> Database Layer</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-database">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {DATABASES.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}
                  className="space-y-6"
                >
                  <div className="mb-8">
                    <div className="flex items-center gap-2 mb-2">
                      <Zap className="w-5 h-5 text-primary" />
                      <h2 className="text-xl font-bold">Review & Launch</h2>
                    </div>
                    <p className="text-sm text-muted-foreground">Confirm your configuration and launch the WebForge OS generation pipeline.</p>
                  </div>

                  <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono mb-1">Project</p>
                      <p className="font-semibold" data-testid="review-name">{values.name}</p>
                      <p className="text-sm text-muted-foreground mt-0.5">{values.description}</p>
                    </div>
                    <div className="border-t border-border pt-4">
                      <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono mb-2">Stack</p>
                      <div className="flex flex-wrap gap-2">
                        <Badge className="bg-blue-500/10 text-blue-300 border-blue-500/30">{values.frontend}</Badge>
                        <Badge className="bg-emerald-500/10 text-emerald-300 border-emerald-500/30">{values.backend}</Badge>
                        <Badge className="bg-violet-500/10 text-violet-300 border-violet-500/30">{values.database}</Badge>
                      </div>
                    </div>
                    <div className="border-t border-border pt-4">
                      <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono mb-2">Prompt</p>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap font-mono text-xs bg-background rounded p-3 max-h-32 overflow-y-auto" data-testid="review-prompt">{values.prompt}</p>
                    </div>
                  </div>

                  <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-4">
                    <p className="text-xs text-yellow-300">
                      Launching will start the AI generation pipeline. The Architect, UI Engineer, and DevOps agents will work in sequence to build and deploy your application.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Navigation */}
            <div className="flex items-center justify-between mt-8 pt-6 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => step > 1 ? setStep(s => s - 1) : setLocation("/dashboard")}
                className="gap-2"
                data-testid="button-back"
              >
                <ChevronLeft className="w-4 h-4" />
                {step === 1 ? "Dashboard" : "Back"}
              </Button>

              {step < 3 ? (
                <Button type="button" onClick={goNext} className="gap-2" data-testid="button-next">
                  Next <ChevronRight className="w-4 h-4" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  className="gap-2 glow-blue"
                  disabled={createProject.isPending}
                  data-testid="button-launch"
                >
                  {createProject.isPending ? (
                    <><span className="animate-spin">⟳</span> Launching...</>
                  ) : (
                    <><Zap className="w-4 h-4" /> Launch Forge</>
                  )}
                </Button>
              )}
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
