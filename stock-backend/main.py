import asyncio
import json
import os
import sys
import time
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

STOCK_PROJECT = Path(__file__).parent.parent.parent / "claude_stock-analysis" / "stock_analyzer"
REPORTS_DIR = STOCK_PROJECT / "reports"
SNAPSHOTS_DIR = STOCK_PROJECT / "snapshots"

# Make the stock_analyzer package importable
if str(STOCK_PROJECT) not in sys.path:
    sys.path.insert(0, str(STOCK_PROJECT))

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
    return snapshots[:50]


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
    return reports[:30]  # most recent 30


@app.get("/reports/{filename}")
def get_report(filename: str):
    # Prevent path traversal
    if ".." in filename or "/" in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    path = REPORTS_DIR / filename
    if not path.exists() or path.suffix != ".pdf":
        raise HTTPException(status_code=404, detail="Report not found")
    return FileResponse(str(path), media_type="application/pdf")


# =============================================================================
# Sector Deep Dive endpoints
# =============================================================================

class SectorResearchRequest(BaseModel):
    sector: str
    create_dashboard: bool = True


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
