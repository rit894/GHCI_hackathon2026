"""Automatic checks for DiagramGraph and LanguagePack JSON files.

Structural checks catch missing fields, broken/duplicate links, bad coordinates,
isolated parts, unclear arrows, and stale approvals — NOT scientific accuracy.
Teacher review remains mandatory.
"""

from __future__ import annotations

import json
from collections import deque
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from .hashing import compute_graph_hash, compute_language_pack_hash
from .schemas import DiagramGraph, LanguagePack, ValidationIssue, ValidationReport


LOW_CONFIDENCE_THRESHOLD = 0.80
REQUIRED_QUIZ_TYPES = ("direct", "two_step", "reverse", "ordering")


def _build_report(issues: list[ValidationIssue], has_cycle: bool = False) -> ValidationReport:
    errors = sum(1 for i in issues if i.severity == "error")
    warnings = sum(1 for i in issues if i.severity == "warning")
    infos = sum(1 for i in issues if i.severity == "info")
    return ValidationReport(
        valid=errors == 0,
        error_count=errors,
        warning_count=warnings,
        info_count=infos,
        has_cycle=has_cycle,
        issues=issues,
    )


def _detect_cycle(part_ids: set[str], adjacency: dict[str, list[str]]) -> bool:
    """Detect whether the directed graph contains at least one cycle (loops are allowed)."""
    state: dict[str, int] = {pid: 0 for pid in part_ids}  # 0=unvisited, 1=visiting, 2=done

    def dfs(node: str) -> bool:
        state[node] = 1
        for nxt in adjacency.get(node, []):
            if state[nxt] == 1:
                return True
            if state[nxt] == 0 and dfs(nxt):
                return True
        state[node] = 2
        return False

    return any(state[pid] == 0 and dfs(pid) for pid in part_ids)


