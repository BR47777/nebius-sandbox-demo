# Nebius Sandbox Playground

A prompt-to-code demo UI for generating Python with Nebius Token Factory, running it in an isolated Sandbox, and viewing its output.

## What the demo does

1. Enter a task prompt and ask Nebius Token Factory to generate a Python script.
2. Inspect or edit the generated script in the UI.
3. Run it in a fresh `python:3.12-slim` sandbox session with the Contree SDK.
4. The UI displays the task, code, stdout, stderr, exit code, and elapsed time.

You can also attach a text-based PDF (up to 10 MB and 150 pages), ask a question about it, and run the generated Python in the sandbox. PDF text is extracted in a sandbox and sent to Token Factory for code generation; the original PDF is uploaded to the execution sandbox. Scanned PDFs need OCR first. Sandboxes are in beta; do not upload personal or sensitive files.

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
uvicorn app:app --reload --port 8010
```

In another terminal:

```powershell
cd web
npm install
npm run dev
```

Open the Vite URL shown in the terminal. The dev server forwards `/api` to FastAPI on port 8010. Enter your API key and project ID in the UI and select **Validate project**. This checks project-scoped sandbox access by listing available images. The key stays in browser memory and is sent only to this backend for validation, inference, and sandbox execution; it is not written to browser storage or files.

## Deploying for a demo

Deploy the web frontend and FastAPI server only to a private or access-controlled environment. The local demo accepts credentials from the browser; do not publish an unauthenticated instance, because anyone who can reach it can submit prompts, API keys, and code and consume sandbox quota. Add authentication and rate limits before sharing a hosted instance.

## Sandbox SDK

The backend uses `contree-sdk` and `contree-client` following the [Nebius Python quickstart](https://docs.tokenfactory.nebius.com/sandboxes/start/python-quickstart). See the [Sandbox overview](https://docs.tokenfactory.nebius.com/sandboxes/overview) for execution, retention, and security details.
