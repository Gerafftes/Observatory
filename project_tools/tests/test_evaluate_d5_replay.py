"""Check the project_tools D5 replay entry point."""

lazy import unittest

lazy from project_tools import evaluate_d5_replay
lazy from software.ruview.scripts.tests import d5_replay_cases


class D5ReplayTests(d5_replay_cases.ReplayCases):
    replay = evaluate_d5_replay


if __name__ == "__main__":
    unittest.main()
