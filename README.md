# Agent Hub

Unified wrapper UI for three Claude agents.

## Ports

| Service | Port | Command |
|---|---|---|
| **Agent Hub** (this app) | 3100 | `npm run dev` |
| **Stock backend** | 8080 | `cd stock-backend && uvicorn main:app --port 8080 --reload` |
| **Options Trading** (Streamlit) | 8501 | `cd ../claude-options-trading && streamlit run app.py` |
| **Retirement Planning** frontend | 3000 | `cd ../claude-retirement-planning/frontend && npm run dev` |
| **Retirement Planning** backend | 8000 | `cd ../claude-retirement-planning/backend && uvicorn main:app --port 8000 --reload` |

## Quick start

```bash
# 1. Start the hub
npm run dev

# 2. Start whatever agents you need (each in its own terminal):
cd stock-backend && uvicorn main:app --port 8080 --reload
cd ../claude-options-trading && streamlit run app.py
cd ../claude-retirement-planning/backend && uvicorn main:app --port 8000 --reload
cd ../claude-retirement-planning/frontend && npm run dev

# 3. Open http://localhost:3100
```

The hub shows each agent's live running/offline status and embeds them in iframes.
Stock Analysis has a native web UI — type tickers, run analysis, view PDF reports.
