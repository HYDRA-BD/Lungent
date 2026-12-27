# Clinical Validation, Governance & Unit Economics — Lungent (`CancerDePulmo`)

> **Challenge Alignment:** AIBC 2026 — **HealthSphere AI · PredictRx**  
> **Scope Notice:** Lungent is a **research-grade, non-diagnostic clinical decision-support (CDS) tool** for preliminary lung cancer risk stratification. It does **not** confirm or exclude cancer and does **not** replace physician evaluation or Low-Dose CT (LDCT) imaging. All financial projections in Section 6 are **illustrative planning scenarios**, not audited actuals.

---

## 1. PredictRx Objective Alignment

The **PredictRx** challenge focuses on *avoided complications and medication harm, clinical safety, explainability, privacy, and a realistic regulatory pathway*.

Lungent directly addresses this through **upstream non-imaging risk triage**:
- **Avoiding late-stage complications & treatment harm:** Detecting high-risk patients before symptomatic Stage III–IV presentation enables timely LDCT screening and curative-intent intervention, avoiding aggressive late-line chemotherapy/immunotherapy toxicities and severe cancer complications.
- **Reducing unnecessary invasive workups:** Safely clearing low-risk individuals (`59.0%` of the held-out cohort with `0` missed cases) prevents avoidable radiation exposure, biopsies, and downstream procedural harm.
- **Checking for medication harm when someone stops smoking:** Stopping smoking can raise the level of some medicines, such as clozapine and theophylline. The clinician review flags these from a fixed, sourced table and will not save until the alerts are acknowledged. It gives no dose advice. Its effect on patient outcomes has not been measured, and a pharmacist has not yet reviewed the table.
- **Required clinical workflow:**
  1. **Risk Result:** Calibrated 3-tier classification (**Low Risk** / `RULE-OUT`, **Moderate Risk** / `REVIEW`, **High Risk** / `REFER`).
  2. **Supporting Indicators:** Per-patient **Tree-SHAP** feature attribution showing exact risk-increasing and risk-decreasing drivers (age, pack-years, 5-year AQI/PM2.5, respiratory/chronic comorbidities, BMI, healthcare access).
  3. **Clinician Action:** Evidence-grounded **USPSTF 2021 / NCCN** recommendations, downloadable SHA-256-sealed PDF summary report, and a **privacy-preserving RAG assistant** to clarify results and next steps. At `/clinical/cases` the clinician accepts or changes the risk level, chooses next steps, and the decision is saved with the time, role and medicine table version.

---

## 2. Verified Model Validation Matrix

All internal metrics below are reproduced directly from [`backend/artifacts/meta_metrics.json`](../backend/artifacts/meta_metrics.json) and [`backend/artifacts/policy.json`](../backend/artifacts/policy.json).

### 2.1 Discrimination & Calibration

| Evaluation Cohort | `n` (Positives) | Prevalence | ROC-AUC (95% CI) | PR-AUC Lift | Brier Score | Calibration O/E | Calibration Slope |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Train OOF** (5-fold stratified CV) | 320,482 (271) | 0.0846% | **0.9507** (0.9395–0.9638) | **40.7×** | 0.000830 | 1.007 | 0.981 |
| **Held-Out Internal Test** | 80,121 (68) | 0.0849% | **0.9537** (0.9282–0.9691) | **38.0×** | 0.000837 | 1.028 | 0.977 |
| **External Validation** (CDC LLCP2023)* | 433,323 (395) | 0.0912% | **0.85** | — | — | — | — |

*\*External LLCP2023 summary metrics reflect the unseen cross-year cohort reported in the platform's Model Performance section (`373 / 395` confirmed cases captured, **94.4% sensitivity**, `22` missed = `5.6%`).*

### 2.2 Operating-Point Performance (Held-Out Internal Test, `n = 80,121`)

Policy thresholds from `backend/artifacts/policy.json`:
- `t_out = 0.000237` (`0.024%` raw probability — Low → Moderate boundary)
- `t_in = 0.006265` (`0.626%` raw probability — Moderate → High boundary)
- `unc_cutoff = 0.6328` (inter-model disagreement cutoff triggering `REVIEW`)

