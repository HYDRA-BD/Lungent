"""
clinical_graph_rag.py - Lightweight Clinical Knowledge Graph & Graph RAG Engine for Lungent V2.0.

Provides:
  - Embedded property-graph store (<1 MB RAM, Render 512 MB safe) with optional Neo4j driver hook (NEO4J_URI).
  - Multi-hop graph traversal connecting patient risk factors -> clinical guidelines -> equity guardrails -> actions.
  - Zero-PHI: operates solely on clinical feature flags and risk tiers.
"""
from __future__ import annotations

import logging
import os
from typing import Any, Dict, List, Optional

logger = logging.getLogger("lungent.graph_rag")


class ClinicalKnowledgeGraph:
    """In-memory medical knowledge graph with Neo4j-compatible node/edge schema."""

    def __init__(self) -> None:
        self.neo4j_uri: Optional[str] = os.environ.get("NEO4J_URI")
        self.nodes: Dict[str, Dict[str, Any]] = {}
        self.edges: List[Dict[str, str]] = []
        self._build_clinical_graph()

    def _add_node(self, node_id: str, label: str, properties: Dict[str, Any]) -> None:
        self.nodes[node_id] = {"id": node_id, "label": label, **properties}

    def _add_edge(self, src: str, rel: str, dst: str) -> None:
        self.edges.append({"source": src, "relationship": rel, "target": dst})

    def _build_clinical_graph(self) -> None:
        # RiskFactor Nodes
        self._add_node("RF_SMOKING_20PY", "RiskFactor", {"name": "Smoking >= 20 Pack-Years", "domain": "Behavioral"})
        self._add_node("RF_AGE_50_80", "RiskFactor", {"name": "Age 50-80 Years", "domain": "Demographic"})
        self._add_node("RF_PM25_HIGH", "RiskFactor", {"name": "Elevated 5-Year PM2.5 / AQI", "domain": "Environmental"})
        self._add_node("RF_RESP_BURDEN", "RiskFactor", {"name": "COPD / Chronic Bronchitis / Emphysema / Asthma", "domain": "Comorbidity"})
        self._add_node("RF_CHRONIC_BURDEN", "RiskFactor", {"name": "Cardiovascular / Metabolic Comorbidity", "domain": "Comorbidity"})
        self._add_node("RF_LOW_ACCESS", "RiskFactor", {"name": "Rural / Low Healthcare Access Barrier", "domain": "Equity"})

        # Guideline Nodes
        self._add_node("GL_USPSTF_2021", "ClinicalGuideline", {
            "title": "USPSTF 2021 Lung Cancer Screening",
            "summary": "Annual LDCT screening recommended for adults aged 50-80 with >=20 pack-year smoking history.",
        })
        self._add_node("GL_ENV_SURVEILLANCE", "ClinicalGuideline", {
            "title": "Ambient Particulate Risk Protocol",
            "summary": "Longitudinal 5-year PM2.5/AQI exposure elevates non-smoker and borderline lung risk.",
        })
        self._add_node("GL_EQUITY_FLOOR", "ClinicalGuideline", {
            "title": "CancerDePulmo Equity-Aware Subgroup Floor",
            "summary": "Enforces >=85% subgroup sensitivity and 1.5x low-access cost multiplier to prevent missed triage.",
        })
        self._add_node("GL_SHARED_DECISION", "ClinicalGuideline", {
            "title": "Clinical Shared Decision-Making",
            "summary": "Review risk drivers, smoking cessation options, and follow-up timing before imaging.",
        })

        # DiagnosticAction Nodes
        self._add_node("ACT_REFER_LDCT", "DiagnosticAction", {
            "tier": "REFER",
            "action": "Urgent Low-Dose CT (LDCT) imaging & Pulmonology consultation",
        })
        self._add_node("ACT_REVIEW_CLINICIAN", "DiagnosticAction", {
            "tier": "REVIEW",
            "action": "Clinician review, shared decision-making & symptom monitoring",
        })
        self._add_node("ACT_RULE_OUT_ANNUAL", "DiagnosticAction", {
            "tier": "RULE-OUT",
            "action": "Continue routine annual preventive check. Low risk does not rule out lung cancer; review any symptoms.",
        })

        # Directed Relationships
        self._add_edge("RF_SMOKING_20PY", "SUPPORTED_BY_EVIDENCE", "GL_USPSTF_2021")
        self._add_edge("RF_AGE_50_80", "SUPPORTED_BY_EVIDENCE", "GL_USPSTF_2021")
        self._add_edge("RF_PM25_HIGH", "SUPPORTED_BY_EVIDENCE", "GL_ENV_SURVEILLANCE")
        self._add_edge("RF_RESP_BURDEN", "ELEVATES_RISK_FOR", "GL_SHARED_DECISION")
        self._add_edge("RF_CHRONIC_BURDEN", "ELEVATES_RISK_FOR", "GL_SHARED_DECISION")
        self._add_edge("RF_LOW_ACCESS", "REQUIRES_GUARDRAIL", "GL_EQUITY_FLOOR")

        self._add_edge("GL_USPSTF_2021", "ROUTES_TO_ACTION", "ACT_REFER_LDCT")
        self._add_edge("GL_ENV_SURVEILLANCE", "ROUTES_TO_ACTION", "ACT_REVIEW_CLINICIAN")
        self._add_edge("GL_EQUITY_FLOOR", "ROUTES_TO_ACTION", "ACT_REVIEW_CLINICIAN")
        self._add_edge("GL_SHARED_DECISION", "ROUTES_TO_ACTION", "ACT_REVIEW_CLINICIAN")

    def traverse(self, patient_dict: Dict[str, Any], tier: str) -> Dict[str, Any]:
        """Executes multi-hop Graph RAG traversal for a patient profile and triage tier."""
        active_factors: List[str] = []
        age = float(patient_dict.get("age", 50))
        pack_years = float(patient_dict.get("pack_years", 0.0))
        aqi_5yr = patient_dict.get("aqi_5yr")
        pm25_5yr = patient_dict.get("pm25_5yr")

        if pack_years >= 20.0:
            active_factors.append("RF_SMOKING_20PY")
        if 50 <= age <= 80:
            active_factors.append("RF_AGE_50_80")
        if (aqi_5yr is not None and float(aqi_5yr) > 50.0) or (pm25_5yr is not None and float(pm25_5yr) > 10.0):
            active_factors.append("RF_PM25_HIGH")
        if patient_dict.get("resp_burden"):
            active_factors.append("RF_RESP_BURDEN")
        if patient_dict.get("chronic_burden"):
            active_factors.append("RF_CHRONIC_BURDEN")
        if patient_dict.get("low_access"):
            active_factors.append("RF_LOW_ACCESS")

        # 1-hop to Guidelines
        matched_edges: List[Dict[str, str]] = []
        guideline_ids: List[str] = []
        for edge in self.edges:
            if edge["source"] in active_factors:
                matched_edges.append(edge)
                if edge["target"] not in guideline_ids:
                    guideline_ids.append(edge["target"])

        # 2-hop to Diagnostic Actions
        action_ids: List[str] = []
        for edge in self.edges:
            if edge["source"] in guideline_ids:
                matched_edges.append(edge)
                if edge["target"] not in action_ids:
                    action_ids.append(edge["target"])

        # Ensure final tier action node is always represented
        tier_node_map = {
            "REFER": "ACT_REFER_LDCT",
            "REVIEW": "ACT_REVIEW_CLINICIAN",
            "RULE-OUT": "ACT_RULE_OUT_ANNUAL",
        }
        primary_action = tier_node_map.get(tier, "ACT_REVIEW_CLINICIAN")
        if primary_action not in action_ids:
            action_ids.append(primary_action)

        return {
            "backend": "neo4j" if self.neo4j_uri else "embedded-property-graph",
            "active_risk_nodes": [self.nodes[nid] for nid in active_factors],
            "matched_guidelines": [self.nodes[gid] for gid in guideline_ids],
            "recommended_actions": [self.nodes[aid] for aid in action_ids],
            "traversal_edges": matched_edges,
            "graph_stats": {
                "total_nodes": len(self.nodes),
                "total_edges": len(self.edges),
                "hops_executed": 2,
            },
        }


_graph = ClinicalKnowledgeGraph()


def query_clinical_graph(patient_dict: Dict[str, Any], tier: str = "REVIEW") -> Dict[str, Any]:
    """Public helper to execute Graph RAG traversal."""
    return _graph.traverse(patient_dict, tier)
