import asyncio
import json
import os
import sys
import time
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, StreamingResponse
from pydantic import BaseModel

STOCK_PROJECT = Path(__file__).parent.parent.parent / "claude_stock-analysis" / "stock_analyzer"
REPORTS_DIR = STOCK_PROJECT / "reports"
SNAPSHOTS_DIR = STOCK_PROJECT / "snapshots"

INFLUENCER_PROJECT = Path(__file__).parent.parent.parent / "claude-influencers-stock-analysis"
INSTAGRAM_PROJECT  = Path(__file__).parent.parent.parent / "claude-instagram-stock-analysis"

# Make the stock_analyzer, influencer_analyzer, and instagram_analyzer packages importable
if str(STOCK_PROJECT) not in sys.path:
    sys.path.insert(0, str(STOCK_PROJECT))
if str(INFLUENCER_PROJECT) not in sys.path:
    sys.path.insert(0, str(INFLUENCER_PROJECT))
if str(INSTAGRAM_PROJECT) not in sys.path:
    sys.path.insert(0, str(INSTAGRAM_PROJECT))

app = FastAPI(title="Stock Analysis Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3100", "http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalyzeRequest(BaseModel):
    tickers: List[str]


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/analyze")
async def analyze(req: AnalyzeRequest):
    if not STOCK_PROJECT.exists():
        raise HTTPException(status_code=500, detail=f"Stock project not found at {STOCK_PROJECT}")

    tickers = [t.upper() for t in req.tickers if t.strip()]
    if not tickers:
        raise HTTPException(status_code=400, detail="No tickers provided")

    cmd = [sys.executable, "main.py"] + tickers

    async def stream():
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            cwd=str(STOCK_PROJECT),
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )
        assert proc.stdout is not None
        async for raw in proc.stdout:
            line = raw.decode(errors="replace").rstrip("\n")
            yield f"data: {line}\n\n"
        await proc.wait()
        yield "data: [done]\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream")


@app.post("/download")
async def download(req: AnalyzeRequest):
    if not STOCK_PROJECT.exists():
        raise HTTPException(status_code=500, detail=f"Stock project not found at {STOCK_PROJECT}")

    tickers = [t.upper() for t in req.tickers if t.strip()]
    if not tickers:
        raise HTTPException(status_code=400, detail="No tickers provided")

    cmd = [sys.executable, "download.py"] + tickers

    async def stream():
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            cwd=str(STOCK_PROJECT),
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )
        assert proc.stdout is not None
        async for raw in proc.stdout:
            line = raw.decode(errors="replace").rstrip("\n")
            yield f"data: {line}\n\n"
        await proc.wait()
        yield "data: [done]\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream")