def validate_graph(graph: DiagramGraph) -> ValidationReport:
    """Run non-blocking warnings/info checks on an already Pydantic-valid DiagramGraph."""
    issues: list[ValidationIssue] = []
    part_ids = {p.id for p in graph.parts}
    adjacency: dict[str, list[str]] = {pid: [] for pid in part_ids}
    total_degree: dict[str, int] = {pid: 0 for pid in part_ids}

    seen_semantic_edges: dict[tuple[str, str, str], str] = {}
    seen_directed_pairs: dict[tuple[str, str], str] = {}
    for link in graph.links:
        adjacency[link.from_part_id].append(link.to_part_id)
        total_degree[link.from_part_id] += 1
        total_degree[link.to_part_id] += 1

        # AUDIT-04: reject duplicate semantic edges; warn on parallel different-type edges and self-loops.
        sem_key = (link.from_part_id, link.to_part_id, link.relation_type)
        if sem_key in seen_semantic_edges:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="DUPLICATE_SEMANTIC_LINK",
                    target_id=link.id,
                    message=(
                        f"Link '{link.id}' duplicates '{seen_semantic_edges[sem_key]}' "
                        f"({link.from_part_id} --[{link.relation_type}]--> {link.to_part_id})."
                    ),
                )
            )
        else:
            seen_semantic_edges[sem_key] = link.id
            pair_key = (link.from_part_id, link.to_part_id)
            if pair_key in seen_directed_pairs:
                issues.append(
                    ValidationIssue(
                        severity="warning",
                        code="PARALLEL_LINK",
                        target_id=link.id,
                        message=(
                            f"Link '{link.id}' shares the same direction as '{seen_directed_pairs[pair_key]}' "
                            f"({link.from_part_id} -> {link.to_part_id}) with a different relation_type."
                        ),
                    )
                )
            else:
                seen_directed_pairs[pair_key] = link.id

        if link.from_part_id == link.to_part_id:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="SELF_LOOP_LINK",
                    target_id=link.id,
                    message=(
                        f"Link '{link.id}' is a self-loop on '{link.from_part_id}'. "
                        "Confirm whether this is scientifically intended."
                    ),
                )
            )

        if link.needs_attention:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="LINK_NEEDS_ATTENTION",
                    target_id=link.id,
                    message=link.uncertainty_note
                    or f"Link '{link.id}' was flagged as unclear; teacher must verify direction.",
                )
            )
        if link.confidence is not None and link.confidence < LOW_CONFIDENCE_THRESHOLD:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="LOW_CONFIDENCE_LINK",
                    target_id=link.id,
                    message=(
                        f"Link '{link.id}' has low confidence ({link.confidence:.2f}). "
                        "Teacher should double-check arrow direction."
                    ),
                )
            )

    for part in graph.parts:
        if len(graph.parts) > 1 and total_degree[part.id] == 0:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="ISOLATED_PART",
                    target_id=part.id,
                    message=f"Part '{part.id}' has no incoming or outgoing links.",
                )
            )
        if part.x is None or part.y is None:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="MISSING_COORDINATES",
                    target_id=part.id,
                    message=f"Part '{part.id}' is missing X/Y coordinates (spatial highlighting unavailable).",
                )
            )
        if part.bbox is None:
            issues.append(
                ValidationIssue(
                    severity="info",
                    code="OPTIONAL_BBOX_MISSING",
                    target_id=part.id,
                    message=(
                        f"Part '{part.id}' has no optional bbox. "
                        "Navigation and optional vibration still work."
                    ),
                )
            )
        if part.needs_attention:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="PART_NEEDS_ATTENTION",
                    target_id=part.id,
                    message=part.uncertainty_note
                    or f"Part '{part.id}' was flagged for teacher review.",
                )
            )
        if part.confidence is not None and part.confidence < LOW_CONFIDENCE_THRESHOLD:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="LOW_CONFIDENCE_PART",
                    target_id=part.id,
                    message=f"Part '{part.id}' has low confidence ({part.confidence:.2f}).",
                )
            )

    if not graph.guided_route.part_ids:
        issues.append(
            ValidationIssue(
                severity="warning",
                code="EMPTY_GUIDED_ROUTE",
                message="guided_route has no parts yet; set it before handing over to the student app.",
            )
        )
    else:
        start = graph.guided_route.part_ids[0]
        visited: set[str] = set()
        queue = deque([start])
        while queue:
            cur = queue.popleft()
            if cur in visited:
                continue
            visited.add(cur)
            for nxt in adjacency.get(cur, []):
                if nxt not in visited:
                    queue.append(nxt)
        unreachable = sorted(part_ids - visited)
        if unreachable:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="UNREACHABLE_FROM_START",
                    message=(
                        f"Parts not reachable from guided route start '{start}': "
                        + ", ".join(unreachable)
                    ),
                )
            )

    has_cycle = _detect_cycle(part_ids, adjacency)
    if graph.diagram_type == "loop" and not has_cycle and len(graph.parts) >= 2:
        issues.append(
            ValidationIssue(
                severity="warning",
                code="LOOP_EXPECTED",
                message="Diagram is marked as 'loop', but no cycle was detected in directed links.",
            )
        )

    current_hash = compute_graph_hash(graph)
    if graph.structure_review.status == "approved" and graph.structure_review.content_hash != current_hash:
        issues.append(
            ValidationIssue(
                severity="error",
                code="STALE_STRUCTURE_APPROVAL",
                message="Graph was modified after teacher approval. Re-approval is required.",
            )
        )
    elif graph.structure_review.status != "approved":
        issues.append(
            ValidationIssue(
                severity="info",
                code="STRUCTURE_NOT_APPROVED",
                message=f"Graph structure status is '{graph.structure_review.status}' (teacher approval pending).",
            )
        )

    return _build_report(issues, has_cycle=has_cycle)


def validate_graph_dict(data: dict[str, Any]) -> tuple[DiagramGraph | None, ValidationReport]:
    """Validate raw JSON dict against DiagramGraph, converting Pydantic errors cleanly."""
    try:
        graph = DiagramGraph.model_validate(data)
    except ValidationError as exc:
        issues = [
            ValidationIssue(
                severity="error",
                code="SCHEMA_ERROR",
                target_id=".".join(str(p) for p in err["loc"]) or None,
                message=err["msg"],
            )
            for err in exc.errors()
        ]
        return None, _build_report(issues)
    return graph, validate_graph(graph)


