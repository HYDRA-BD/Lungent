"""
HTTP tests for the Lungent API. Every patient here is synthetic.

Run from this folder:
    uv run --no-project --python 3.11 --with-requirements requirements-test.txt pytest test_api.py

The tests go through the public endpoints only. They do not measure how accurate
the model is: they check that the service honours its contract, limits and policy.
"""
import json
import os
import secrets
from pathlib import Path

# Set before importing the app so no secret file is written and no LLM is called.
os.environ["JWT_SECRET"] = secrets.token_hex(32)
os.environ["GROQ_API_KEY"] = ""
os.environ["DISABLE_RAG"] = "1"
for name in ("ADMIN_SEED_EMAIL", "ADMIN_SEED_PASSWORD"):
    os.environ.pop(name, None)

import pytest
import requests
from fastapi.testclient import TestClient

import auth
import lakehouse
import main

POLICY = json.loads((Path(__file__).parent / "artifacts" / "policy.json").read_text())["policy"]
TIERS = {"RULE-OUT", "REVIEW", "REFER"}

HEAVY_SMOKER = {"age": 64, "sex": 1, "bmi": 23.5, "pack_years": 38, "copd": True, "state": "Ohio"}
YOUNG_NEVER_SMOKER = {"age": 25, "sex": 2, "bmi": 22.8, "pack_years": 0, "state": "California"}


@pytest.fixture(autouse=True)
def isolated(monkeypatch, tmp_path):
    """Fresh storage and rate limits for each test, and no outgoing network."""
    def blocked(*_args, **_kwargs):
        raise requests.ConnectionError("network is blocked in tests")

    monkeypatch.setattr(requests, "get", blocked)
    monkeypatch.setattr(requests, "post", blocked)
    monkeypatch.setattr(auth, "USERS_DB", tmp_path / "users.db")
    monkeypatch.setattr(lakehouse, "_lakehouse", lakehouse.DeidentifiedLakehouse(tmp_path / "lakehouse"))
    monkeypatch.setattr(main, "_rate_limiter", main.SlidingWindowRateLimiter())


@pytest.fixture
def client(isolated):
    with TestClient(main.app) as test_client:
        yield test_client


def predict(client, **patient):
    response = client.post("/api/predict", json=patient)
    assert response.status_code == 200, response.text
    return response.json()["prediction"]


# Health

@pytest.mark.parametrize("path", ["/health", "/api/health"])
def test_health_reports_ok(client, path):
    response = client.get(path)
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_detailed_health_does_not_expose_secrets(client, monkeypatch):
    monkeypatch.setattr(main, "GROQ_API_KEY", "synthetic-key-value")
    response = client.get("/api/health")
    assert response.json()["groq"]["configured"] is True
    assert "synthetic-key-value" not in response.text


# Prediction contract

def test_prediction_has_the_fields_the_app_reads(client):
    prediction = predict(client, **HEAVY_SMOKER)
    assert prediction["tier"] in TIERS
    assert prediction["recommendation"]
    assert 0 <= prediction["risk_score"] <= 1
    assert 0 <= prediction["ci_lower"] <= prediction["ci_upper"] <= 1
    assert prediction["shap_items"]
    assert {item["direction"] for item in prediction["shap_items"]} <= {"risk", "protective", "neutral"}


def test_same_patient_gets_the_same_result(client):
    assert predict(client, **HEAVY_SMOKER) == predict(client, **HEAVY_SMOKER)


def test_higher_risk_profile_scores_above_lower_risk_profile(client):
    assert predict(client, **HEAVY_SMOKER)["risk_score"] > predict(client, **YOUNG_NEVER_SMOKER)["risk_score"]


def test_served_thresholds_match_the_committed_policy(client):
    prediction = predict(client, **HEAVY_SMOKER)
    assert prediction["t_out"] == pytest.approx(POLICY["t_out"])
    assert prediction["t_in"] == pytest.approx(POLICY["t_in"])


def test_tier_always_agrees_with_the_policy_thresholds(client, monkeypatch):
    monkeypatch.setattr(main, "enforce_rate_limit", lambda *_args, **_kwargs: None)
    seen = set()
    for age in (18, 30, 45, 55, 65, 80):
        for pack_years in (0, 5, 20, 60):
            for copd in (False, True):
                prediction = predict(client, age=age, pack_years=pack_years, copd=copd, state="Ohio")
                risk = prediction["risk_percent"] / 100
                tier = prediction["tier"]
                seen.add(tier)
                # A safeguard may raise a tier, so only the unsafe direction is strict:
                # nobody at or above a threshold may be placed below it.
                if risk >= POLICY["t_in"]:
                    assert tier == "REFER", (age, pack_years, copd, risk)
                elif risk >= POLICY["t_out"]:
                    assert tier != "RULE-OUT", (age, pack_years, copd, risk)
                elif not (prediction["equity_guard_triggered"] or prediction["uncertainty_flag"]):
                    assert tier == "RULE-OUT", (age, pack_years, copd, risk)
    assert seen == TIERS


# Input handling

@pytest.mark.parametrize(
    "field,value,stored",
    [("age", 5, 18), ("age", 500, 120), ("bmi", 1, 8.0), ("bmi", 900, 100.0), ("pack_years", -4, 0.0), ("pack_years", 9999, 300.0)],
)
def test_out_of_range_values_are_clamped(client, field, value, stored):
    body = {**HEAVY_SMOKER, field: value}
    response = client.post("/api/analyze", params={"include_summary": False}, json=body)
    assert response.status_code == 200
    assert response.json()["patient"][field] == stored


