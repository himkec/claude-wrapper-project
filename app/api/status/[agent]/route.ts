import { NextRequest, NextResponse } from "next/server";
import { agents } from "@/lib/agents";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ agent: string }> }
) {
  const { agent: agentId } = await params;
  const agent = agents.find((a) => a.id === agentId);

  if (!agent) {
    return NextResponse.json({ running: false });
  }

  // Agents served entirely within Next.js (no external backend) are always available
  if (!agent.port) {
    return NextResponse.json({ running: true });
  }

  // Stock agent has its own backend port
  const checkPort = agent.id === "stock" ? 8080 : agent.port;
  const checkUrl =
    agent.id === "stock"
      ? `http://localhost:${checkPort}/health`
      : `http://localhost:${checkPort}`;

  try {
    const res = await fetch(checkUrl, {
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    return NextResponse.json({ running: res.ok || res.status < 500 });
  } catch {
    return NextResponse.json({ running: false });
  }
}