def validate_language_pack(pack: LanguagePack, graph: DiagramGraph | None = None) -> ValidationReport:
    """Validate a LanguagePack standalone and (optionally) cross-check against its DiagramGraph."""
    issues: list[ValidationIssue] = []

    if graph is not None:
        if pack.diagram_id != graph.diagram_id:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="DIAGRAM_ID_MISMATCH",
                    message=(
                        f"Language pack diagram_id '{pack.diagram_id}' does not match "
                        f"graph diagram_id '{graph.diagram_id}'."
                    ),
                )
            )

        graph_part_ids = {p.id for p in graph.parts}
        graph_link_ids = {l.id for l in graph.links}

        missing_parts = sorted(graph_part_ids - set(pack.parts.keys()))
        extra_parts = sorted(set(pack.parts.keys()) - graph_part_ids)
        missing_links = sorted(graph_link_ids - set(pack.links.keys()))
        extra_links = sorted(set(pack.links.keys()) - graph_link_ids)

        for pid in missing_parts:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="MISSING_PART_TEXT",
                    target_id=pid,
                    message=f"Language pack '{pack.language}' is missing text for part '{pid}'.",
                )
            )
        for pid in extra_parts:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="UNKNOWN_PART_TEXT",
                    target_id=pid,
                    message=f"Language pack '{pack.language}' has text for unknown part '{pid}'.",
                )
            )
        for lid in missing_links:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="MISSING_LINK_TEXT",
                    target_id=lid,
                    message=f"Language pack '{pack.language}' is missing text for link '{lid}'.",
                )
            )
        for lid in extra_links:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="UNKNOWN_LINK_TEXT",
                    target_id=lid,
                    message=f"Language pack '{pack.language}' has text for unknown link '{lid}'.",
                )
            )

        for item in pack.quiz:
            if item.revisit_link_id and item.revisit_link_id not in graph_link_ids:
                issues.append(
                    ValidationIssue(
                        severity="error",
                        code="BAD_REVISIT_LINK",
                        target_id=item.id,
                        message=f"Quiz item '{item.id}' revisit_link_id '{item.revisit_link_id}' does not exist.",
                    )
                )
            if item.revisit_part_id and item.revisit_part_id not in graph_part_ids:
                issues.append(
                    ValidationIssue(
                        severity="error",
                        code="BAD_REVISIT_PART",
                        target_id=item.id,
                        message=f"Quiz item '{item.id}' revisit_part_id '{item.revisit_part_id}' does not exist.",
                    )
                )
            for pid in item.expected_order:
                if pid not in graph_part_ids:
                    issues.append(
                        ValidationIssue(
                            severity="error",
                            code="BAD_ORDER_PART",
                            target_id=item.id,
                            message=f"Quiz item '{item.id}' expected_order contains unknown part '{pid}'.",
                        )
                    )
            if item.question_type == "ordering" and len(item.expected_order) >= 2:
                directed_pairs = {(l.from_part_id, l.to_part_id) for l in graph.links}
                for src, dst in zip(item.expected_order, item.expected_order[1:]):
                    if src in graph_part_ids and dst in graph_part_ids and (src, dst) not in directed_pairs:
                        issues.append(
                            ValidationIssue(
                                severity="warning",
                                code="ORDERING_STEP_NOT_LINKED",
                                target_id=item.id,
                                message=(
                                    f"Quiz item '{item.id}' ordering step '{src}' -> '{dst}' "
                                    "has no direct link in the graph."
                                ),
                            )
                        )

        # AUDIT-02: enforce mandatory human graph approval & hash integrity on approved packs.
        graph_hash = compute_graph_hash(graph)
        if pack.review.status == "approved":
            if graph.structure_review.status != "approved":
                issues.append(
                    ValidationIssue(
                        severity="error",
                        code="GRAPH_NOT_APPROVED",
                        message=(
                            f"Approved language pack '{pack.language}' cannot be paired with "
                            f"unapproved graph (status='{graph.structure_review.status}')."
                        ),
                    )
                )
            elif graph.structure_review.content_hash != graph_hash:
                issues.append(
                    ValidationIssue(
                        severity="error",
                        code="STALE_STRUCTURE_APPROVAL",
                        message="Linked graph was modified after teacher approval. Re-approval is required.",
                    )
                )

        if pack.linked_graph_hash and pack.linked_graph_hash != graph_hash:
            severity = "error" if pack.review.status == "approved" else "warning"
            issues.append(
                ValidationIssue(
                    severity=severity,
                    code="GRAPH_HASH_MISMATCH",
                    message="Language pack was generated from an older graph version. Review & update required.",
                )
            )
        elif not pack.linked_graph_hash:
            severity = "error" if pack.review.status == "approved" else "warning"
            issues.append(
                ValidationIssue(
                    severity=severity,
                    code="MISSING_LINKED_GRAPH_HASH",
                    message="Language pack is missing linked_graph_hash.",
                )
            )
    elif pack.review.status == "approved":
        issues.append(
            ValidationIssue(
                severity="warning",
                code="GRAPH_REQUIRED_FOR_APPROVAL_CHECK",
                message=(
                    f"Language pack '{pack.language}' is marked approved, but no graph was supplied "
                    "to verify graph approval and linked_graph_hash."
                ),
            )
        )

    present_quiz_types = {q.question_type for q in pack.quiz}
    for qtype in REQUIRED_QUIZ_TYPES:
        if qtype not in present_quiz_types:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="MISSING_QUIZ_TYPE",
                    message=f"Language pack '{pack.language}' has no '{qtype}' quiz question yet.",
                )
            )

    current_hash = compute_language_pack_hash(pack)
    if pack.review.status == "approved" and pack.review.content_hash != current_hash:
        issues.append(
            ValidationIssue(
                severity="error",
                code="STALE_LANGUAGE_APPROVAL",
                message=f"Language pack '{pack.language}' was edited after approval. Re-approval is required.",
            )
        )
    elif pack.review.status != "approved":
        issues.append(
            ValidationIssue(
                severity="info",
                code="LANGUAGE_PACK_NOT_APPROVED",
                message=(
                    f"Language pack '{pack.language}' status is '{pack.review.status}' "
                    f"(is_dev_draft_only={pack.review.is_dev_draft_only})."
                ),
            )
        )

    missing_audio = sum(
        1
        for section_audio in (
            [pack.overview.audio_file]
            + [p.audio_file for p in pack.parts.values()]
            + [l.audio_file for l in pack.links.values()]
            + [q.audio_file for q in pack.quiz]
        )
        if not section_audio
    )
    if missing_audio:
        issues.append(
            ValidationIssue(
                severity="info",
                code="AUDIO_CLIPS_PENDING",
                message=f"{missing_audio} item(s) in '{pack.language}' do not yet have recorded audio_file paths.",
            )
        )

    return _build_report(issues)