| Gate / Policy | Flag Rate | Sensitivity (95% CI) | Specificity (95% CI) | NPV (95% CI) | PPV | NNR / Case Found | Missed / 10k |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Low Risk (`RULE-OUT`) Gate** (with uncertainty guard) | 41.0% | **100.0%** (94.7%–100%) | **59.0%** (58.7%–59.4%) | **100.0%** (99.99%–100%) | 0.21% | 483.5 | **0.0** |
| **High Risk (`REFER`) Gate** (`≥ t_in`) | **1.79%** | **48.5%** (36.2%–61.0%) | **98.2%** (98.2%–98.3%) | **99.96%** (99.94%–99.97%) | **2.30%** | **43.5** | 4.37 |

### 2.3 Tier Distribution (`internal_test`, `n = 80,121`)

| Display Tier (Internal Code) | Patients (`%`) | Confirmed Cases | Share of All Cases | Low-Access Share |
|---|---:|---:|---:|---:|
| **Low Risk** (`RULE-OUT`) | 47,240 (59.0%) | **0** | 0.0% | 22.8% |
| **Moderate Risk** (`REVIEW`) | 31,446 (39.2%) | 35 | 51.5% | 10.6% |
| **High Risk** (`REFER`) | 1,435 (1.8%) | 33 | **48.5%** | 7.5% |

- **Cost-optimal triage loss** (from `policy_detail`): **`19,704`** vs. `28,000` (refer none) and `352,483` (refer all) — a **29.6% loss reduction vs. no screening** and **94.4% reduction vs. referring everyone**.
- **Uncertainty flagging:** `4.67%` of held-out test records exhibit elevated inter-model disagreement across the 9-model ladder (`XGBoost`, `LightGBM`, `CatBoost` × `{case, balanced, control}`) and are conservatively escalated to `REVIEW`.

### 2.4 How the estimate is shown

Most estimates are far below 1%, so a bare percentage is easy to misread. The app shows the risk level first, then a count: a `1.4%` estimate reads **"about 140 in 10,000"**, with the probability printed beneath it. The bar uses a stretched scale to keep the three levels visible and carries no percentage. The gauge and the assistant use the same function (`frontend/src/lib/risk-display.ts`), so one result never appears as two different numbers.

---

## 3. Subgroup Equity, Drift Monitoring & Safety Guardrails

- **Equity-Aware Subgroup Floor:** The rule-out policy enforces a `subgroup_floor` binding constraint across **`17` eligible demographic subgroups** (`policy_detail.n_eligible_subgroups_in_guard = 17`). Rural/underserved (`low_access = true`) individuals above `0.5 × t_out` are prevented from automatic clearance and routed to `REVIEW`.
- **Drift & Reliability Monitoring Plan (Production Roadmap):**
  - Track input feature PSI (Population Stability Index) monthly on age, pack-years, BMI, and state AQI/PM2.5 distributions.
  - Monitor prediction tier-share drift (`RULE-OUT` / `REVIEW` / `REFER`) and `uncertainty_flag` rate weekly via backend telemetry (`record_assessment_telemetry`).
  - Re-calibrate (`t_out`, `t_in`, isotonic/Platt layer) whenever PSI > `0.20`, sensitivity drops below subgroup floor, or local epidemiological prevalence shifts (e.g., Bangladesh retraining).
- **Known Limitations:**
  - Trained primarily on **US CDC BRFSS 2024** survey data with **EPA / Open-Meteo** 5-year AQI/PM2.5 features.
  - External validation uses **CDC LLCP2023** (cross-year, not yet cross-country).
  - Bangladesh deployment requires localized retraining incorporating indoor biomass fuel smoke, South Asian PM2.5 distributions, and local clinical outcomes.

---

## 4. Privacy, Security & Regulatory Pathway

### 4.1 Privacy & Security by Construction
- **Transient inference:** Patient risk inputs are processed ephemerally in memory; core `/api/predict` and `/api/analyze/public` endpoints do not persist biometric records to disk. If a signed-in person agrees to share a result with a clinician, that result, the answers behind it and the clinician's decision are saved, without name, contact details or state. The person can withdraw it until it has been reviewed.
- **De-identified AI Assistant Context:** `buildResultContext` (`frontend/src/modules/assistant/build-context.ts`) strictly strips PII (no name, email, DOB, phone, or state), converts exact age into 5-year bands (`ageBand`), and validates the payload with Zod before calling the LLM/RAG layer.
- **Access Control & Auditability:** Role-Based Access Control (RBAC) via Supabase Auth, cryptographic SHA-256 seals on generated PDF reports, per-IP API rate limiting (`60 req/min` inference, `20 req/min` PDF report).

