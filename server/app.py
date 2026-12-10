import os
import logging
import time
import threading
from contextlib import contextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="Nebius Sandbox Playground API")
logger = logging.getLogger(__name__)
credentials_lock = threading.RLock()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class RunRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    code: str = Field(min_length=1, max_length=12000)
    api_key: str = Field(min_length=1, max_length=500)
    project_id: str = Field(min_length=1, max_length=200)


class GenerateRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    api_key: str = Field(min_length=1, max_length=500)


class ValidateRequest(BaseModel):
    api_key: str = Field(min_length=1, max_length=500)
    project_id: str = Field(min_length=1, max_length=200)


@contextmanager
def sandbox_credentials(api_key: str, project_id: str):
    """Set SDK environment credentials only for the current serialized request."""
    with credentials_lock:
        names = ("NEBIUS_API_KEY", "NEBIUS_AI_PROJECT", "CONTREE_URL")
        previous = {name: os.environ.get(name) for name in names}
        os.environ["NEBIUS_API_KEY"] = api_key
        os.environ["NEBIUS_AI_PROJECT"] = project_id
        os.environ["CONTREE_URL"] = "https://api.tokenfactory.nebius.com/sandboxes"
        try:
            yield
        finally:
            for name, value in previous.items():
                if value is None:
                    os.environ.pop(name, None)
                else:
                    os.environ[name] = value


@app.get("/api/health")
def health():
    return {"status": "ready"}


@app.post("/api/validate")
def validate(request: ValidateRequest):
    try:
        with sandbox_credentials(request.api_key, request.project_id):
            from contree_client.httpx import ContreeClient

            client = ContreeClient(
                request.api_key,
                base_url="https://api.tokenfactory.nebius.com/sandboxes",
                project=request.project_id,
            )
            try:
                response = client.list_images(limit=10)
                images = response.images
            finally:
                client.close()
        return {
            "status": "connected",
            "project_id": request.project_id,
            "sandbox_access": "active",
            "available_images": len(images),
            "images": [
                {"tag": image.tag, "uuid": str(image.uuid)}
                for image in images[:5]
            ],
        }
    except Exception as exc:
        # Do not return provider exception details: they can include request metadata.
        raise HTTPException(
            status_code=401,
            detail="Could not validate this key and project for Sandboxes. Check both values and project access.",
        ) from exc


def run_in_sandbox(code: str, api_key: str, project_id: str):
    from contree_sdk import create_sandbox_session, sync_import_image

    with sandbox_credentials(api_key, project_id):
        image = sync_import_image("python:3.12-slim")
        with create_sandbox_session(image=image) as sandbox:
            result = sandbox.run("python", args=["-c", code], timeout=120)
            return {
                "stdout": result.stdout.as_text(),
                "stderr": result.stderr.as_text(),
                "exit_code": result.state.exit_code,
            }


@app.post("/api/run")
def run(request: RunRequest):
    started = time.perf_counter()
    try:
        result = run_in_sandbox(request.code, request.api_key, request.project_id)
    except TimeoutError:
        raise HTTPException(status_code=504, detail="Sandbox run timed out.")
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Sandbox run failed. Check project access and try again.") from exc

    return {
        "prompt": request.prompt,
        "code": request.code,
        **result,
        "duration_ms": round((time.perf_counter() - started) * 1000),
    }


@app.post("/api/generate")
def generate(request: GenerateRequest):
    try:
        from openai import OpenAI

        client = OpenAI(
            base_url="https://api.tokenfactory.nebius.com/v1/",
            api_key=request.api_key,
        )
        completion = client.chat.completions.create(
            model=os.getenv("NEBIUS_MODEL", "openai/gpt-oss-120b"),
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
        model = os.getenv("NEBIUS_MODEL", "openai/gpt-oss-120b")
        return {"code": code, "model": model}
    except Exception as exc:
        status = getattr(exc, "status_code", None)
        logger.warning("Token Factory generation failed (%s, status=%s)", type(exc).__name__, status)
        if status == 401:
            detail = "Token Factory rejected the API key. Check that it is valid and enabled for inference."
        elif status == 403:
            detail = "This project does not have permission to use Token Factory inference. Check project access."
        elif status == 404:
            detail = "The configured model was not found or is unavailable. Set NEBIUS_MODEL to a model enabled for this project."
        elif status == 429:
            detail = "Token Factory rate limit or quota reached. Check project limits and try again."
        elif isinstance(exc, ValueError):
            detail = "The model returned no usable code. Try a more specific prompt."
        else:
            detail = "Token Factory could not generate code. Check inference access and network connectivity, then retry."
        raise HTTPException(status_code=502, detail=detail) from exc
