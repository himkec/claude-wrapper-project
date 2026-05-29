export type AgentType = "iframe" | "stock" | "sector" | "tax";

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
    id: "sector",
    name: "Sector Deep Dive",
    description: "Sector rankings, subsector drill-down, and AI-generated interactive stack dashboards",
    icon: "🔭",
    color: "emerald",
    type: "sector",
    port: 8080,
  },
  {
    id: "tax",
    name: "Tax Advisor",
    description: "US→India H1B relocation tax planning: 401k, Roth, RNOR window, FBAR, DTAA strategies with PDF report",
    icon: "🧾",
    color: "purple",
    type: "tax",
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
