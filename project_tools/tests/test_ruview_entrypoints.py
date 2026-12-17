"""Compatibility of the project and RuView entry points, without a live source."""

from __future__ import annotations

lazy import subprocess
lazy import sys
lazy import tempfile
lazy import unittest
lazy from pathlib import Path
lazy from unittest.mock import patch

lazy from project_tools import build_d4_d5_d6_results as project_report
lazy from project_tools import evaluate_d5_replay as project_replay
lazy from project_tools import record_ruview_test as project_recorder
lazy from software.ruview.scripts import build_d4_d5_d6_results as report
lazy from software.ruview.scripts import evaluate_d5_replay as replay
lazy from software.ruview.scripts import record_ruview_test as recorder


ROOT = Path(__file__).resolve().parents[2]


class EntryPointTests(unittest.TestCase):
    def test_default_paths_follow_the_entry_point(self) -> None:
        for directory, reader, writer in (
            (ROOT, project_replay, project_recorder),
            (ROOT / "software" / "ruview", replay, recorder),
        ):
            raw = directory / "data" / "raw"
            with patch.object(sys, "argv", ["replay"]):
                args = reader.parse_args()
            paths = (args.pair1_empty, args.pair1_present, args.pair2_empty, args.pair2_present)
            self.assertEqual(paths, replay.default_run_paths(raw))
            self.assertEqual(paths[0], reader.DEFAULT_PAIR1_EMPTY)
            with patch.object(sys, "argv", ["record", "--label", "demo", "--duration", "1"]):
                self.assertEqual(writer.parse_args().out_root, raw)

    def test_direct_invocation_and_overrides_from_unrelated_directory(self) -> None:
        with tempfile.TemporaryDirectory() as work:
            for module in (project_replay, project_recorder, replay, recorder):
                subprocess.run(
                    [sys.executable, "-I", "-B", module.__file__, "--help"],
                    cwd=work, stdout=subprocess.DEVNULL, check=True, timeout=10,
                )
            with patch.object(sys, "argv", ["replay", "--pair2-present", work]):
                self.assertEqual(project_replay.parse_args().pair2_present, Path(work))
            with patch.object(sys, "argv", [
                "record", "--out-root", work, "--label", "demo", "--duration", "1",
            ]):
                self.assertEqual(project_recorder.parse_args().out_root, Path(work))
            self.assertEqual(list(Path(work).iterdir()), [])

    def test_report_paths_and_historical_filenames_are_distinct(self) -> None:
        self.assertEqual(project_report.BLL_DIR, ROOT.parent)
        self.assertEqual(report.BLL_DIR, ROOT / "software")
        self.assertEqual(project_report.INVENTORY_PATH.name, "laufuebersicht.csv")
        self.assertEqual(report.INVENTORY_PATH.name, "2026-08-23_D4-D5-D6_laufuebersicht.csv")
        with patch.object(report, "save_d6_frame_rates") as save:
            project_report.save_d6_frame_rates([])
            save.assert_called_once_with(
                [], output=project_report.FIGURES_DIR / "04-d6-rx-frameraten.png",
            )

    def test_project_imports_share_the_implementations(self) -> None:
        self.assertIs(project_replay.evaluate_d5, replay.evaluate_d5)
        self.assertIs(project_replay.ReplayConfig, replay.ReplayConfig)
        self.assertIs(project_recorder.build_summary_row, recorder.build_summary_row)
        self.assertIs(project_report.classify_d6, report.classify_d6)


if __name__ == "__main__":
    unittest.main()