def test_markup_is_stripped_from_text_fields(client):
    body = {**HEAVY_SMOKER, "patient_id": "<b>DEMO</b>"}
    response = client.post("/api/analyze", params={"include_summary": False}, json=body)
    patient_id = response.json()["patient"]["patient_id"]
    assert "<" not in patient_id and ">" not in patient_id


def test_malformed_json_is_rejected(client):
    response = client.post("/api/predict", content="{not json", headers={"Content-Type": "application/json"})
    assert response.status_code == 422


def test_oversized_body_is_rejected(client):
    assert client.post("/api/predict", json={"state": "x" * 1_100_000}).status_code == 413


def test_internal_errors_do_not_leak_details(client, monkeypatch):
    def broken(_patient):
        raise RuntimeError("private path /srv/secret")

    monkeypatch.setattr(main, "get_prediction", broken)
    response = client.post("/api/predict", json=HEAVY_SMOKER)
    assert response.status_code == 500
    assert "secret" not in response.text


# Analysis and report

def test_analysis_still_works_when_every_llm_is_down(client):
    response = client.post("/api/analyze/public", json=HEAVY_SMOKER)
    assert response.status_code == 200
    body = response.json()
    assert body["summary"]
    assert body["graph_rag"]
    assert body["prediction"]["tier"] in TIERS


def test_report_is_a_pdf_with_a_safe_filename(client):
    response = client.post("/api/report", json={**HEAVY_SMOKER, "patient_id": 'DEMO"/../x'})
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.content.startswith(b"%PDF-")
    filename = response.headers["content-disposition"].split("filename=")[1].strip('"')
    assert "/" not in filename and ".." not in filename and '"' not in filename


# Rate limits

def test_prediction_limit_is_sixty_per_minute(client):
    codes = [client.post("/api/predict", json=YOUNG_NEVER_SMOKER).status_code for _ in range(61)]
    assert codes == [200] * 60 + [429]


def test_report_limit_is_twenty_and_says_when_to_retry(client, monkeypatch):
    monkeypatch.setattr(main, "generate_clinical_report", lambda **_kwargs: b"%PDF-stub")
    codes = [client.post("/api/report", json=HEAVY_SMOKER).status_code for _ in range(20)]
    assert codes == [200] * 20
    blocked = client.post("/api/report", json=HEAVY_SMOKER)
    assert blocked.status_code == 429
    assert blocked.headers["retry-after"] == "60"


# Access

def test_guidelines_need_a_valid_token(client):
    query = {"query": "lung cancer screening"}
    assert client.post("/api/guidelines", json=query).status_code == 401
    forged = client.post("/api/guidelines", json=query, headers={"Authorization": "Bearer not-a-token"})
    assert forged.status_code == 401


def test_sign_up_sign_in_and_use_the_token(client):
    account = {"name": "Synthetic Clinician", "email": "clinician@example.com", "password": secrets.token_urlsafe(12)}
    signup = client.post("/auth/signup", json=account)
    assert signup.status_code == 200
    assert "password" not in signup.text
    assert client.post("/auth/signup", json=account).status_code == 409

    credentials = {"email": account["email"], "password": account["password"]}
    assert client.post("/auth/login", json={**credentials, "password": "wrong-password"}).status_code == 401
    token = client.post("/auth/login", json=credentials).json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get("/auth/me", headers=headers).json()["email"] == account["email"]
    guidelines = client.post("/api/guidelines", json={"query": "lung cancer screening"}, headers=headers)
    assert guidelines.status_code == 200
    assert guidelines.json()["guidelines"]


def test_unknown_role_is_refused(client):
    account = {"name": "Synthetic User", "email": "user@example.com", "password": secrets.token_urlsafe(12), "role": "admin"}
    assert client.post("/auth/signup", json=account).status_code == 400


def test_unknown_sites_are_not_allowed_by_cors(client):
    allowed = client.get("/health", headers={"Origin": "http://localhost:3000"})
    refused = client.get("/health", headers={"Origin": "https://example.org"})
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:3000"
    assert "access-control-allow-origin" not in refused.headers


# Telemetry

def test_telemetry_keeps_only_deidentified_fields(client, tmp_path):
    predict(client, **{**HEAVY_SMOKER, "patient_id": "DEMO-PRIVATE-77"})
    rows = [json.loads(line) for file in (tmp_path / "lakehouse" / "assessments").rglob("*.ndjson")
            for line in file.read_text().splitlines()]
    assert len(rows) == 1
    assert set(rows[0]) == {"timestamp", "age_bracket", "state", "aqi_category", "tier", "equity_guard_triggered"}
    assert rows[0]["age_bracket"] == "50-64"
    assert "DEMO-PRIVATE-77" not in json.dumps(rows)
    assert client.get("/api/lakehouse/summary").json()["total_deidentified_records"] == 1


# Air quality data

def test_known_and_unknown_states(client):
    states = client.get("/api/states").json()
    assert states and states == sorted(states, key=lambda item: item["name"])
    assert client.get("/api/aqi/Ohio").status_code == 200
    assert client.get("/api/aqi/Atlantis").status_code == 404
