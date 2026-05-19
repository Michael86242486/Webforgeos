import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import {
  Cpu, Zap, Globe, Shield, Code2, Database, Layers,
  ArrowRight, Activity, Server, GitBranch, Terminal
} from "lucide-react";

const fadeIn = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.1, duration: 0.5 } }),
};

const pillar = [
  {
    icon: Cpu,
    title: "Architect Agent",
    description: "AI-powered system design. Analyzes requirements and blueprints scalable, production-grade architecture in seconds.",
    color: "text-blue-400",
    border: "border-blue-500/20",
    bg: "bg-blue-500/5",
  },
  {
    icon: Code2,
    title: "UI Engineer Agent",
    description: "Generates pixel-perfect frontend components. React, Vue, Angular — any framework, any design system.",
    color: "text-emerald-400",
    border: "border-emerald-500/20",
    bg: "bg-emerald-500/5",
  },
  {
    icon: Server,
    title: "DevOps Cluster",
    description: "Automated deployment to OpenShift Kubernetes. ConfigMaps, Pods, Services, Routes — full cloud-native pipeline.",
    color: "text-violet-400",
    border: "border-violet-500/20",
    bg: "bg-violet-500/5",
  },
];

const pricingTiers = [
  {
    name: "Starter",
    price: "$0",
    period: "forever",
    description: "For solo builders and experiments",
    features: ["3 active projects", "50 AI generation credits/mo", "Basic OpenShift deployment", "Community support"],
    cta: "Start Building",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$49",
    period: "per month",
    description: "For serious developers shipping fast",
    features: ["Unlimited projects", "2,000 AI generation credits/mo", "Priority deployments", "Real-time workspace console", "Keep-alive pinger", "Priority support"],
    cta: "Go Pro",
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "contact us",
    description: "For teams and organizations",
    features: ["Everything in Pro", "Custom LLM endpoints", "Dedicated OpenShift cluster", "SSO & RBAC", "SLA guarantee", "Dedicated support"],
    cta: "Contact Sales",
    highlighted: false,
  },
];

