import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from partner_history_review import FIELDS, minor, review


class HistoryReview(unittest.TestCase):
    def test_amounts(self):
        self.assertIsNone(minor(""))
        self.assertEqual(minor("0"), 0)
        self.assertEqual(minor("12 345,60"), 1234560)
        for bad in ("1 2", "5.678", "-9", "=SUM(A1)", "NaN"):
            with self.assertRaises(ValueError):
                minor(bad)

    def test_no_automatic_merge_or_sum(self):
        org = "20000000-0000-4000-8000-000000000001"
        rows = [";".join(FIELDS),
                f"a;SVDT;2026;{org};Ukázka;Hlavní;invoice;12 000;;yes",
                f"a;SVDT;2026;{org};Ukázka;Hlavní;received;12 000;;yes",
                f"b;SVDT;2024;{org[:-1]}2;Ukázka;;barter;;Ceny;yes",
                "c;Jiná;2024;;Jiná;;unknown;;;no"]
        result = review("\n".join(rows).encode())
        self.assertEqual(result["counts"]["check_overlap"], 2)
        self.assertEqual(result["counts"]["duplicate_source"], 2)
        self.assertEqual(result["counts"]["same_name_different_ids"], 3)
        self.assertIsNone(result["rows"][2]["amount_minor"])
        self.assertNotIn("unknown_amount", result["rows"][2]["check"])
        self.assertIn("match_identity_manually", result["rows"][3]["check"])
        self.assertEqual(len(result["rows"]), 4)
        self.assertEqual(result["mode"], "review_only")


if __name__ == "__main__":
    unittest.main()
