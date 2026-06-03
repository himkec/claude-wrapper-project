"use client";

import { useState } from "react";
import { agents, Agent } from "@/lib/agents";
import StatusBadge from "@/components/StatusBadge";
import AgentFrame from "@/components/AgentFrame";
import StockAnalysis from "@/components/StockAnalysis";
import SectorDeepDive from "@/components/SectorDeepDive";
import TaxAdvisor from "@/components/TaxAdvisor";
import InfluencerAnalysis from "@/components/InfluencerAnalysis";
import InstagramAnalysis from "@/components/InstagramAnalysis";

export default function Home() {
  const [active, setActive] = useState<Agent | null>(null);
  const [pendingTickers, setPendingTickers] = useState<string[]>([]);

  function handleAnalyzeTickers(tickers: string[]) {
    setPendingTickers(tickers);
    setActive(agents.find((a) => a.id === "stock") ?? null);
  }

  const colorMap: Record<string, string> = {
    blue:    "border-blue-500 bg-blue-500/10 text-blue-400",
    emerald: "border-emerald-500 bg-emerald-500/10 text-emerald-400",
    purple:  "border-purple-500 bg-purple-500/10 text-purple-400",
    amber:   "border-amber-500 bg-amber-500/10 text-amber-400",
    rose:    "border-rose-500 bg-rose-500/10 text-rose-400",
    green:   "border-green-500 bg-green-500/10 text-green-400",
  };

  const hoverMap: Record<string, string> = {
    blue:    "hover:border-blue-500/60 hover:bg-blue-500/5",
    emerald: "hover:border-emerald-500/60 hover:bg-emerald-500/5",
    purple:  "hover:border-purple-500/60 hover:bg-purple-500/5",
    amber:   "hover:border-amber-500/60 hover:bg-amber-500/5",
    rose:    "hover:border-rose-500/60 hover:bg-rose-500/5",
    green:   "hover:border-green-500/60 hover:bg-green-500/5",
  };

  const tabActiveMap: Record<string, string> = {
    blue:    "border-b-2 border-blue-500 text-blue-400",
    emerald: "border-b-2 border-emerald-500 text-emerald-400",
    purple:  "border-b-2 border-purple-500 text-purple-400",
    amber:   "border-b-2 border-amber-500 text-amber-400",
    rose:    "border-b-2 border-rose-500 text-rose-400",
    green:   "border-b-2 border-green-500 text-green-400",
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      {/* Top bar */}
      <header className="shrink-0 border-b border-gray-800 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xl">🤖</span>
          <span className="font-semibold text-white">Agent Hub</span>
        </div>
        {active && (
          <div className="flex items-center gap-4">
            {agents.map((a) => (
              <button
                key={a.id}
                onClick={() => setActive(a)}
                className={`pb-1 text-sm font-medium transition-colors ${
                  active.id === a.id
                    ? tabActiveMap[a.color]
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {a.icon} {a.name}
              </button>
            ))}
            <button
              onClick={() => setActive(null)}
              className="text-gray-500 hover:text-white text-sm transition-colors"
            >
              ← Home
            </button>
          </div>
        )}
      </header>

      {/* Body */}
      {!active ? (
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 gap-12">
          <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight">Agent Hub</h1>
            <p className="mt-2 text-gray-400 text-lg">
              Your single entry point to all Claude agents
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 w-full max-w-3xl">
            {agents.map((agent) => (
              <button
                key={agent.id}
                onClick={() => setActive(agent)}
                className={`text-left p-6 rounded-2xl border border-gray-800 transition-all duration-150 ${hoverMap[agent.color]} group`}
              >
                <div className="flex items-start justify-between mb-3">
                  <span className="text-3xl">{agent.icon}</span>
                  <StatusBadge agentId={agent.id} />
                </div>
                <h2 className="font-semibold text-white mb-1">{agent.name}</h2>
                <p className="text-xs text-gray-400 leading-relaxed">{agent.description}</p>
                <div
                  className={`mt-4 inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border ${colorMap[agent.color]}`}
                >
                  Open →
                </div>
              </button>
            ))}
          </div>
        </main>
      ) : (
        <div className="flex-1 min-h-0">
          {active.type === "stock" ? (
            <StockAnalysis
              initialTickers={pendingTickers}
              onTickersConsumed={() => setPendingTickers([])}
            />
          ) : active.type === "sector" ? (
            <SectorDeepDive onAnalyze={handleAnalyzeTickers} />
          ) : active.type === "tax" ? (
            <TaxAdvisor />
          ) : active.type === "influencer" ? (
            <InfluencerAnalysis />
          ) : active.type === "instagram" ? (
            <InstagramAnalysis />
          ) : (
            <AgentFrame
              url={active.url!}
              agentId={active.id}
              agentName={active.name}
            />
          )}
        </div>
      )}
    </div>
  );
}