### 4.2 Regulatory Pathway (Non-Diagnostic CDS → Regulated SaMD)
1. **Current Stage — Non-Diagnostic Educational & Research CDS:** Prominent disclaimer on assessment & reports; human clinician review mandatory for all referrals.
2. **Pilot Clinical Validation (12–18 months):** Prospective silent-mode evaluation with hospital partners in Bangladesh (e.g., NICRH / tertiary pulmonary clinics) to measure real-world PPV, LDCT uptake, and stage shift.
3. **Formal Regulatory Submission:**
   - **Bangladesh:** Alignment with **DGDA** medical device / digital health software guidance and BMRC ethical approval for local dataset collection.
   - **International:** **FDA** *Non-Device CDS* vs. *510(k) Class II SaMD* determination (IEC 62304 lifecycle, ISO 14971 risk management, Good Machine Learning Practice / PCCP for retraining change controls).

---

## 5. Compute & Infrastructure Efficiency

Lungent's backend inference requires **no GPU** and runs on minimal commodity hardware:

| Metric | Minimum | Recommended |
|---|---|---|
| **CPU** | 1 vCPU (x86_64 or ARM64) | 2 vCPU |
| **RAM** | 512 MB | 1 GB |
| **VRAM (GPU)** | **0 MB (None)** | None |
| **Disk** | ~500 MB | 1 GB |

This keeps **marginal inference cost near zero (< \$0.001 / assessment)**, enabling **85%+ software gross margins** and viable deployment in low-resource clinics.

---

## 6. Buyer Economics & Illustrative USD 100M Annual Revenue Scenario

> *All financial figures below are **illustrative unit-economics scenarios** for demonstrating scalability, not committed contracts or historical revenue.*

### 6.1 Target Buyers & Revenue Model
- **B2B Hospitals & Diagnostic Networks (LDCT Centers):** Annual SaaS license + per-assessment triage fee. High ROI via appropriate LDCT funneling (11× case enrichment in `REFER` vs. `RULE-OUT`-excluded screening) and reduced late-stage care burden.
- **Health Systems, Insurers & Public Screening Programs:** Population-level enterprise contracts for rural CHW screening camps and equitable risk-stratification governance.
- **Pharmaceutical / Clinical Research Partners (De-identified, Opt-in):** Real-world epidemiological & early-detection cohort readiness (strictly post-IRB/ethical approval).

### 6.2 Unit Economics Assumptions (SaaS + Usage Blend)
- **Estimated Software Gross Margin:** **82% – 88%** (CPU-only inference + lightweight cached RAG; low hosting cost).
- **Direct Clinic / Hospital Tier ARPU:** \$12,000 / year (mid-market diagnostic network, ~1,000 USD/month).
- **Enterprise Health System / Insurer Tier ARPU:** \$250,000 / year (multi-hospital network or regional payer).
- **Target Blended CAC & Payback:**
  - Mid-market clinic: ~\$6,000 CAC → **~7-month payback** at 85% gross margin.
  - Enterprise payer/network: ~\$75,000 CAC → **~4.2-month payback** at 85% gross margin.

### 6.3 Illustrative Annual Revenue Scenarios (Recognized ARR)

| Scenario | Mid-Market Networks (\$12k ARR) | Enterprise Systems (\$250k ARR) | Annual Recognized Revenue | Primary Focus |
|---|---:|---:|---:|---|
| **Conservative** | 250 | 20 | **\$8.0M** | South Asia + initial regional payers |
| **Base** | 1,500 | 100 | **\$43.0M** | Multi-country LMIC + mid-market networks |
| **Scale / Target** | 3,500 | 232 | **\$100.0M** | Global enterprise health systems & national screening programs |

### 6.4 Key Bottlenecks & Execution Milestones
1. **Local clinical evidence:** Complete prospective validation on South Asian / Bangladesh cohorts before commercial clinical claims.
2. **EHR & payer integration:** Harden FHIR / HL7 + MCP interoperability for hospital workflows.
3. **Regulatory clearance:** Complete IRB approvals → DGDA / FDA regulatory dossier → ongoing PCCP drift governance.
4. **Procurement cycles:** Shorten enterprise sales cycles via silent-mode pilot ROI studies (avoided late-stage cost & LDCT yield).
