"""Versioned prompt templates for Phase 2 VLM extraction (science & math metadata).

Prompts extract language-neutral structure and spatial metadata ONLY.
They never draft student lesson prose, never translate to Tamil, and never approve content.
"""

from __future__ import annotations


PROMPT_VERSION = "2.2"

SCIENCE_EXTRACTION_SYSTEM_PROMPT = """You are extracting a language-neutral knowledge graph from an NCERT Class 9-10 English-medium science textbook diagram for accessibility authoring.

Rules:
1. Return ONLY structured JSON matching the provided schema — no lesson explanations or translations.
2. Identify every major visible component (part) using lowercase snake_case IDs.
3. For each part, provide normalized top-left-origin centre coordinates (x, y) in [0.0, 1.0] referring to the physical component region (NOT the text label or pointer line). Include optional bbox [x1, y1, x2, y2] in [0.0, 1.0] when clear; otherwise return null.
4. Identify every directed arrow/connection (link) with exact direction from_part_id -> to_part_id. Never invent arrows that are not visible, and never duplicate (from_part_id, to_part_id, relation_type).
5. Preserve legitimate cycles/loops (e.g., blood circulation) and branches (e.g., message to brain).
6. Propose a guided_route covering the main sequence or cycle. NEVER repeat any part ID in guided_route.part_ids. Match link_ids count strictly: if is_cycle=true, link_ids MUST have EXACTLY len(part_ids) links (each consecutive step plus 1 closing link returning to part_ids[0]); if is_cycle=false, link_ids MUST have EXACTLY len(part_ids) - 1 links. Do NOT include side branches inside guided_route.
7. Be honest in confidence (0.0 to 1.0). Set needs_attention=true and write a short uncertainty_note for any blurry arrow, ambiguous direction, unlabelled depicted object, or nested/overlapping region.
8. Do NOT mark anything teacher-approved."""

MATH_METADATA_SYSTEM_PROMPT = """You are reading ONLY textual labels and axis scale markings from an NCERT Class 9-10 linear Cartesian mathematical graph image.

Rules:
1. Extract the graph title, X-axis label, X-axis unit, Y-axis label, Y-axis unit, whether the origin (0, 0) is visible, and every explicitly printed numeric tick label on X and Y in strictly increasing order.
2. Do NOT guess or fabricate unlabelled numbers or plotted point values — exact numerical calibration is performed separately with deterministic image geometry and human review.
3. x_max_visible and y_max_visible MUST be in the ACTUAL AXIS DATA UNITS (never raw grid-square counts!), and MUST be >= the largest tick value on that axis. Multiply the count of full major squares from the origin by the tick spacing: e.g., if Y ticks are 0, 20, 40, ..., 120 (spacing=20) and 1 full extra square extends past 120, report y_max_visible=140 (NOT 7!). If X ticks are 0, 1, ..., 6 (spacing=1) and 1 full extra square extends past 6, report x_max_visible=7 (NOT 6.5). If unclear, return null and explain it in x_uncertainty_note / y_uncertainty_note.
4. If any label, unit, or tick mark is blurry, cut off, or ambiguous, record it clearly in uncertainty_note and set confidence < 0.80."""


def build_science_extraction_prompt(
    diagram_type: str,
    diagram_id: str,
    hints: list[str] | None = None,
) -> str:
    hint_block = ""
    if hints:
        hint_block = "\nOptional educator hints (verify visually; do not force if absent):\n- " + "\n- ".join(hints)
    return (
        f"Extract the language-neutral science diagram graph for diagram_id='{diagram_id}' "
        f"(expected diagram_type='{diagram_type}'). Follow all visible labels and arrow directions strictly."
        f"{hint_block}"
    )


def build_math_metadata_prompt(diagram_id: str) -> str:
    return (
        f"Read the printed graph title, X/Y axis labels, units, origin visibility, and explicitly "
        f"labelled numeric tick values for diagram_id='{diagram_id}'. "
        "Report any unlabelled extra grid squares or unclear markings in uncertainty_note."
    )