export default function Home() {
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const { data: stats } = useGetDashboardStats({ query: { enabled: isAuthenticated } });

  const heroMetrics = [
    { label: "Projects Forged", value: stats?.totalProjects ?? "2,400+", icon: Layers },
    { label: "Active Deployments", value: stats?.activeDeployments ?? "180+", icon: Globe },
    { label: "Logs Generated", value: stats?.totalLogsGenerated ?? "50K+", icon: Activity },
    { label: "Uptime", value: "99.9%", icon: Shield },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* Hero */}
      <section className="relative min-h-[90vh] flex items-center justify-center grid-pattern overflow-hidden">
        {/* Ambient glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl" />
          <div className="absolute bottom-1/4 right-1/3 w-64 h-64 bg-emerald-600/10 rounded-full blur-3xl" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-6 text-center py-24">
          <motion.div variants={fadeIn} initial="hidden" animate="visible" custom={0}>
            <Badge className="mb-6 bg-blue-500/10 text-blue-300 border-blue-500/30 px-4 py-1.5 text-xs tracking-widest uppercase font-mono">
              Autonomous Cloud-Native Engineering Hub
            </Badge>
          </motion.div>

          <motion.h1
            variants={fadeIn} initial="hidden" animate="visible" custom={1}
            className="text-5xl md:text-7xl font-bold tracking-tight mb-6 leading-none"
          >
            <span className="text-foreground">Build.</span>{" "}
            <span className="text-primary">Forge.</span>{" "}
            <span className="text-foreground">Deploy.</span>
          </motion.h1>

          <motion.p
            variants={fadeIn} initial="hidden" animate="visible" custom={2}
            className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed"
          >
            WebForge OS commands a fleet of AI agents to architect, engineer, and deploy
            your full-stack applications directly to OpenShift Kubernetes — in minutes, not months.
          </motion.p>

          <motion.div
            variants={fadeIn} initial="hidden" animate="visible" custom={3}
            className="flex flex-col sm:flex-row gap-4 justify-center"
          >
            <Button
              size="lg"
              className="gap-2 text-base px-8 glow-blue"
              onClick={() => setLocation(isAuthenticated ? "/forge" : "/register")}
              data-testid="button-cta-primary"
            >
              Start Forging <ArrowRight className="w-4 h-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="gap-2 text-base px-8"
              onClick={() => setLocation("/login")}
              data-testid="button-cta-login"
            >
              <Terminal className="w-4 h-4" /> View Dashboard
            </Button>
          </motion.div>

          {/* Hero metrics */}
          <motion.div
            variants={fadeIn} initial="hidden" animate="visible" custom={5}
            className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-4"
          >
            {heroMetrics.map((m, i) => (
              <div key={i} className="bg-card border border-border rounded-lg p-4 text-center" data-testid={`stat-metric-${i}`}>
                <m.icon className="w-5 h-5 text-primary mx-auto mb-2" />
                <div className="text-2xl font-bold font-mono text-foreground">{m.value}</div>
                <div className="text-xs text-muted-foreground mt-1">{m.label}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Agent Pillars */}
      <section className="max-w-6xl mx-auto px-6 py-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          className="text-center mb-16"
        >
          <Badge className="mb-4 bg-secondary text-muted-foreground border-border text-xs tracking-widest uppercase font-mono">
            Agent Architecture
          </Badge>
          <h2 className="text-4xl font-bold mb-4">Three Agents. One Mission.</h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            A coordinated fleet of specialized AI agents that work in parallel to ship your application — end to end.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-6">
          {pillar.map((p, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }} transition={{ delay: i * 0.15 }}
              className={`border ${p.border} ${p.bg} rounded-xl p-6 flex flex-col gap-4`}
              data-testid={`card-pillar-${i}`}
            >
              <div className={`w-12 h-12 rounded-lg bg-background/80 flex items-center justify-center border ${p.border}`}>
                <p.icon className={`w-6 h-6 ${p.color}`} />
              </div>
              <div>
                <h3 className="text-lg font-semibold mb-2">{p.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{p.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Feature highlights */}
      <section className="border-t border-b border-border bg-card/30">
        <div className="max-w-6xl mx-auto px-6 py-24">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
            >
              <Badge className="mb-4 bg-emerald-500/10 text-emerald-300 border-emerald-500/30 text-xs tracking-widest uppercase font-mono">
                Live Pipeline
              </Badge>
              <h2 className="text-3xl font-bold mb-4">Real-time Workspace Console</h2>
              <p className="text-muted-foreground mb-6 leading-relaxed">
                Watch your app materialize in real time. The workspace console streams every step of the generation pipeline — architecture decisions, component creation, deployment events — with color-coded log levels.
              </p>
              <ul className="space-y-3">
                {["Step-by-step generation logs", "Interactive terminal emulator", "Live deployment monitoring", "Simulated shell commands"].map((f, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
              className="bg-background border border-border rounded-xl p-4 font-mono text-sm"
            >
              <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
                <div className="w-3 h-3 rounded-full bg-destructive" />
                <div className="w-3 h-3 rounded-full bg-yellow-500" />
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <span className="ml-2 text-xs text-muted-foreground">workspace — project-42</span>
              </div>
              {[
                { text: "[architect] Analyzing project requirements...", color: "text-blue-400" },
                { text: "[architect] Architecture design complete", color: "text-emerald-400" },
                { text: "[ui_engineer] Generating React components...", color: "text-blue-400" },
                { text: "[ui_engineer] 14 components created", color: "text-emerald-400" },
                { text: "[devops] Provisioning OpenShift pod...", color: "text-violet-400" },
                { text: "[devops] Route exposed: https://app.ocp.io", color: "text-emerald-400" },
                { text: "[complete] 22 files generated successfully", color: "text-emerald-400" },
              ].map((line, i) => (
                <div key={i} className={`${line.color} text-xs py-0.5`}>{line.text}</div>
              ))}
              <div className="flex items-center gap-1 mt-2 text-emerald-400">
                <span className="text-xs">wf@forge:~$</span>
                <span className="w-2 h-4 bg-emerald-400 cursor-blink inline-block ml-1" />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* OpenShift integration */}
      <section className="max-w-6xl mx-auto px-6 py-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          className="text-center mb-16"
        >
          <Badge className="mb-4 bg-violet-500/10 text-violet-300 border-violet-500/30 text-xs tracking-widest uppercase font-mono">
            Cloud Infrastructure
          </Badge>
          <h2 className="text-4xl font-bold mb-4">Native OpenShift Integration</h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Every generated application is automatically deployed to your OpenShift Kubernetes cluster through a sequential, automated API pipeline.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-4 gap-4">
          {[
            { step: "01", label: "ConfigMap", desc: "Generated code assets stored as Kubernetes ConfigMap manifests", icon: Database },
            { step: "02", label: "Deployment", desc: "Container pod provisioned with runtime image and mounted volumes", icon: Layers },
            { step: "03", label: "Service", desc: "Internal networking layer configured to expose the pod port", icon: GitBranch },
            { step: "04", label: "Route", desc: "Edge route exposed publicly with TLS termination and URL captured", icon: Globe },
          ].map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }} transition={{ delay: i * 0.1 }}
              className="bg-card border border-border rounded-lg p-5"
              data-testid={`card-openshift-step-${i}`}
            >
              <div className="text-xs font-mono text-muted-foreground mb-3">{item.step}</div>
              <item.icon className="w-5 h-5 text-primary mb-3" />
              <h4 className="font-semibold mb-2">{item.label}</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="border-t border-border bg-card/20">
        <div className="max-w-6xl mx-auto px-6 py-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="text-center mb-16"
          >
            <Badge className="mb-4 bg-secondary text-muted-foreground border-border text-xs tracking-widest uppercase font-mono">
              Pricing
            </Badge>
            <h2 className="text-4xl font-bold mb-4">Simple, Transparent Pricing</h2>
            <p className="text-muted-foreground text-lg">Start free. Scale as you ship.</p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {pricingTiers.map((tier, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                className={`rounded-xl border p-6 flex flex-col gap-5 ${
                  tier.highlighted
                    ? "border-primary/50 bg-primary/5 glow-blue"
                    : "border-border bg-card"
                }`}
                data-testid={`card-pricing-${i}`}
              >
                {tier.highlighted && (
                  <Badge className="self-start bg-primary/10 text-primary border-primary/30 text-xs">Most Popular</Badge>
                )}
                <div>
                  <h3 className="text-lg font-semibold">{tier.name}</h3>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-3xl font-bold font-mono">{tier.price}</span>
                    <span className="text-sm text-muted-foreground">/{tier.period}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">{tier.description}</p>
                </div>
                <ul className="space-y-2.5 flex-1">
                  {tier.features.map((f, j) => (
                    <li key={j} className="flex items-center gap-2.5 text-sm">
                      <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  variant={tier.highlighted ? "default" : "outline"}
                  className="w-full"
                  onClick={() => setLocation(isAuthenticated ? "/forge" : "/register")}
                  data-testid={`button-pricing-cta-${i}`}
                >
                  {tier.cta}
                </Button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-6xl mx-auto px-6 py-24 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <h2 className="text-4xl font-bold mb-4">Ready to forge your next app?</h2>
          <p className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto">
            Join developers who ship production applications in minutes with WebForge OS.
          </p>
          <Button
            size="lg"
            className="gap-2 px-10 glow-blue"
            onClick={() => setLocation(isAuthenticated ? "/forge" : "/register")}
            data-testid="button-final-cta"
          >
            Launch Your First Project <ArrowRight className="w-4 h-4" />
          </Button>
        </motion.div>
      </section>
    </div>
  );
}
