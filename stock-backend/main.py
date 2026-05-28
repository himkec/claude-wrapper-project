import asyncio
import os
import sys
import time
from pathlib import Path
from typing import List

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

STOCK_PROJECT = Path(__file__).parent.parent.parent / "claude_stock-analysis" / "stock_analyzer"
REPORTS_DIR = STOCK_PROJECT / "reports"
SNAPSHOTS_DIR = STOCK_PROJECT / "snapshots"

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
