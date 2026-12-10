# Nebius Sandbox Playground

A prompt-to-code demo UI for generating Python with Nebius Token Factory, running it in an isolated Sandbox, and viewing its output.

## What the demo does

1. Enter a task prompt and ask Nebius Token Factory to generate a Python script.
2. Inspect or edit the generated script in the UI.
3. Run it in a fresh `python:3.12-slim` sandbox session with the Contree SDK.
4. The UI displays the task, code, stdout, stderr, exit code, and elapsed time.

The script shown in the editor is exactly what runs. Code generation uses the Nebius Token Factory chat completions API; sandbox execution uses the Contree SDK. Keep credentials on the server and do not expose them to the browser.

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
$env:NEBIUS_MODEL = "openai/gpt-oss-20b"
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

Deploy the web frontend and FastAPI server to a private or access-controlled environment. Set `NEBIUS_API_KEY`, `NEBIUS_AI_PROJECT`, `CONTREE_URL`, and optionally `NEBIUS_MODEL` as server-side settings. Do not publish a public unauthenticated execution endpoint: anyone who can reach it can generate and run code and consume sandbox quota. Add authentication and rate limits before sharing a hosted instance.

## Sandbox SDK

The backend uses `contree-sdk` and `contree-client` following the [Nebius Python quickstart](https://docs.tokenfactory.nebius.com/sandboxes/start/python-quickstart). See the [Sandbox overview](https://docs.tokenfactory.nebius.com/sandboxes/overview) for execution, retention, and security details.
