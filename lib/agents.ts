export type AgentType = "iframe" | "stock";

export interface Agent {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  type: AgentType;
  url?: string;
  port?: number;
}

export const agents: Agent[] = [
  {
    id: "stock",
    name: "Stock Analysis",
    description: "Fundamental · Technical · Sentiment · AI — generates PDF reports per ticker",
    icon: "📈",
    color: "blue",
    type: "stock",
    port: 8080,
  },
  {
    id: "options",
    name: "Options Trading",
    description: "Wheel strategy options trader with Robinhood live data",
    icon: "⚙️",
    color: "emerald",
    type: "iframe",
    url: "http://localhost:8501",
    port: 8501,
  },
  {
    id: "retirement",
    name: "Retirement Planning",
    description: "AI-powered retirement income, tax, and investment planner",
    icon: "🏦",
    color: "purple",
    type: "iframe",
    url: "http://localhost:3000",
    port: 3000,
  },
];