def validate_language_pack_dict(
    data: dict[str, Any],
    graph: DiagramGraph | None = None,
) -> tuple[LanguagePack | None, ValidationReport]:
    """Validate raw JSON dict against LanguagePack, converting Pydantic errors cleanly."""
    try:
        pack = LanguagePack.model_validate(data)
    except ValidationError as exc:
        issues = [
            ValidationIssue(
                severity="error",
                code="SCHEMA_ERROR",
                target_id=".".join(str(p) for p in err["loc"]) or None,
                message=err["msg"],
            )
            for err in exc.errors()
        ]
        return None, _build_report(issues)
    return pack, validate_language_pack(pack, graph=graph)


def load_and_validate_graph_file(path: Path) -> tuple[DiagramGraph | None, ValidationReport]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return validate_graph_dict(data)


def load_and_validate_language_pack_file(
    path: Path,
    graph: DiagramGraph | None = None,
) -> tuple[LanguagePack | None, ValidationReport]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return validate_language_pack_dict(data, graph=graph)


def _cli() -> int:
    import sys

    if len(sys.argv) < 2:
        print("Usage: python -m pipeline.validator <graph.json> [lang_pack.json ...]")
        return 2

    graph_path = Path(sys.argv[1])
    graph, graph_report = load_and_validate_graph_file(graph_path)
    print(f"[GRAPH] {graph_path.name}: valid={graph_report.valid} "
          f"errors={graph_report.error_count} warnings={graph_report.warning_count} "
          f"info={graph_report.info_count} has_cycle={graph_report.has_cycle}")
    for issue in graph_report.issues:
        print(f"  - [{issue.severity}] {issue.code}: {issue.message}")

    ok = graph_report.valid
    for lp_arg in sys.argv[2:]:
        lp_path = Path(lp_arg)
        _, lp_report = load_and_validate_language_pack_file(lp_path, graph=graph)
        print(f"[PACK]  {lp_path.name}: valid={lp_report.valid} "
              f"errors={lp_report.error_count} warnings={lp_report.warning_count} "
              f"info={lp_report.info_count}")
        for issue in lp_report.issues:
            print(f"  - [{issue.severity}] {issue.code}: {issue.message}")
        ok = ok and lp_report.valid
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(_cli())
