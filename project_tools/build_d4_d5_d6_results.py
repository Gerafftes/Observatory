#!/usr/bin/env python3.15
"""Build the project inventory and legacy figures from read-only D4/D5/D6 inputs."""

from __future__ import annotations

lazy import sys
lazy from pathlib import Path
lazy from typing import Any

if not __package__:  # Direct invocation from outside the repository.
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Keep the existing Python API alongside the project-specific CLI defaults.
lazy from software.ruview.scripts import build_d4_d5_d6_results as _report
lazy from software.ruview.scripts.build_d4_d5_d6_results import (
    AMBER,
    BACKGROUND,
    GRID,
    HEIGHT,
    INK,
    MUTED,
    NAVY,
    RED,
    TEAL,
    WIDTH,
    classify_api_run,
    classify_d6,
    draw_header,
    font,
    heat_color,
    load_jsonl,
    percent,
    percentile,
    safe_round,
    write_csv,
)


PROJECT_DIR = Path(__file__).resolve().parent.parent
BLL_DIR = PROJECT_DIR.parent
API_DATA_DIR = BLL_DIR / "wifi-csi-dokumentation" / "data" / "raw"
D6_DATA_DIR = BLL_DIR / "data" / "recordings"
RESULTS_DIR = PROJECT_DIR / "experiment-reports" / "2026-08-23_D4-D5-D6_technischer-bericht"
FIGURES_DIR = RESULTS_DIR / "archive" / "legacy-generated"
INVENTORY_PATH = RESULTS_DIR / "data" / "laufuebersicht.csv"
D4_RX_PATH = RESULTS_DIR / "data" / "d4-rx-diagnostik.csv"


def analyze_api_run(path: Path) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    return _report.analyze_api_run(path, base_dir=BLL_DIR)


def analyze_d6(meta_path: Path) -> dict[str, Any]:
    return _report.analyze_d6(meta_path, base_dir=BLL_DIR)


def save_global_comparison() -> None:
    _report.save_global_comparison(output=FIGURES_DIR / "01-globaler-vergleich.png")


def save_d4_heatmap() -> None:
    _report.save_d4_heatmap(output=FIGURES_DIR / "02-d4-rx-leerraum-heatmap.png")


def save_d5_link_switching() -> None:
    _report.save_d5_link_switching(output=FIGURES_DIR / "03-d5-live-rx-linkwechsel.png")


def save_d6_frame_rates(d6_rows: list[dict[str, Any]]) -> None:
    _report.save_d6_frame_rates(d6_rows, output=FIGURES_DIR / "04-d6-rx-frameraten.png")


def main() -> None:
    api_rows: list[dict[str, Any]] = []
    diagnostic_rows: list[dict[str, Any]] = []
    for path in sorted(item for item in API_DATA_DIR.iterdir() if item.is_dir()):
        row, diagnostics = analyze_api_run(path)
        api_rows.append(row)
        diagnostic_rows.extend(diagnostics)
    d6_rows = [analyze_d6(path) for path in sorted(D6_DATA_DIR.glob("*.raw-csi.v1.meta.json"))]
    rows = api_rows + d6_rows
    write_csv(INVENTORY_PATH, rows)
    write_csv(D4_RX_PATH, diagnostic_rows)
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    save_global_comparison()
    save_d4_heatmap()
    save_d5_link_switching()
    save_d6_frame_rates(d6_rows)
    print(f"Wrote {len(rows)} inventory rows to {INVENTORY_PATH}")
    print(f"Wrote {len(diagnostic_rows)} D4/RX rows to {D4_RX_PATH}")
    print(f"Wrote 4 figures to {FIGURES_DIR}")


if __name__ == "__main__":
    main()
