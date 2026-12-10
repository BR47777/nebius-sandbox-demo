# Nebius Sandbox Playground

A small demo UI for sending a Python script to an isolated Nebius Token Factory Sandbox and viewing its output.

## What the demo does

1. Enter a task prompt and inspect or edit the Python script that will fulfill it.
2. The browser sends both to a local FastAPI server.
3. The server creates a fresh `python:3.12-slim` sandbox session and runs the script with the Contree SDK.
4. The UI displays the task, code, stdout, stderr, exit code, and elapsed time.

The prompt is descriptive context; this demo does not call an LLM to generate code. The script shown in the editor is exactly what runs. Keep credentials on the server and do not expose them to the browser.

## Requirements

- Python 3.12
- Node.js 20+
- Nebius Token Factory Sandboxes Beta access, an API key, and a project ID

## Run locally

In `server/`, create a virtual environment and install dependencies:

```powershell
cd server
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:NEBIUS_API_KEY = "your_api_key"
$env:NEBIUS_AI_PROJECT = "your_project_id"
$env:CONTREE_URL = "https://api.tokenfactory.nebius.com/sandboxes"
uvicorn app:app --reload --port 8000
```

In another terminal:

```powershell
cd web
npm install
npm run dev
```

Open the Vite URL shown in the terminal. The dev server forwards `/api` to FastAPI on port 8000.

## Deploying for a demo

Deploy the web frontend and FastAPI server to a private or access-controlled environment. Set `NEBIUS_API_KEY`, `NEBIUS_AI_PROJECT`, and `CONTREE_URL` as server-side secrets. Do not publish a public unauthenticated execution endpoint: anyone who can reach it can submit code and consume sandbox quota. Add authentication and rate limits before sharing a hosted instance.

## Sandbox SDK

The backend uses `contree-sdk` and `contree-client` following the [Nebius Python quickstart](https://docs.tokenfactory.nebius.com/sandboxes/start/python-quickstart). See the [Sandbox overview](https://docs.tokenfactory.nebius.com/sandboxes/overview) for execution, retention, and security details.
