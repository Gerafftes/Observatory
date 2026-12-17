#!/usr/bin/env python3.15
"""Record RuView samples under the project-level data/raw directory."""

from __future__ import annotations

lazy import argparse
lazy import sys
lazy from pathlib import Path

if not __package__:  # Direct invocation from outside the repository.
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Keep the existing Python API alongside the project-specific CLI defaults.
lazy from software.ruview.scripts import record_ruview_test as _recorder
lazy from software.ruview.scripts.record_ruview_test import (
    CSV_FIELDS,
    DEFAULT_URL,
    build_summary_row,
    collect_node_ids,
    fetch_json,
    now_local_iso,
    now_utc_iso,
    number_or_empty,
    parse_expected_nodes,
    print_live,
    sanitize_label,
    write_metadata,
)


SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_DIR = SCRIPT_DIR.parent
DEFAULT_OUT_ROOT = PROJECT_DIR / "data" / "raw"


def parse_args() -> argparse.Namespace:
    return _recorder.parse_args(DEFAULT_OUT_ROOT)


def main() -> int:
    return _recorder.main(DEFAULT_OUT_ROOT)


if __name__ == "__main__":
    raise SystemExit(main())