@app.get("/snapshots")
def list_snapshots():
    if not SNAPSHOTS_DIR.exists():
        return []
    snapshots = []
    for f in sorted(SNAPSHOTS_DIR.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        parts = f.stem.split("_")
        ticker = parts[0] if parts else f.stem
        date_str = parts[1] if len(parts) > 1 else ""
        snapshots.append({
            "filename": f.name,
            "ticker": ticker,
            "date": date_str,
            "size_kb": round(f.stat().st_size / 1024, 1),
            "created": int(f.stat().st_mtime),
        })
    return snapshots


@app.get("/reports")
def list_reports():
    if not REPORTS_DIR.exists():
        return []
    reports = []
    for pdf in sorted(REPORTS_DIR.glob("*.pdf"), key=lambda p: p.stat().st_mtime, reverse=True):
        parts = pdf.stem.split("_")
        ticker = parts[0] if parts else pdf.stem
        reports.append(
            {
                "filename": pdf.name,
                "ticker": ticker,
                "created": int(pdf.stat().st_mtime),
            }
        )
    return reports


@app.get("/reports/{filename}")
def get_report(filename: str):
    # Prevent path traversal
    if ".." in filename or "/" in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    path = REPORTS_DIR / filename
    if not path.exists() or path.suffix != ".pdf":
        raise HTTPException(status_code=404, detail="Report not found")
    return FileResponse(str(path), media_type="application/pdf")


@app.delete("/reports/{filename}")
def delete_report(filename: str):
    if ".." in filename or "/" in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    path = REPORTS_DIR / filename
    if not path.exists() or path.suffix != ".pdf":
        raise HTTPException(status_code=404, detail="Report not found")
    path.unlink()
    return {"deleted": filename}


@app.delete("/snapshots/{filename}")
def delete_snapshot(filename: str):
    if ".." in filename or "/" in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    path = SNAPSHOTS_DIR / filename
    if not path.exists() or path.suffix != ".json":
        raise HTTPException(status_code=404, detail="Snapshot not found")
    path.unlink()
    return {"deleted": filename}


# =============================================================================
# Sector Deep Dive endpoints
# =============================================================================

class SectorResearchRequest(BaseModel):
    sector: str
    create_dashboard: bool = True


@app.get("/how-it-works", response_class=HTMLResponse)
async def how_it_works():
    """Serve HOW_IT_WORKS.md as a styled HTML page."""
    doc_path = Path(__file__).parent.parent.parent / "stock-analysis" / "docs" / "HOW_IT_WORKS.md"
    if not doc_path.exists():
        return HTMLResponse("<h2>Documentation not found</h2>", status_code=404)
    content = doc_path.read_text()
    # Embed markdown content as a JS string, render client-side with marked.js
    import json as _json
    safe = _json.dumps(content)
    return HTMLResponse(f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>How the Stock Analysis Works</title>
<script src="https://cdn.jsdelivr.net/npm/marked@9/marked.min.js"></script>
<style>
  *{{box-sizing:border-box;margin:0;padding:0}}
  body{{background:#0a0f1e;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;line-height:1.7;padding:0}}
  #wrap{{max-width:860px;margin:0 auto;padding:40px 24px 80px}}
  h1{{font-size:2rem;font-weight:800;color:#f8fafc;margin:0 0 8px}}
  h2{{font-size:1.35rem;font-weight:700;color:#f1f5f9;margin:2.2rem 0 .8rem;padding-bottom:6px;border-bottom:1px solid #1e293b}}
  h3{{font-size:1.05rem;font-weight:600;color:#cbd5e1;margin:1.6rem 0 .5rem}}
  h4{{font-size:.95rem;font-weight:600;color:#94a3b8;margin:1.2rem 0 .4rem}}
  p{{margin:.6rem 0 1rem;color:#cbd5e1}}
  a{{color:#60a5fa;text-decoration:none}}
  a:hover{{text-decoration:underline}}
  code{{background:#1e293b;color:#7dd3fc;padding:2px 6px;border-radius:4px;font-size:.87em;font-family:monospace}}
  pre{{background:#1e293b;border:1px solid #334155;border-radius:8px;padding:16px;overflow-x:auto;margin:1rem 0}}
  pre code{{background:none;padding:0;color:#e2e8f0}}
  table{{width:100%;border-collapse:collapse;margin:1rem 0;font-size:.88rem}}
  th{{background:#1e293b;color:#94a3b8;font-weight:600;text-transform:uppercase;font-size:.75rem;letter-spacing:.05em;padding:8px 12px;text-align:left;border-bottom:1px solid #334155}}
  td{{padding:8px 12px;border-bottom:1px solid #1e293b;color:#cbd5e1;vertical-align:top}}
  tr:hover td{{background:#111827}}
  blockquote{{border-left:3px solid #3b82f6;padding:8px 16px;margin:1rem 0;background:#0f172a;border-radius:0 6px 6px 0;color:#94a3b8}}
  ul,ol{{padding-left:1.4rem;margin:.4rem 0 1rem;color:#cbd5e1}}
  li{{margin:.25rem 0}}
  strong{{color:#f1f5f9}}
  em{{color:#94a3b8}}
  hr{{border:none;border-top:1px solid #1e293b;margin:2rem 0}}
  .top-bar{{background:#0f172a;border-bottom:1px solid #1e293b;padding:12px 24px;display:flex;align-items:center;gap:12px;position:sticky;top:0;z-index:10}}
  .top-bar span{{font-size:.8rem;color:#64748b}}
  .badge{{display:inline-block;background:#1e3a5f;color:#60a5fa;border:1px solid #1e40af;border-radius:4px;padding:2px 8px;font-size:.75rem;font-weight:600}}
</style>
</head>
<body>
<div class="top-bar">
  <span class="badge">Stock Analyzer</span>
  <span>Documentation</span>
</div>
<div id="wrap"></div>
<script>
  document.getElementById("wrap").innerHTML = marked.parse({safe});
</script>
</body>
</html>""")


@app.get("/stock/coverage")
async def stock_coverage():
    """
    Return all analyzed stocks from the stock-analysis PostgreSQL DB,
    grouped by CIO verdict (BUY / HOLD / SELL / UNKNOWN).
    """
    import re

    VERDICT_RE = re.compile(
        r"Verdict:\s*\*{0,2}(STRONG BUY|BUY|ACCUMULATE|HOLD|REDUCE|AVOID|SHORT)\*{0,2}",
        re.IGNORECASE,
    )
    CONVICTION_RE = re.compile(r"Conviction:\s*([1-5])/5", re.IGNORECASE)
    BUY_VERDICTS  = {"STRONG BUY", "BUY", "ACCUMULATE"}
    HOLD_VERDICTS = {"HOLD"}
    SELL_VERDICTS = {"REDUCE", "AVOID", "SHORT"}

    def _bucket(v: str) -> str:
        if v in BUY_VERDICTS:  return "BUY"
        if v in HOLD_VERDICTS: return "HOLD"
        if v in SELL_VERDICTS: return "SELL"
        return "UNKNOWN"

    def _parse(md: str | None):
        if not md:
            return "UNKNOWN", None
        m = VERDICT_RE.search(md)
        v = m.group(1).upper() if m else "UNKNOWN"
        c = CONVICTION_RE.search(md)
        return v, int(c.group(1)) if c else None

    def _grade(sc: dict | None) -> str:
        if not sc:
            return "—"
        if sc.get("grade"):
            return sc["grade"]
        total = sc.get("score", 0) or 0
        max_s = sc.get("max_score", 0) or 0
        if not max_s:
            return "—"
        pct = total / max_s * 100
        return "A" if pct >= 80 else "B" if pct >= 65 else "C" if pct >= 50 else "D" if pct >= 35 else "F"

    db_url = os.environ.get("STOCK_DB_URL")
    if not db_url:
        raise HTTPException(status_code=500, detail="STOCK_DB_URL env var not set")

    try:
        import sqlalchemy as sa
        engine = sa.create_engine(db_url, pool_pre_ping=True)
        with engine.connect() as conn:
            sessions = conn.execute(
                sa.text("SELECT ticker, company_name, agents_run, agent_reports, combined_md, created_at FROM research_sessions ORDER BY created_at DESC")
            ).mappings().all()
            ar_rows  = conn.execute(
                sa.text("SELECT ticker, scorecard_json FROM analysis_results")
            ).mappings().all()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"DB error: {e}")

    ar_map: dict[str, dict] = {}
    for row in ar_rows:
        if row["ticker"] not in ar_map:
            ar_map[row["ticker"]] = row["scorecard_json"] or {}

    seen: set[str] = set()
    rows: list[dict] = []
    for sess in sessions:
        tkr = sess["ticker"]
        if tkr in seen:
            continue
        seen.add(tkr)

        verdict, conviction = _parse(sess["combined_md"])
        if verdict == "UNKNOWN":
            for agent_md in (sess["agent_reports"] or {}).values():
                v2, c2 = _parse(agent_md)
                if v2 != "UNKNOWN":
                    verdict, conviction = v2, c2
                    break

        rows.append({
            "ticker":    tkr,
            "name":      sess["company_name"] or tkr,
            "verdict":   verdict,
            "conviction": conviction,
            "bucket":    _bucket(verdict),
            "grade":     _grade(ar_map.get(tkr)),
            "agents":    sess["agents_run"] or [],
            "analyzed_at": sess["created_at"].strftime("%Y-%m-%d") if sess["created_at"] else "—",
        })

    return rows


@app.get("/stock/support/{ticker}")
async def stock_support(ticker: str):
    """Return current price, 200d SMA, 52-week low, and suggested buy zone for a ticker."""
    import warnings, math

    ticker = ticker.upper()
    try:
        import yfinance as yf
        import pandas as pd

        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            hist = yf.download(ticker, period="1y", auto_adjust=True, progress=False)

        if hist.empty or len(hist) < 10:
            raise HTTPException(status_code=404, detail="No price data")

        close = hist["Close"].squeeze()
        price  = float(close.iloc[-1])
        low52w = float(close.min())
        sma200 = float(close.rolling(min(200, len(close))).mean().iloc[-1])

        candidates = [sma200, price * 0.90]
        below_current = [c for c in candidates if c < price * 0.99]
        buy_zone = min(below_current) if below_current else price * 0.90
        buy_zone = max(buy_zone, low52w * 1.05)

        return {
            "ticker":       ticker,
            "price":        round(price, 2),
            "sma200":       round(sma200, 2),
            "low52w":       round(low52w, 2),
            "buy_zone":     round(buy_zone, 2),
            "discount_pct": round((buy_zone / price - 1) * 100, 1),
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/stock/top-performers")
async def stock_top_performers():
    """
    Return top S&P 500 stocks ranked by 1Y/3Y/5Y return.
    Fetches S&P 500 from Wikipedia + prices from yfinance.
    Returns [] if data cannot be fetched (no hardcoded fallback).
    Cached in-process for 6 hours.
    """
    return await asyncio.to_thread(_get_top_performers)


# ── in-process 6-hour cache ───────────────────────────────────────────────────
_tp_cache: dict = {"data": None, "ts": 0.0}
_TP_TTL = 6 * 3600


def _get_top_performers() -> list[dict]:
    now = time.time()
    if _tp_cache["data"] is not None and now - _tp_cache["ts"] < _TP_TTL:
        return _tp_cache["data"]
    data = _compute_top_performers()
    _tp_cache["data"] = data
    _tp_cache["ts"] = now
    return data


def _compute_top_performers() -> list[dict]:
    import warnings
    import re
    from datetime import date, timedelta

    try:
        import pandas as pd
        import yfinance as yf
    except ImportError:
        return []

    # ── S&P 500 universe from Wikipedia ──────────────────────────────────────
    try:
        import io, httpx as _httpx
        _headers = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"}
        _resp = _httpx.get("https://en.wikipedia.org/wiki/List_of_S%26P_500_companies", headers=_headers, timeout=20, follow_redirects=True)
        _resp.raise_for_status()
        tables = pd.read_html(io.StringIO(_resp.text), attrs={"id": "constituents"})
        df_sp = tables[0]
        df_sp["Symbol"] = df_sp["Symbol"].str.replace(".", "-", regex=False)
        universe: dict[str, str] = dict(zip(df_sp["Symbol"], df_sp["Security"]))
    except Exception:
        return []   # no fallback — return empty

    tickers = list(universe.keys())
    if not tickers:
        return []

    # ── Download 6Y adjusted close in batches ────────────────────────────────
    BATCH = 50
    today   = date.today()
    cut_1y  = today - timedelta(days=366)
    cut_3y  = today - timedelta(days=3 * 366)
    cut_5y  = today - timedelta(days=5 * 366)

    frames: list = []
    for i in range(0, len(tickers), BATCH):
        batch = tickers[i : i + BATCH]
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                raw = yf.download(batch, period="6y", auto_adjust=True,
                                  progress=False, threads=True)
            if raw.empty:
                continue
            import pandas as pd
            closes = raw["Close"] if isinstance(raw.columns, pd.MultiIndex) else raw[["Close"]].rename(columns={"Close": batch[0]})
            frames.append(closes)
        except Exception:
            pass

    if not frames:
        return []

    import pandas as pd
    prices = pd.concat(frames, axis=1)
    prices.index = pd.to_datetime(prices.index).normalize()
    prices.sort_index(inplace=True)

    def _nearest_price(cutoff: date) -> pd.Series:
        target = pd.Timestamp(cutoff)
        for delta in range(15):
            ts = target - pd.Timedelta(days=delta)
            if ts in prices.index:
                return prices.loc[ts]
        idx = max(0, prices.index.searchsorted(target) - 1)
        return prices.iloc[idx]

    latest    = prices.iloc[-1]
    px_1y     = _nearest_price(cut_1y)
    px_3y     = _nearest_price(cut_3y)
    px_5y     = _nearest_price(cut_5y)

    rows = []
    for tkr in prices.columns:
        cur = latest.get(tkr)
        if cur is None or (hasattr(cur, "__float__") and (cur != cur)) or cur == 0:
            continue
        import math
        def ret(base_series: pd.Series) -> float | None:
            base = base_series.get(tkr)
            if base is None or math.isnan(float(base)) or base == 0:
                return None
            return round((float(cur) / float(base) - 1) * 100, 2)

        rows.append({
            "ticker":  tkr,
            "name":    universe.get(tkr, tkr),
            "return_1y": ret(px_1y),
            "return_3y": ret(px_3y),
            "return_5y": ret(px_5y),
        })

    # Sort by 1Y return descending, put None last
    rows.sort(key=lambda r: r["return_1y"] if r["return_1y"] is not None else -9999, reverse=True)
    return rows


@app.get("/stock/analyst-forecast/{ticker}")
async def stock_analyst_forecast(ticker: str):
    """
    Wall St. analyst forecast for a ticker:
    price target consensus, grade breakdown, forward EPS/revenue estimates,
    and recent upgrade/downgrade actions.
    """
    from config import FMP_API_KEY, FMP_BASE_URL
    import httpx as _hx
    from datetime import datetime, timedelta

    t = ticker.upper()
    base = FMP_BASE_URL
    key = FMP_API_KEY

    async def _get(path: str, params: dict | None = None) -> list | dict:
        p = {"symbol": t, "apikey": key, **(params or {})}
        async with _hx.AsyncClient(timeout=15) as c:
            r = await c.get(f"{base}/{path}", params=p)
        if r.status_code != 200:
            return {}
        data = r.json()
        return data if data is not None else {}

    pt_raw, grades_raw, est_raw, upgrades_raw = await asyncio.gather(
        _get("price-target-consensus"),
        _get("grades-consensus"),
        _get("analyst-estimates", {"limit": 4, "period": "annual"}),
        _get("upgrades-downgrades", {"limit": 30}),
    )

    # Normalise single-item list responses
    pt = (pt_raw[0] if isinstance(pt_raw, list) and pt_raw else pt_raw) or {}
    grades = (grades_raw[0] if isinstance(grades_raw, list) and grades_raw else grades_raw) or {}
    estimates = est_raw if isinstance(est_raw, list) else []
    upgrades_raw_list = upgrades_raw if isinstance(upgrades_raw, list) else []

    # Filter upgrades/downgrades to last 90 days
    cutoff = (datetime.now() - timedelta(days=90)).strftime("%Y-%m-%d")
    recent_actions = []
    for r in upgrades_raw_list:
        date_str = str(r.get("date") or r.get("publishedDate") or "")[:10]
        if date_str < cutoff:
            continue
        action_raw = (r.get("action") or r.get("gradingAction") or "").lower()
        if "upgrade" in action_raw:
            action = "Upgrade"
        elif "downgrade" in action_raw:
            action = "Downgrade"
        else:
            action = "Reiterate"
        recent_actions.append({
            "date": date_str,
            "firm": r.get("gradingCompany") or r.get("firm") or "",
            "action": action,
            "from_grade": r.get("previousGrade") or r.get("fromGrade") or "",
            "to_grade": r.get("newGrade") or r.get("toGrade") or "",
        })
    recent_actions.sort(key=lambda x: x["date"], reverse=True)

    strong_buy = int(grades.get("strongBuy") or 0)
    buy        = int(grades.get("buy") or 0)
    hold       = int(grades.get("hold") or 0)
    sell       = int(grades.get("sell") or 0)
    strong_sell = int(grades.get("strongSell") or 0)
    total_analysts = strong_buy + buy + hold + sell + strong_sell
    bullish = strong_buy + buy
    bearish = sell + strong_sell
    if total_analysts > 0:
        if bullish / total_analysts >= 0.6:
            sentiment = "Bullish"
        elif bearish / total_analysts >= 0.4:
            sentiment = "Bearish"
        else:
            sentiment = "Neutral"
    else:
        sentiment = "No data"

    est_rows = []
    for e in estimates:
        rev_avg = float(e.get("revenueAvg") or e.get("estimatedRevenueAvg") or 0)
        rev_low = float(e.get("revenueLow") or e.get("estimatedRevenueLow") or 0)
        rev_high = float(e.get("revenueHigh") or e.get("estimatedRevenueHigh") or 0)
        eps_avg = float(e.get("epsAvg") or e.get("estimatedEpsAvg") or 0)
        eps_low = float(e.get("epsLow") or e.get("estimatedEpsLow") or 0)
        eps_high = float(e.get("epsHigh") or e.get("estimatedEpsHigh") or 0)
        est_rows.append({
            "period": str(e.get("date", ""))[:7],
            "rev_avg_b": round(rev_avg / 1e9, 2),
            "rev_low_b": round(rev_low / 1e9, 2),
            "rev_high_b": round(rev_high / 1e9, 2),
            "eps_avg": round(eps_avg, 2),
            "eps_low": round(eps_low, 2),
            "eps_high": round(eps_high, 2),
            "n_rev": int(e.get("numAnalystsRevenue") or e.get("numberAnalystEstimatedRevenue") or 0),
            "n_eps": int(e.get("numAnalystsEps") or e.get("numberAnalystsEstimatedEps") or 0),
        })

    up_count   = sum(1 for a in recent_actions if a["action"] == "Upgrade")
    down_count = sum(1 for a in recent_actions if a["action"] == "Downgrade")

    return {
        "ticker": t,
        "price_target": {
            "mean":   float(pt.get("targetConsensus") or pt.get("targetMean") or 0) or None,
            "median": float(pt.get("targetMedian") or 0) or None,
            "high":   float(pt.get("targetHigh") or 0) or None,
            "low":    float(pt.get("targetLow") or 0) or None,
        },
        "ratings": {
            "strong_buy": strong_buy,
            "buy": buy,
            "hold": hold,
            "sell": sell,
            "strong_sell": strong_sell,
            "total": total_analysts,
            "sentiment": sentiment,
        },
        "estimates": est_rows,
        "revisions": {
            "upgrades_90d": up_count,
            "downgrades_90d": down_count,
            "recent_actions": recent_actions[:15],
        },
    }


@app.get("/sector/ranking")
async def sector_ranking():
    """Return SPDR ETF sector returns ranked by 5Y performance."""
    from analysis.sector_overview import load_sector_returns
    try:
        rows = await asyncio.to_thread(load_sector_returns)
        return rows
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/sector/subsectors")
async def sector_subsectors(sector: str = Query(...)):
    """Return top subsectors for a given broad GICS sector."""
    from analysis.sector_overview import fetch_subsectors
    try:
        subs = await asyncio.to_thread(fetch_subsectors, sector)
        return subs
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/sector/research")
async def sector_research(req: SectorResearchRequest):
    """Stream sector deep-dive research as SSE JSON events."""
    from analysis.sector_research import run_sector_research

    loop = asyncio.get_event_loop()
    queue: asyncio.Queue = asyncio.Queue()

    def producer():
        try:
            for event in run_sector_research(req.sector, create_dashboard=req.create_dashboard):
                asyncio.run_coroutine_threadsafe(queue.put(event), loop).result()
        finally:
            asyncio.run_coroutine_threadsafe(queue.put(None), loop).result()

    async def stream():
        loop.run_in_executor(None, producer)
        while True:
            event = await queue.get()
            if event is None:
                break
            yield f"data: {json.dumps(event)}\n\n"
        yield 'data: {"type":"done"}\n\n'

    return StreamingResponse(stream(), media_type="text/event-stream")


# =============================================================================
# Tax Advisor endpoints
# =============================================================================

class TaxProfileRequest(BaseModel):
    age: int
    filing_status: str = "mfj"
    spouse_age: int = 35
    dependents: int = 0
    h1b_start_year: int
    departure_date: str
    us_state: str = "CA"
    india_state: str = "Karnataka"
    retirement_age: int = 60
    k401_traditional: float = 0
    k401_roth: float = 0
    ira_traditional: float = 0
    roth_ira: float = 0
    hsa: float = 0
    brokerage_value: float = 0
    brokerage_cost_basis: float = 0
    brokerage_ltcg_pct: float = 0.70
    savings_checking: float = 0
    us_home_fmv: float = 0
    us_home_cost_basis: float = 0
    us_home_years_primary: int = 0
    us_home_mortgage_balance: float = 0
    rsu_vested_value: float = 0
    espp_value: float = 0
    espp_cost_basis: float = 0
    annual_us_income: float = 0
    india_annual_income_inr: float = 0
    # Spouse accounts (dual H1B)
    spouse_k401_traditional: float = 0
    spouse_k401_roth: float = 0
    spouse_ira_traditional: float = 0
    spouse_roth_ira: float = 0
    spouse_hsa: float = 0
    spouse_brokerage_value: float = 0
    spouse_brokerage_cost_basis: float = 0
    spouse_brokerage_ltcg_pct: float = 0.70
    spouse_annual_us_income: float = 0
    spouse_rsu_vested_value: float = 0
    spouse_espp_value: float = 0
    spouse_espp_cost_basis: float = 0
    plan_529: float = 0
    deferred_comp: float = 0
    stock_options_value: float = 0
    nro_balance: float = 0
    spouse_h1b_start_year: int = 0
    india_days_last_7_years: int = 60
    ss_quarters_earned: int = 0
    # Children
    children_us_citizen: int = 0
    children_india_citizen: int = 0
    roth_contributions_basis: float = 0
    # 401k strategy
    k401_strategy: str = "sepp"
    k401_sepp_split_pct: float = 0.30
    usd_inr_rate: float = 84.0
    annual_return_pct: float = 7.0
    run_scenarios: list = []


class TaxPDFRequest(BaseModel):
    profile: TaxProfileRequest
    advisor_text: str = ""


def _build_tax_profile(req: TaxProfileRequest):
    from tax_engine.models import TaxProfile
    return TaxProfile(
        age=req.age, filing_status=req.filing_status, spouse_age=req.spouse_age,
        dependents=req.dependents, h1b_start_year=req.h1b_start_year,
        spouse_h1b_start_year=req.spouse_h1b_start_year,
        departure_date=req.departure_date, us_state=req.us_state,
        india_state=req.india_state, retirement_age=req.retirement_age,
        k401_traditional=req.k401_traditional, k401_roth=req.k401_roth,
        ira_traditional=req.ira_traditional, roth_ira=req.roth_ira,
        hsa=req.hsa, brokerage_value=req.brokerage_value,
        brokerage_cost_basis=req.brokerage_cost_basis,
        brokerage_ltcg_pct=req.brokerage_ltcg_pct,
        savings_checking=req.savings_checking,
        us_home_fmv=req.us_home_fmv, us_home_cost_basis=req.us_home_cost_basis,
        us_home_years_primary=req.us_home_years_primary,
        us_home_mortgage_balance=req.us_home_mortgage_balance,
        rsu_vested_value=req.rsu_vested_value, espp_value=req.espp_value,
        espp_cost_basis=req.espp_cost_basis,
        annual_us_income=req.annual_us_income,
        india_annual_income_inr=req.india_annual_income_inr,
        spouse_k401_traditional=req.spouse_k401_traditional,
        spouse_k401_roth=req.spouse_k401_roth,
        spouse_ira_traditional=req.spouse_ira_traditional,
        spouse_roth_ira=req.spouse_roth_ira,
        spouse_hsa=req.spouse_hsa,
        spouse_brokerage_value=req.spouse_brokerage_value,
        spouse_brokerage_cost_basis=req.spouse_brokerage_cost_basis,
        spouse_brokerage_ltcg_pct=req.spouse_brokerage_ltcg_pct,
        spouse_annual_us_income=req.spouse_annual_us_income,
        spouse_rsu_vested_value=req.spouse_rsu_vested_value,
        spouse_espp_value=req.spouse_espp_value,
        spouse_espp_cost_basis=req.spouse_espp_cost_basis,
        plan_529=req.plan_529,
        deferred_comp=req.deferred_comp,
        stock_options_value=req.stock_options_value,
        nro_balance=req.nro_balance,
        india_days_last_7_years=req.india_days_last_7_years,
        ss_quarters_earned=req.ss_quarters_earned,
        children_us_citizen=req.children_us_citizen,
        children_india_citizen=req.children_india_citizen,
        roth_contributions_basis=req.roth_contributions_basis,
        k401_strategy=req.k401_strategy,
        k401_sepp_split_pct=req.k401_sepp_split_pct,
        usd_inr_rate=req.usd_inr_rate,
        annual_return_pct=req.annual_return_pct,
        run_scenarios=req.run_scenarios or [],
    )


def _result_to_dict(results) -> dict:
    import dataclasses
    def _convert(obj):
        if dataclasses.is_dataclass(obj):
            return {k: _convert(v) for k, v in dataclasses.asdict(obj).items()}
        if isinstance(obj, list):
            return [_convert(i) for i in obj]
        if isinstance(obj, dict):
            return {k: _convert(v) for k, v in obj.items()}
        return obj
    return _convert(results)


@app.post("/tax/analyze")
async def tax_analyze(req: TaxProfileRequest):
    from tax_engine.scenarios import run_full_analysis
    try:
        profile = _build_tax_profile(req)
        results = await asyncio.to_thread(run_full_analysis, profile)
        return _result_to_dict(results)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/tax/advise")
async def tax_advise(req: TaxProfileRequest):
    from tax_engine.scenarios import run_full_analysis
    from tax_engine.advisor import stream_tax_advice

    loop = asyncio.get_event_loop()
    queue: asyncio.Queue = asyncio.Queue()

    def producer():
        try:
            profile = _build_tax_profile(req)
            results = run_full_analysis(profile)
            for chunk in stream_tax_advice(profile, results):
                asyncio.run_coroutine_threadsafe(queue.put(chunk), loop).result()
        finally:
            asyncio.run_coroutine_threadsafe(queue.put(None), loop).result()

    async def stream():
        loop.run_in_executor(None, producer)
        while True:
            chunk = await queue.get()
            if chunk is None:
                break
            yield f"data: {json.dumps({'text': chunk})}\n\n"
        yield 'data: {"type":"done"}\n\n'

    return StreamingResponse(stream(), media_type="text/event-stream")


class TaxChatRequest(BaseModel):
    profile: TaxProfileRequest
    results: dict                  # full analysis result from /tax/analyze
    messages: list[dict]           # [{role: "user"|"assistant", content: "..."}]


@app.post("/tax/chat")
async def tax_chat(req: TaxChatRequest):
    import anthropic
    import config as cfg
    client = anthropic.Anthropic(api_key=cfg.ANTHROPIC_API_KEY)

    # Summarise the results compactly so the context fits comfortably
    results_json = json.dumps(req.results, default=str)

    system = f"""You are a tax plan assistant embedded in a US→India H1B relocation tax advisor tool.
The user has just run a tax analysis and is asking questions about THEIR specific report shown on screen.

## Ground rules — MUST follow
1. Answer ONLY using the report data provided in the JSON block below.
2. Never invent numbers, rates, strategies, or rules that are not visible in the report.
3. Never suggest external websites, advisors, articles, or data sources.
4. If a question cannot be answered from the report data say exactly:
   "That detail isn't in your current report. Try re-running the analysis with updated inputs."
5. Be concise. Use bullet points and inline numbers from the report. Format amounts the same way the report does ($ for USD, ₹/Cr/L for INR).
6. You may explain WHY a number is what it is (e.g. why SEPP avoids the 10% penalty), as long as the explanation is grounded in the report.

## User profile snapshot
- Departure: {req.profile.departure_date}  |  State: {req.profile.us_state}  |  Age: {req.profile.age}  |  Filing: {req.profile.filing_status}
- Annual US income: ${req.profile.annual_us_income:,.0f}  |  USD/INR rate: {req.profile.usd_inr_rate}

## Full report data (JSON)
{results_json}
"""

    def stream():
        with client.messages.stream(
            model="claude-sonnet-4-6",
            max_tokens=1024,
            system=system,
            messages=req.messages,
        ) as s:
            for text in s.text_stream:
                yield f"data: {json.dumps({'text': text})}\n\n"
        yield 'data: {"type":"done"}\n\n'

    return StreamingResponse(stream(), media_type="text/event-stream")


# =============================================================================
# Influencer Analyzer endpoints
# =============================================================================

class InfluencerRequest(BaseModel):
    channel_url: Optional[str] = None
    video_urls: Optional[List[str]] = None
    max_videos: int = 10


@app.post("/influencer/analyze")
async def influencer_analyze(req: InfluencerRequest):
    """Stream influencer recommendation analysis as SSE JSON events."""
    from influencer_analyzer.analyzer import analyze_videos

    loop = asyncio.get_event_loop()
    queue: asyncio.Queue = asyncio.Queue()

    def producer():
        try:
            for event in analyze_videos(
                channel_url=req.channel_url or "",
                video_urls=req.video_urls,
                max_videos=req.max_videos,
            ):
                asyncio.run_coroutine_threadsafe(queue.put(event), loop).result()
        finally:
            asyncio.run_coroutine_threadsafe(queue.put(None), loop).result()

    async def stream():
        loop.run_in_executor(None, producer)
        while True:
            event = await queue.get()
            if event is None:
                break
            yield f"data: {json.dumps(event, default=str)}\n\n"
        yield 'data: {"type":"done_stream"}\n\n'

    return StreamingResponse(stream(), media_type="text/event-stream")


@app.get("/influencer/reports")
def list_influencer_reports():
    """List saved channel analysis reports."""
    reports_dir = INFLUENCER_PROJECT / "reports"
    if not reports_dir.exists():
        return []
    rows = []
    seen: set[str] = set()
    for f in sorted(reports_dir.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        base = f.stem
        if base not in seen:
            seen.add(base)
            rows.append({
                "name": base,
                "created": int(f.stat().st_mtime),
                "json_kb": round(f.stat().st_size / 1024, 1),
                "has_csv": (reports_dir / f"{base}.csv").exists(),
            })
    return rows


@app.get("/influencer/reports/{name}/data")
def get_influencer_report_data(name: str):
    """Return parsed report JSON for in-UI rendering."""
    if ".." in name or "/" in name:
        raise HTTPException(status_code=400, detail="Invalid report name")
    path = INFLUENCER_PROJECT / "reports" / f"{name}.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Report not found")
    return json.loads(path.read_text())


@app.get("/influencer/reports/{name}")
def download_influencer_report(name: str, fmt: str = "json"):
    """Download a saved report as JSON or CSV."""
    if ".." in name or "/" in name:
        raise HTTPException(status_code=400, detail="Invalid report name")
    reports_dir = INFLUENCER_PROJECT / "reports"
    ext = "csv" if fmt == "csv" else "json"
    path = reports_dir / f"{name}.{ext}"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Report not found")
    media = "text/csv" if ext == "csv" else "application/json"
    return FileResponse(str(path), media_type=media, filename=f"{name}.{ext}")


@app.get("/influencer/transcript")
async def influencer_transcript(video_url: str = Query(...)):
    """Return a formatted HTML page containing the full transcript of a YouTube video."""
    from influencer_analyzer.youtube_fetcher import fetch_video_info

    try:
        video = await asyncio.to_thread(fetch_video_info, video_url)
    except Exception as exc:
        return HTMLResponse(
            f"<h2>Error fetching transcript</h2><pre>{exc}</pre>", status_code=500
        )

    if not video.transcript:
        return HTMLResponse(
            "<h2>No transcript available for this video.</h2>"
            f"<p><a href='{video_url}' target='_blank'>Open on YouTube</a></p>",
            status_code=200,
        )

    # Break transcript into paragraphs at sentence boundaries (~80 words each)
    words = video.transcript.split()
    chunks, buf = [], []
    for w in words:
        buf.append(w)
        if len(buf) >= 80 and w.endswith((".", "!", "?")):
            chunks.append(" ".join(buf))
            buf = []
    if buf:
        chunks.append(" ".join(buf))
    paragraphs = "".join(f"<p>{c}</p>" for c in chunks)

    html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{video.title}</title>
<style>
  body {{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;
         background:#0f172a;color:#e2e8f0;line-height:1.7}}
  h1   {{font-size:1.3rem;color:#f8fafc;margin-bottom:4px}}
  .meta{{font-size:.85rem;color:#64748b;margin-bottom:28px}}
  a    {{color:#60a5fa}}
  p    {{margin:0 0 1em;text-align:justify}}
</style>
</head>
<body>
<h1>{video.title}</h1>
<div class="meta">
  Published: {video.publish_date} &nbsp;·&nbsp;
  <a href="{video_url}" target="_blank" rel="noopener">Open on YouTube ↗</a>
</div>
{paragraphs}
</body>
</html>"""

    return HTMLResponse(html)


# =============================================================================
# Instagram Analyzer endpoints
# =============================================================================

class InstagramRequest(BaseModel):
    profile_url: Optional[str] = None
    post_urls: Optional[List[str]] = None
    max_posts: int = 20


@app.post("/instagram/analyze")
async def instagram_analyze(req: InstagramRequest):
    """Stream Instagram recommendation analysis as SSE JSON events."""
    from instagram_analyzer.analyzer import analyze_posts

    loop = asyncio.get_event_loop()
    queue: asyncio.Queue = asyncio.Queue()

    def producer():
        try:
            for event in analyze_posts(
                profile_url=req.profile_url or "",
                post_urls=req.post_urls,
                max_posts=req.max_posts,
            ):
                asyncio.run_coroutine_threadsafe(queue.put(event), loop).result()
        finally:
            asyncio.run_coroutine_threadsafe(queue.put(None), loop).result()

    async def stream():
        loop.run_in_executor(None, producer)
        while True:
            event = await queue.get()
            if event is None:
                break
            yield f"data: {json.dumps(event, default=str)}\n\n"
        yield 'data: {"type":"done_stream"}\n\n'

    return StreamingResponse(stream(), media_type="text/event-stream")


@app.get("/instagram/reports")
def list_instagram_reports():
    reports_dir = INSTAGRAM_PROJECT / "reports"
    if not reports_dir.exists():
        return []
    rows = []
    seen: set[str] = set()
    for f in sorted(reports_dir.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        base = f.stem
        if base not in seen:
            seen.add(base)
            rows.append({
                "name": base,
                "created": int(f.stat().st_mtime),
                "json_kb": round(f.stat().st_size / 1024, 1),
                "has_csv": (reports_dir / f"{base}.csv").exists(),
            })
    return rows


@app.get("/instagram/reports/{name}/data")
def get_instagram_report_data(name: str):
    if ".." in name or "/" in name:
        raise HTTPException(status_code=400, detail="Invalid report name")
    path = INSTAGRAM_PROJECT / "reports" / f"{name}.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Report not found")
    return json.loads(path.read_text())


@app.get("/instagram/reports/{name}")
def download_instagram_report(name: str, fmt: str = "json"):
    if ".." in name or "/" in name:
        raise HTTPException(status_code=400, detail="Invalid report name")
    reports_dir = INSTAGRAM_PROJECT / "reports"
    ext = "csv" if fmt == "csv" else "json"
    path = reports_dir / f"{name}.{ext}"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Report not found")
    media = "text/csv" if ext == "csv" else "application/json"
    return FileResponse(str(path), media_type=media, filename=f"{name}.{ext}")


@app.post("/tax/pdf")
async def tax_pdf(req: TaxPDFRequest):
    from tax_engine.scenarios import run_full_analysis
    from tax_engine.pdf_report import generate_tax_pdf
    try:
        profile = _build_tax_profile(req.profile)
        results = await asyncio.to_thread(run_full_analysis, profile)
        path    = await asyncio.to_thread(generate_tax_pdf, profile, results, req.advisor_text)
        suffix  = Path(path).suffix
        media   = "application/pdf" if suffix == ".pdf" else "text/html"
        return FileResponse(path, media_type=media, filename=Path(path).name)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
