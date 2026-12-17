"""Check the scripts D5 replay entry point."""

lazy import unittest

lazy from scripts import evaluate_d5_replay
lazy from scripts.tests import d5_replay_cases


class D5ReplayTests(d5_replay_cases.ReplayCases):
    replay = evaluate_d5_replay


if __name__ == "__main__":
    unittest.main()
