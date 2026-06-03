export type AgentType = "iframe" | "stock" | "sector" | "tax" | "influencer" | "instagram";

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
    id: "influencer",
    name: "Influencer Analyzer",
    description: "Validate YouTube finfluencer picks: extract stock recommendations, verify entry/target prices against real data, and calculate channel win rate & ROI",
    icon: "🎯",
    color: "amber",
    type: "influencer",
    port: 8080,
  },
  {
    id: "instagram",
    name: "Instagram Analyzer",
    description: "Analyze Instagram finfluencer posts for stock picks and validate entry/target prices against real market data",
    icon: "📸",
    color: "rose",
    type: "instagram",
    port: 8080,
  },
  {
    id: "fitness",
    name: "Fitness Trainer",
    description: "Personalized workout plan wizard — goal, equipment, schedule, and injury-safe programming in minutes",
    icon: "💪",
    color: "green",
    type: "iframe",
    url: "http://localhost:3200",
    port: 3200,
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
