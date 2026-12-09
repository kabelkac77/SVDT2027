"""Synthetic tests for tools/partner_history_compare.py. No real data."""
import contextlib
import io
import stat
import sys
import tempfile
import unittest
from pathlib import Path

from openpyxl import Workbook

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import partner_history_compare as tool  # noqa: E402

INPUTS = [{"label": "Původní", "name": "a.xlsx", "size": 1, "sha256": "0" * 64},
          {"label": "Nová", "name": "b.xlsx", "size": 1, "sha256": "1" * 64}]
AMOUNT, SRC = "Částka Kč", "Zdroj a řádek"


def P(name, src, **extra):
    return {"Partner": name, SRC: src, **extra}


def make(sheets=None, shift=(0, 0), reverse_cols=False, skip=(), omit=None, overview="x", extra=None):
    wb = Workbook()
    wb.remove(wb.active)
    for title, spec in tool.SPECS.items():
        if title in skip:
            continue
        ws = wb.create_sheet(title)
        heads = [h for h in spec["headers"] if not (omit and omit.get(title) == h)]
        if reverse_cols:
            heads.reverse()
        r0, c0 = shift
        for j, h in enumerate(heads):
            ws.cell(1 + r0, 1 + c0 + j, h)
        for i, row in enumerate((sheets or {}).get(title, [])):
            for j, h in enumerate(heads):
                if h in row:
                    ws.cell(2 + r0 + i, 1 + c0 + j, row[h])
    wb.create_sheet("Přehled")["A1"] = overview
    if extra:
        extra(wb)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def run(a_rows, b_rows, sheet="2018", **kw):
    return tool.compare(make({sheet: a_rows}), make({sheet: b_rows}, **kw))


def reasons(result):
    return [m["reason"] for m in result["manual"]]


