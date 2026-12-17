#!/usr/bin/env python3.15
"""Replay D5 with the historical project-level data/raw defaults."""

from __future__ import annotations

lazy import argparse
lazy import sys
lazy from pathlib import Path

if not __package__:  # Direct invocation from outside the repository.
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Keep the existing Python API alongside the project-specific CLI defaults.
lazy from software.ruview.scripts import evaluate_d5_replay as _replay
lazy from software.ruview.scripts.evaluate_d5_replay import (
    EmptyBaselineNode,
    EmptyOnlyModel,
    LabeledRun,
    NodeModel,
    PresenceModel,
    ReplayConfig,
    RunSample,
    WindowSample,
    best_node_model,
    calibration_block_mean_samples,
    empty_only_model_to_dict,
    evaluate_d5,
    evaluate_empty_only_fold,
    evaluate_empty_only_pair,
    evaluate_empty_only_run,
    evaluate_fold,
    evaluate_pair,
    evaluate_run,
    finite_float,
    fit_empty_only_model,
    fit_model,
    format_percent,
    load_recording_duration,
    load_run,
    macro_validation,
    model_to_dict,
    percentile,
    persistent_states,
    print_text_summary,
    rates_at_threshold,
    resolve_raw_path,
    rolling_mean_samples,
    run_metadata,
    threshold_candidates,
    validate_config,
    values_by_node,
)


SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_DIR = SCRIPT_DIR.parent
RAW_DATA_DIR = PROJECT_DIR / "data" / "raw"
DEFAULT_PAIR1_EMPTY, DEFAULT_PAIR1_PRESENT, DEFAULT_PAIR2_EMPTY, DEFAULT_PAIR2_PRESENT = (
    _replay.default_run_paths(RAW_DATA_DIR)
)


def parse_args() -> argparse.Namespace:
    return _replay.parse_args(RAW_DATA_DIR)


def main() -> int:
    return _replay.main(RAW_DATA_DIR)


if __name__ == "__main__":
    raise SystemExit(main())
