import os
import time

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="Nebius Sandbox Playground API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class RunRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    code: str = Field(min_length=1, max_length=12000)


class GenerateRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)


@app.get("/api/health")
def health():
    configured = all(
        os.getenv(name)
        for name in ("NEBIUS_API_KEY", "NEBIUS_AI_PROJECT", "CONTREE_URL")
    )
    return {"status": "ready" if configured else "needs_credentials"}


def run_in_sandbox(code: str):
    from contree_sdk import create_sandbox_session

    with create_sandbox_session(image="python:3.12-slim") as sandbox:
        result = sandbox.run("python", args=["-c", code], timeout=120)
        return {
            "stdout": result.stdout.as_text(),
            "stderr": result.stderr.as_text(),
            "exit_code": result.state.exit_code,
        }


@app.post("/api/run")
def run(request: RunRequest):
    if not all(os.getenv(name) for name in ("NEBIUS_API_KEY", "NEBIUS_AI_PROJECT")):
        raise HTTPException(
            status_code=503,
            detail="Configure NEBIUS_API_KEY and NEBIUS_AI_PROJECT on the server first.",
        )

    started = time.perf_counter()
    try:
        # FastAPI runs sync handlers in its worker pool; the SDK call is isolated here.
        result = run_in_sandbox(request.code)
    except TimeoutError:
        raise HTTPException(status_code=504, detail="Sandbox run timed out.")
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Sandbox run failed: {exc}") from exc

    return {
        "prompt": request.prompt,
        "code": request.code,
        **result,
        "duration_ms": round((time.perf_counter() - started) * 1000),
    }


@app.post("/api/generate")
def generate(request: GenerateRequest):
    if not os.getenv("NEBIUS_API_KEY"):
        raise HTTPException(status_code=503, detail="Configure NEBIUS_API_KEY on the server first.")
    try:
        from openai import OpenAI

        client = OpenAI(
            base_url="https://api.tokenfactory.nebius.com/v1/",
            api_key=os.environ["NEBIUS_API_KEY"],
        )
        completion = client.chat.completions.create(
            model=os.getenv("NEBIUS_MODEL", "openai/gpt-oss-20b"),
            messages=[
                {
                    "role": "system",
                    "content": (
                        "Write a complete, runnable Python 3 script that fulfills the user's task. "
                        "Return only Python source code, without Markdown fences or explanation. "
                        "Use standard-library modules where possible. The script runs in an isolated sandbox."
                    ),
                },
                {"role": "user", "content": request.prompt},
            ],
            max_tokens=1200,
        )
        code = (completion.choices[0].message.content or "").strip()
        if code.startswith("```python"):
            code = code[len("```python"):].strip()
        elif code.startswith("```"):
            code = code[3:].strip()
        if code.endswith("```"):
            code = code[:-3].strip()
        if not code:
            raise ValueError("The model returned an empty script.")
        return {"code": code, "model": os.getenv("NEBIUS_MODEL", "openai/gpt-oss-20b")}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Code generation failed: {exc}") from exc
