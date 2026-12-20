import asyncio

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.ai import ai_router
from app.services.ai_service import AiClient, AiResponseError


def test_ai_client_sends_ollama_generate_request_and_parses_tasks(monkeypatch):
    request_data = {}

    class FakeResponse:
        def raise_for_status(self):
            pass

        def json(self):
            return {
                "response": (
                    '{"tasks":[{"title":"Build API","description":"Create endpoints"}]}'
                )
            }

    class FakeAsyncClient:
        def __init__(self, timeout):
            request_data["timeout"] = timeout

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return None

        async def post(self, url, json):
            request_data["url"] = url
            request_data["payload"] = json
            return FakeResponse()

    monkeypatch.setattr("app.services.ai_service.httpx.AsyncClient", FakeAsyncClient)

    tasks = asyncio.run(AiClient("http://localhost:11434").generate("Build a project API"))

    assert request_data["url"] == "http://localhost:11434/api/generate"
    assert request_data["timeout"] == 60.0
    assert request_data["payload"]["model"] == "qwen3:4b"
    assert request_data["payload"]["format"] == "json"
    assert request_data["payload"]["stream"] is False
    assert "Build a project API" in request_data["payload"]["prompt"]
    assert len(tasks) == 1
    assert tasks[0].name == "Build API"
    assert tasks[0].description == "Create endpoints"


@pytest.mark.parametrize(
    "response_data",
    [
        {},
        {"response": "not-json"},
        {"response": '{"tasks": []}'},
        {"response": '{"tasks": [{"title": "", "description": "Missing title"}]}'},
        {"response": '{"tasks": [{"title": "Missing description"}]}'},
    ],
)
def test_ai_client_rejects_malformed_ollama_responses(response_data):
    with pytest.raises(AiResponseError):
        AiClient().tasks_to_model(AiClient().extract_tasks(response_data))


def test_ai_api_returns_generated_tasks():
    class FakeAiClient:
        async def generate(self, context):
            assert context == "Build a project API"
            return [{"name": "Build API", "description": "Create endpoints"}]

    app = FastAPI()
    app.include_router(ai_router, prefix="/api/ai")
    app.dependency_overrides[AiClient] = lambda: FakeAiClient()

    with TestClient(app) as client:
        response = client.post(
            "/api/ai/create",
            params={"context": "Build a project API"},
        )

    assert response.status_code == 201
    assert response.json()[0]["name"] == "Build API"
    assert response.json()[0]["description"] == "Create endpoints"


def test_ai_api_rejects_empty_context():
    app = FastAPI()
    app.include_router(ai_router, prefix="/api/ai")

    with TestClient(app) as client:
        response = client.post("/api/ai/create", params={"context": ""})

    assert response.status_code == 422


@pytest.mark.parametrize(
    "failure, expected_detail",
    [
        (AiResponseError("invalid model output"), "AI service returned an invalid response"),
        (httpx.ConnectError("Ollama is unavailable"), "AI service unavailable"),
    ],
)
def test_ai_api_maps_ollama_failures_to_service_unavailable(failure, expected_detail):
    class FakeAiClient:
        async def generate(self, context):
            raise failure

    app = FastAPI()
    app.include_router(ai_router, prefix="/api/ai")
    app.dependency_overrides[AiClient] = lambda: FakeAiClient()

    with TestClient(app) as client:
        response = client.post("/api/ai/create", params={"context": "Test"})

    assert response.status_code == 503
    assert response.json()["detail"] == expected_detail