class CompareTest(unittest.TestCase):
    def test_identical_after_reorder_and_overview_ignored(self):
        rows = [P("Alfa", "s:1", **{AMOUNT: 100}), P("Beta", "s:2", **{AMOUNT: 0})]
        r = tool.compare(make({"2018": rows}, overview="a"),
                         make({"2018": rows[::-1]}, reverse_cols=True, overview="zcela jiné"))
        self.assertTrue(r["identical"])
        self.assertEqual([s for s in r["sheets"] if s["sheet"] == "2018"][0]["paired"], 2)
        self.assertIn("shodné", tool.render(r, INPUTS))

    def test_source_match_with_rename_is_manual(self):
        r = run([P("Alfa", "s:1", **{AMOUNT: 1})], [P("Alfa nová", "s:1", **{AMOUNT: 2})])
        self.assertEqual(reasons(r), ["Přejmenování"])
        self.assertEqual([x["field"] for x in r["changes"]], [AMOUNT])
        self.assertFalse(r["added"] or r["missing"])

    def test_name_match_when_one_source_empty(self):
        r = run([P("Alfa", None)], [P("Alfa", "x:1")])
        self.assertEqual([x["field"] for x in r["changes"]], [SRC])
        self.assertFalse(r["added"] or r["missing"] or r["manual"])

    def test_conflicting_sources_are_not_matched(self):
        r = run([P("Alfa", "a:1")], [P("Alfa", "b:2")])
        self.assertEqual(reasons(r), ["Rozporný zdroj"])
        self.assertFalse(r["changes"] or r["added"] or r["missing"])

    def test_duplicates(self):
        resolved = [P("Alfa", "x:1"), P("Alfa", "x:2")]
        self.assertTrue(run(resolved, resolved[::-1])["identical"])
        shared = [P("Alfa", "s:1"), P("Beta", "s:1")]
        self.assertTrue(run(shared, shared[::-1])["identical"])
        r = run([P("Alfa", None), P("Alfa", None)], [P("Alfa", None)])
        self.assertIn("Duplicitní název", reasons(r))
        self.assertFalse(r["changes"] or r["added"] or r["missing"])

    def test_unchanged_duplicate_sources_do_not_create_review_items(self):
        rows = [
            {"Název ve zdroji": "Alfa", "Sešit a list": "a", "Kód / řádek": "5", "Sloupce": "B"},
            {"Název ve zdroji": "Alfa", "Sešit a list": "a", "Kód / řádek": "5", "Sloupce": "D"},
        ]
        self.assertTrue(run(rows, rows[::-1], sheet="Podklady")["identical"])
        changed = [rows[0], {**rows[1], "Hodnota Kč": 300}]
        result = run(rows, changed, sheet="Podklady")
        self.assertEqual(reasons(result), ["Duplicitní zdroj"] * 2)
        self.assertFalse(result["changes"] or result["added"] or result["missing"])

    def test_remaining_duplicate_name_is_ambiguous_after_source_pair(self):
        left = [P("Alfa", "fix:1"), P("Alfa", None, **{AMOUNT: 10})]
        right = [left[0], P("Alfa", None, **{AMOUNT: 20})]
        result = run(left, right)
        self.assertEqual(reasons(result), ["Duplicitní název"] * 2)
        self.assertFalse(result["changes"])

    def test_notes_preserve_line_breaks(self):
        result = run([P("Alfa", "s:1", **{"Moje poznámka": "První druhý"})],
                     [P("Alfa", "s:1", **{"Moje poznámka": "První\ndruhý"})])
        self.assertEqual(result["changes"][0]["after"], "První\ndruhý")

    def test_formula_is_never_an_identity_and_errors_are_manual(self):
        left = [P("Alfa", "=1+1", **{AMOUNT: 15})]
        right = [P("Alfa", "=1+1", **{AMOUNT: 22})]
        result = run(left, right)
        self.assertIn("Neověřitelný zdroj", reasons(result))
        self.assertFalse(result["changes"])
        result = run([P("Alfa", "s:1", **{AMOUNT: 10})], [P("Alfa", "s:1", **{AMOUNT: "#REF!"})])
        self.assertEqual(reasons(result), ["Chyba Excelu v kontrolovaném poli"])
        self.assertFalse(result["changes"])

    def test_added_and_missing_show_nonempty_values(self):
        r = run([P("Alfa", "s:1"), P("Beta", "s:2", **{AMOUNT: 5})],
                [P("Alfa", "s:1"), P("Gama", "s:3", **{AMOUNT: 0, "Barter · popis": "plakáty"})])
        self.assertEqual([x["name"] for x in r["missing"]], ["Beta"])
        added = r["added"][0]
        self.assertEqual(added["name"], "Gama")
        self.assertIn((AMOUNT, "0"), added["values"])
        self.assertIn(("Barter · popis", "plakáty"), added["values"])
        self.assertFalse(r["changes"])

    def test_zero_differs_from_empty(self):
        r = run([P("Alfa", "s:1")], [P("Alfa", "s:1", **{AMOUNT: 0})])
        self.assertEqual((r["changes"][0]["before"], r["changes"][0]["after"]), (None, "0"))
        r = run([P("Alfa", "s:1", **{AMOUNT: 0})], [P("Alfa", "s:1")])
        self.assertEqual((r["changes"][0]["before"], r["changes"][0]["after"]), ("0", None))
        self.assertTrue(run([P("Alfa", "s:1", **{AMOUNT: 0})], [P("Alfa", "s:1", **{AMOUNT: 0.0})])["identical"])

    def test_money_meaning_barter_are_separate(self):
        r = run([P("Alfa", "s:1", **{AMOUNT: 100, "Význam částky": "přijato"})],
                [P("Alfa", "s:1", **{AMOUNT: 200, "Význam částky": "dohoda", "Barter Kč": 50})])
        got = {x["field"]: x["category"] for x in r["changes"]}
        self.assertEqual(got, {AMOUNT: "Peníze", "Význam částky": "Význam částky", "Barter Kč": "Barter"})

    def test_shifted_headers_are_recorded(self):
        rows = [P("Alfa", "s:1")]
        r = tool.compare(make({"2018": rows}), make({"2018": rows}, shift=(3, 2)))
        self.assertTrue(r["identical"])
        s = [x for x in r["sheets"] if x["sheet"] == "2018"][0]
        self.assertIn("řádek 1", s["old_header"])
        self.assertIn("řádek 4", s["new_header"])
        self.assertIn("C", s["new_header"])
        with self.assertRaises(tool.CompareError):
            tool.compare(make({"2018": rows}), make({"2018": rows}, shift=(15, 0)))

    def test_formula_is_manual_and_not_a_change(self):
        r = run([P("Alfa", "s:1", **{AMOUNT: 5})], [P("Alfa", "s:1", **{AMOUNT: "=1+1"})])
        self.assertEqual(reasons(r), ["Vzorec v kontrolovaném poli"])
        self.assertFalse(r["changes"])

    def test_structure_problems_are_not_hidden(self):
        good = make({"2018": [P("Alfa", "s:1")]})
        with self.assertRaises(tool.CompareError):
            tool.compare(good, make(skip=("Podklady",)))
        with self.assertRaises(tool.CompareError):
            tool.compare(good, make(omit={"2018": "Kategorie"}))
        with self.assertRaises(tool.CompareError):
            tool.compare(good, b"not an xlsx")

        def tajne(wb):
            wb["2018"]["Z1"] = "Tajné"
            wb["2018"]["Z2"] = "hodnota"
            wb.create_sheet("Cizí")
        r = tool.compare(good, make({"2018": [P("Alfa", "s:1")]}, extra=tajne))
        self.assertIn("Neznámý vyplněný sloupec", reasons(r))
        self.assertIn("Neznámý list", reasons(r))
        self.assertFalse(r["identical"])

    def test_row_without_key_is_manual(self):
        r = run([{"Moje poznámka": "jen poznámka"}], [{"Moje poznámka": "jen poznámka"}])
        self.assertEqual(reasons(r), ["Vyplněný řádek bez klíče"] * 2)

    def test_similar_names_are_only_suggested(self):
        r = run([P("Alfa Partner", "a:1")], [P("Alfa Partners", "b:2")])
        self.assertEqual((len(r["added"]), len(r["missing"])), (1, 1))
        self.assertIn("Podobný název", reasons(r))

    def test_unicode_case_and_whitespace_name_match(self):
        r = run([P("Café Bar", None)], [P("CAFÉ  bar", None)])
        self.assertFalse(r["added"] or r["missing"] or r["manual"])

    def test_evidence_uses_composite_source_not_name(self):
        base = {"Název ve zdroji": "Alfa", "Sešit a list": "S.xlsx/List1", "Kód / řádek": "R1", "Hodnota Kč": 10}
        other = dict(base, **{"Kód / řádek": "R2"})
        r = run([base], [other], sheet="Podklady")
        self.assertEqual((len(r["added"]), len(r["missing"])), (1, 1))
        self.assertFalse(r["changes"])
        r = run([base], [dict(base, **{"Název ve zdroji": "Beta", "Hodnota Kč": 20})], sheet="Podklady")
        self.assertEqual(reasons(r), ["Přejmenování"])
        self.assertEqual(r["changes"][0]["category"], "Peníze")
        r = run([{"Název ve zdroji": "Alfa"}], [{"Název ve zdroji": "Alfa"}], sheet="Podklady")
        self.assertEqual(reasons(r), ["Vyplněný řádek bez klíče"] * 2)
        dup = [base, dict(base)]
        self.assertIn("Duplicitní zdroj", reasons(run(dup, [base], sheet="Podklady")))


class OutputTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.addCleanup(self.tmp.cleanup)
        self.a, self.b = self.dir / "a.xlsx", self.dir / "b.xlsx"
        self.a.write_bytes(make({"2018": [P("<script>alert(1)</script>", "s:1", **{AMOUNT: 1})]}))
        self.b.write_bytes(make({"2018": [P("<script>alert(1)</script>", "s:1", **{AMOUNT: 2})]}))

    def go(self, out, a=None, b=None):
        so, se = io.StringIO(), io.StringIO()
        code = 0
        with contextlib.redirect_stdout(so), contextlib.redirect_stderr(se):
            try:
                tool.main([str(a or self.a), str(b or self.b), str(out)])
            except SystemExit as exc:
                code = exc.code
        return code, so.getvalue() + se.getvalue()

    def test_report_is_private_escaped_offline_and_quiet(self):
        out = self.dir / "out" / "report.html"
        out.parent.mkdir()
        code, console = self.go(out)
        self.assertEqual(code, 0)
        self.assertEqual(stat.S_IMODE(out.stat().st_mode), 0o600)
        page = out.read_text(encoding="utf-8")
        self.assertIn("&lt;script&gt;", page)
        for bad in ("<script", "http://", "https://", "src=", "<link"):
            self.assertNotIn(bad, page.lower())
        self.assertIn("a.xlsx", page)
        self.assertIn("Změněné buňky", page)
        self.assertNotIn("alert", console)
        self.assertNotIn(str(self.dir), page)

    def test_existing_file_is_not_overwritten(self):
        out = self.dir / "report.html"
        out.write_text("stará", encoding="utf-8")
        code, _ = self.go(out)
        self.assertEqual(code, 1)
        self.assertEqual(out.read_text(encoding="utf-8"), "stará")

    def test_destination_inside_git_is_refused(self):
        repo = self.dir / "repo"
        (repo / ".git").mkdir(parents=True)
        out = repo / "report.html"
        code, _ = self.go(out)
        self.assertEqual(code, 1)
        self.assertFalse(out.exists())

    def test_failed_input_leaves_no_report(self):
        bad = self.dir / "bad.xlsx"
        bad.write_bytes(b"TajnaFirma")
        out = self.dir / "report.html"
        code, console = self.go(out, b=bad)
        self.assertEqual(code, 1)
        self.assertFalse(out.exists())
        self.assertNotIn("TajnaFirma", console)
        code, _ = self.go(self.dir / "x.txt")
        self.assertEqual(code, 1)
        code, _ = self.go(self.dir / "same.html", b=self.a)
        self.assertEqual(code, 1)
        self.assertFalse((self.dir / "same.html").exists())


if __name__ == "__main__":
    unittest.main()
