"""Offline comparison of two private XLSX copies of the SVDT partner history.

No database, network, import or formula recalculation. Inputs are only read.
"""
import argparse
import difflib
import hashlib
import html
import io
import os
import re
import tempfile
import unicodedata
import zipfile
from collections import defaultdict, deque
from datetime import date, datetime, time
from decimal import Decimal, InvalidOperation
from pathlib import Path

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

MAX_BYTES = 50 * 1024 * 1024
MAX_UNPACKED = 500 * 1024 * 1024
MAX_ROWS = 100000
MAX_COLUMNS = 200
HEADER_ROWS = 15
SIMILAR = 0.85
SIMILAR_LIMIT = 40000


class CompareError(Exception):
    """Input or destination problem; the message never contains cell data."""


YEAR_HEADERS = ["Partner", "Kategorie", "Částka Kč", "Význam částky", "Barter · popis", "Barter Kč",
                "Stav barteru", "Stav v podkladech", "Moje poznámka", "Co ověřit",
                "Další údaje ze zdrojů", "Zdroj a řádek"]
SPECS = {}
for _year in range(2018, 2027):
    SPECS[str(_year)] = {"headers": YEAR_HEADERS, "name": "Partner", "source": "Zdroj a řádek", "composite": None}
SPECS["2027"] = {
    "headers": ["Partner", "Stav 2027", "Přijato Kč", "Dohoda Kč", "Barter · popis", "Barter Kč", "Stav barteru",
                "Kategorie", "Odhad Kč", "Moje poznámka", "Poslední zmínka podle názvu",
                "K ověření ze zdrojů", "Zdroj"],
    "name": "Partner", "source": "Zdroj", "composite": None}
SPECS["Další firmy"] = {
    "headers": ["Název v podkladech", "Výběr pro 2027", "Roky zmínek", "Poslední zmínka",
                "Údaj ze sešitu 2027", "Moje poznámka", "Odkud pochází", "Zdroj a řádek"],
    "name": "Název v podkladech", "source": "Zdroj a řádek", "composite": None}
SPECS["Bez roku"] = {
    "headers": ["Název", "Doplnit rok", "Údaj v Kč", "Kategorie ze zdroje", "Možný barter", "Co chybí",
                "Moje poznámka", "Zdroj a řádek"],
    "name": "Název", "source": "Zdroj a řádek", "composite": None}
SPECS["Podklady"] = {
    "headers": ["Rok", "Název ve zdroji", "Kategorie", "Význam ve zdroji", "Hodnota Kč", "Zmínka o barteru",
                "Stav ve zdroji", "Další údaj", "Kód / řádek", "Sešit a list", "Sloupce", "Poznámka ke zdroji"],
    "name": "Název ve zdroji", "source": None, "composite": ("Sešit a list", "Kód / řádek")}

MONEY = {"Částka Kč", "Údaj v Kč", "Přijato Kč", "Dohoda Kč", "Odhad Kč", "Hodnota Kč"}
MEANING = {"Význam částky", "Význam ve zdroji"}
BARTER = {"Barter · popis", "Barter Kč", "Stav barteru", "Možný barter", "Zmínka o barteru"}
KIND = {"n": "číslo", "s": "text", "d": "datum", "b": "logická hodnota"}


def norm(value):
    if value is None:
        return ""
    return " ".join(unicodedata.normalize("NFKC", str(value)).casefold().split())


SHEET_KEYS = {}
for _title in SPECS:
    SHEET_KEYS[norm(_title)] = _title
    if _title.isdigit():
        SHEET_KEYS[norm("Ročník " + _title)] = _title


def canon(value):
    """Comparable form. None means empty; zero is not empty."""
    if value is None:
        return None
    if isinstance(value, bool):
        return ("b", str(value))
    if isinstance(value, (int, float, Decimal)):
        try:
            number = Decimal(repr(value)) if isinstance(value, float) else Decimal(value)
            if not number.is_finite():
                return ("s", str(value))
            if number == 0:
                return ("n", "0")
            return ("n", format(number.normalize(), "f"))
        except InvalidOperation:
            return ("s", str(value))
    if isinstance(value, (datetime, date, time)):
        return ("d", value.isoformat())
    text = unicodedata.normalize("NFC", str(value))
    return ("s", text) if text.strip() else None


def show(value):
    c = canon(value)
    if c is None:
        return None
    return c[1]


def category(field):
    if field in MONEY:
        return "Peníze"
    if field in MEANING:
        return "Význam částky"
    if field in BARTER:
        return "Barter"
    return "Ostatní"


# ---------------------------------------------------------------- reading

def load_bytes(path):
    p = Path(path)
    if p.suffix.lower() != ".xlsx" or not p.is_file():
        raise CompareError("vstup musí být existující soubor .xlsx")
    if p.stat().st_size > MAX_BYTES:
        raise CompareError("vstup je příliš velký")
    with p.open("rb") as handle:
        raw = handle.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise CompareError("vstup je příliš velký")
    return raw


def read_cell(cell):
    if cell.data_type == "f":
        value = cell.value if isinstance(cell.value, str) else getattr(cell.value, "text", None)
        return value or "(vzorec bez textového zápisu)", "Vzorec v kontrolovaném poli"
    if cell.data_type == "e":
        return cell.value, "Chyba Excelu v kontrolovaném poli"
    return cell.value, None


def read_sheet(ws, key):
    spec = SPECS[key]
    # The stored used-range dimension can be stale after a third-party save.
    ws.reset_dimensions()
    grid = []
    for row in ws.iter_rows():
        if len(grid) >= MAX_ROWS:
            raise CompareError("list %s je příliš dlouhý" % key)
        if len(row) > MAX_COLUMNS:
            raise CompareError("list %s má příliš mnoho sloupců" % key)
        number = next((c.row for c in row if getattr(c, "row", None)), None)
        if number is None:
            number = grid[-1][0] + 1 if grid else 1
        cells = [read_cell(cell) for cell in row]
        grid.append((number, cells))
    need = {norm(h): h for h in spec["headers"]}
    cols = None
    hi = None
    for i, (_, cells) in enumerate(grid[:HEADER_ROWS]):
        pos = {}
        for j, (value, _f) in enumerate(cells):
            n = norm(value)
            if n:
                pos.setdefault(n, []).append(j)
        if all(h in pos for h in need):
            if any(len(pos[h]) > 1 for h in need):
                raise CompareError("list %s: hlavička se opakuje" % key)
            cols = {need[h]: pos[h][0] for h in need}
            hi = i
            break
    if cols is None:
        raise CompareError("list %s: hlavička nenalezena v prvních %d řádcích" % (key, HEADER_ROWS))
    known = set(cols.values())
    data = grid[hi + 1:]
    width = max(len(cells) for _, cells in grid[hi:])
    unknown = []
    for j in range(width):
        if j in known:
            continue
        filled = sum(1 for _, cells in data if j < len(cells) and canon(cells[j][0]) is not None)
        if filled:
            head = grid[hi][1][j][0] if j < len(grid[hi][1]) else None
            unknown.append({"column": get_column_letter(j + 1), "header": show(head) or "", "filled": filled})
    rows = []
    for number, cells in data:
        vals, issues = {}, {}
        for field, j in cols.items():
            value, issue = cells[j] if j < len(cells) else (None, None)
            vals[field] = value
            if issue:
                issues[field] = issue
        if issues or any(canon(value) is not None for value in vals.values()):
            rows.append({"row": number, "vals": vals, "issues": issues})
    first, last = min(known), max(known)
    return {"rows": rows, "unknown": unknown,
            "header": "řádek %d, sloupce %s–%s" % (grid[hi][0], get_column_letter(first + 1),
                                                  get_column_letter(last + 1))}


def parse_book(raw):
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            if sum(item.file_size for item in archive.infolist()) > MAX_UNPACKED:
                raise CompareError("sešit je po rozbalení příliš velký")
        wb = load_workbook(io.BytesIO(raw), read_only=True, data_only=False, keep_links=False)
    except CompareError:
        raise
    except Exception:
        raise CompareError("sešit nelze přečíst jako XLSX") from None
    sheets, extra = {}, []
    try:
        for ws in wb.worksheets:
            key = SHEET_KEYS.get(norm(ws.title))
            if key and hasattr(ws, "iter_rows"):
                if key in sheets:
                    raise CompareError("list %s se v sešitu opakuje" % key)
                sheets[key] = read_sheet(ws, key)
            elif norm(ws.title) != "přehled":
                extra.append(ws.title)
    except CompareError:
        raise
    except Exception:
        raise CompareError("sešit nelze přečíst") from None
    finally:
        wb.close()
    missing = [k for k in SPECS if k not in sheets]
    if missing:
        raise CompareError("chybí list " + ", ".join(missing))
    return {"sheets": sheets, "extra": extra}


# --------------------------------------------------------------- comparing

def identity(spec, row):
    vals = row["vals"]
    name_field = spec["name"]
    row["name"] = norm(vals[name_field]) if name_field not in row["issues"] else ""
    source_fields = spec["composite"] or (spec["source"],)
    row["source_issue"] = any(field in row["issues"] for field in source_fields)
    parts = tuple(norm(vals[field]) for field in source_fields)
    row["src"] = parts if all(parts) and not row["source_issue"] else ()
    row["haskey"] = bool(row["src"] or (not spec["composite"] and row["name"]))


def src_text(spec, row):
    if row is None:
        return None
    fields = spec["composite"] or (spec["source"],)
    parts = [show(row["vals"][f]) for f in fields]
    return " · ".join(p for p in parts if p) or None


def group(rows, key):
    out = {}
    for r in rows:
        if r[key]:
            out.setdefault(r[key], []).append(r)
    return out


def pair_unchanged(left, right, fields):
    """Cancel exact unchanged rows in a collision without assigning any edits."""
    def fingerprint(row):
        return tuple(canon(row["vals"][field]) for field in fields)

    candidates = defaultdict(deque)
    remaining_right = {row["row"]: row for row in right}
    for row in right:
        if not row["issues"]:
            candidates[fingerprint(row)].append(row)
    pairs, remaining_left = [], []
    for row in left:
        matches = candidates.get(fingerprint(row)) if not row["issues"] else None
        if matches:
            match = matches.popleft()
            pairs.append((row, remaining_right.pop(match["row"])))
        else:
            remaining_left.append(row)
    return pairs, remaining_left, list(remaining_right.values())


def compare_sheet(key, so, sn, out):
    spec = SPECS[key]
    orows, nrows = so["rows"], sn["rows"]
    for r in orows + nrows:
        identity(spec, r)
    start = len(out["manual"])

    def M(reason, detail, o=None, n=None, field=None, before=None, after=None):
        names = [show(row["vals"][spec["name"]]) for row in (o, n) if row is not None]
        out["manual"].append({"sheet": key, "reason": reason, "detail": detail,
                              "name": next((name for name in reversed(names) if name), None),
                              "o_row": o["row"] if o else None, "n_row": n["row"] if n else None,
                              "o_src": src_text(spec, o), "n_src": src_text(spec, n),
                              "field": field, "before": before, "after": after})

    for label, book in (("původní", so), ("nová", sn)):
        for u in book["unknown"]:
            M("Neznámý vyplněný sloupec",
              "%s kopie: sloupec %s, hlavička „%s“, vyplněno buněk: %d. Obsah se neporovnával."
              % (label, u["column"], u["header"], u["filled"]))
    for r in orows:
        if not r["haskey"]:
            M("Vyplněný řádek bez klíče", "Řádek v původní kopii nemá zdroj ani název, nelze ho spárovat.", o=r)
    for r in nrows:
        if not r["haskey"]:
            M("Vyplněný řádek bez klíče", "Řádek v nové kopii nemá zdroj ani název, nelze ho spárovat.", n=r)
    pool_o = [r for r in orows if r["haskey"]]
    pool_n = [r for r in nrows if r["haskey"]]
    pairs, handled = [], set()
    def add_pairs(found):
        pairs.extend(found)
        handled.update(id(row) for pair in found for row in pair)

    by_o, by_n = group(pool_o, "src"), group(pool_n, "src")
    for s in list(by_o) + [k for k in by_n if k not in by_o]:
        a, b = by_o.get(s, []), by_n.get(s, [])
        if len(a) == 1 and len(b) == 1:
            add_pairs([(a[0], b[0])])
        elif spec["composite"] and (len(a) > 1 or len(b) > 1):
            unchanged, a, b = pair_unchanged(a, b, spec["headers"])
            add_pairs(unchanged)
            for r in a:
                M("Duplicitní zdroj", "Složený zdroj se opakuje, řádek nelze jednoznačně spárovat.", o=r)
                handled.add(id(r))
            for r in b:
                M("Duplicitní zdroj", "Složený zdroj se opakuje, řádek nelze jednoznačně spárovat.", n=r)
                handled.add(id(r))
    if not spec["composite"]:
        no, nn = group(pool_o, "name"), group(pool_n, "name")
        for name in dict.fromkeys([*no, *nn]):
            old_group, new_group = no.get(name, []), nn.get(name, [])
            a = [row for row in old_group if id(row) not in handled]
            b = [row for row in new_group if id(row) not in handled]
            duplicate = len(old_group) > 1 or len(new_group) > 1
            if duplicate:
                unchanged, a, b = pair_unchanged(a, b, spec["headers"])
                add_pairs(unchanged)
                detail = "Název se opakuje a zdroj zbylý řádek jednoznačně nerozlišil."
                for r in a:
                    M("Duplicitní název", detail, o=r)
                for r in b:
                    M("Duplicitní název", detail, n=r)
                handled.update(id(row) for row in a + b)
            elif a and b:
                o, n = a[0], b[0]
                f = spec["source"]
                if o["source_issue"] or n["source_issue"]:
                    M("Neověřitelný zdroj", "Zdroj obsahuje vzorec nebo chybu Excelu.",
                      o, n, f, show(o["vals"][f]), show(n["vals"][f]))
                elif o["src"] and n["src"] and o["src"] != n["src"]:
                    M("Rozporný zdroj", "Stejný název má dva různé zdroje. Řádky se nespárovaly.",
                      o, n, f, show(o["vals"][f]), show(n["vals"][f]))
                else:
                    add_pairs([(o, n)])
                handled.update((id(o), id(n)))
    missing = [r for r in pool_o if id(r) not in handled]
    added = [r for r in pool_n if id(r) not in handled]
    cand_o, cand_n = [r for r in missing if r["name"]], [r for r in added if r["name"]]
    if len(cand_o) * len(cand_n) > SIMILAR_LIMIT:
        M("Podobnost názvů nevyhodnocena",
          "Příliš mnoho nespárovaných řádků (%d × %d); podobné názvy zkontroluj ručně." % (len(cand_o), len(cand_n)))
    else:
        for o in cand_o:
            for n in cand_n:
                if difflib.SequenceMatcher(None, o["name"], n["name"]).ratio() >= SIMILAR:
                    M("Podobný název", "Možné přejmenování; řádky se automaticky nespojují.", o=o, n=n,
                      field=spec["name"], before=show(o["vals"][spec["name"]]),
                      after=show(n["vals"][spec["name"]]))
    pairs.sort(key=lambda p: p[0]["row"])
    changes, changed = 0, 0
    for o, n in pairs:
        before_count = changes
        for f in spec["headers"]:
            vo, vn = o["vals"][f], n["vals"][f]
            issue = n["issues"].get(f) or o["issues"].get(f)
            if issue:
                M(issue, "Hodnota vyžaduje ruční ověření.", o, n, f, show(vo), show(vn))
                continue
            co, cn = canon(vo), canon(vn)
            if co == cn:
                continue
            if f == spec["name"] and o["name"] != n["name"]:
                M("Přejmenování", "Řádek je spárován podle zdroje nebo složeného klíče, název se liší.", o, n, f,
                  show(vo), show(vn))
                continue
            b, a = show(vo), show(vn)
            if b is not None and b == a:
                b, a = "%s [%s]" % (b, KIND[co[0]]), "%s [%s]" % (a, KIND[cn[0]])
            out["changes"].append({"sheet": key, "category": category(f), "field": f,
                                   "name": show(n["vals"][spec["name"]]) or show(o["vals"][spec["name"]]),
                                   "o_row": o["row"], "n_row": n["row"],
                                   "o_src": src_text(spec, o), "n_src": src_text(spec, n),
                                   "before": b, "after": a})
            changes += 1
        if changes > before_count:
            changed += 1
    paired_ids = {id(x) for p in pairs for x in p}
    for rows, side in ((orows, "o"), (nrows, "n")):
        for r in rows:
            if id(r) not in paired_ids:
                for f, issue in r["issues"].items():
                    value = show(r["vals"][f])
                    M(issue, "Hodnota v nespárovaném řádku vyžaduje ruční ověření.",
                      o=r if side == "o" else None, n=r if side == "n" else None, field=f,
                      before=value if side == "o" else None, after=value if side == "n" else None)

    def entry(r):
        return {"sheet": key, "row": r["row"], "src": src_text(spec, r),
                "name": show(r["vals"][spec["name"]]),
                "values": [(f, show(r["vals"][f])) for f in spec["headers"] if show(r["vals"][f]) is not None]}
    out["missing"].extend(entry(r) for r in missing)
    out["added"].extend(entry(r) for r in added)
    manual = len(out["manual"]) - start
    return {"sheet": key, "old_rows": len(orows), "new_rows": len(nrows), "paired": len(pairs),
            "added": len(added), "missing": len(missing), "changes": changes, "changed_rows": changed,
            "manual": manual, "old_header": so["header"], "new_header": sn["header"],
            "identical": not (changes or added or missing or manual)}


def compare(raw_old, raw_new):
    old, new = parse_book(raw_old), parse_book(raw_new)
    out = {"changes": [], "added": [], "missing": [], "manual": [], "sheets": []}
    for key in SPECS:
        out["sheets"].append(compare_sheet(key, old["sheets"][key], new["sheets"][key], out))
    for label, book in (("původní", old), ("nová", new)):
        for title in book["extra"]:
            out["manual"].append({"sheet": title, "reason": "Neznámý list",
                                  "detail": "List v %s kopii nebyl porovnán." % label, "o_row": None,
                                  "n_row": None, "o_src": None, "n_src": None, "field": None, "name": None,
                                  "before": None, "after": None})
    out["identical"] = not (out["changes"] or out["added"] or out["missing"] or out["manual"])
    return out


# --------------------------------------------------------------- rendering

CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]")
CSS = ("body{font:15px/1.4 system-ui,sans-serif;margin:1.5rem;color:#111}table{border-collapse:collapse;"
       "margin:.5rem 0 1.5rem;width:100%}th,td{border:1px solid #999;padding:.25rem .5rem;vertical-align:top;"
       "text-align:left;white-space:pre-wrap;overflow-wrap:anywhere}th{background:#eee}.ok{background:#e3f5e3;"
       "padding:.5rem}.warn{background:#fff3cd;padding:.5rem}")


def e(value):
    return html.escape(CONTROL.sub("�", str(value)), quote=True)


def c(value):
    return "<i>(prázdné)</i>" if value is None or value == "" else e(value)


def row_no(value):
    return "—" if value is None else e(value)


def table(headers, rows):
    if not rows:
        return "<p>Žádné.</p>"
    head = "".join("<th>%s</th>" % e(h) for h in headers)
    body = "".join("<tr>" + "".join("<td>%s</td>" % x for x in r) + "</tr>" for r in rows)
    return "<table><thead><tr>%s</tr></thead><tbody>%s</tbody></table>" % (head, body)


def render(result, inputs):
    s = result
    parts = ["<!doctype html><html lang=\"cs\"><head><meta charset=\"utf-8\">"
             "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'\">"
             "<meta name=\"robots\" content=\"noindex\"><title>Partneři: porovnání dvou verzí Excelu</title>"
             "<style>%s</style></head><body>" % CSS,
             "<h1>Partneři: porovnání dvou verzí Excelu</h1><p>Soukromý přehled pro rozhodnutí člověka. "
             "Nic se neimportuje ani nepřepisuje.</p>"]
    if s["identical"]:
        parts.append("<p class=\"ok\"><b>Kopie jsou shodné:</b> nenalezen žádný rozdíl ani výjimka.</p>")
    else:
        parts.append("<p class=\"warn\"><b>Nalezeno k posouzení:</b> změněné buňky %d, přidané řádky %d, chybějící "
                     "v nové kopii %d, ruční kontrola %d.</p>" % (len(s["changes"]), len(s["added"]),
                                                                 len(s["missing"]), len(s["manual"])))
    parts.append("<h2>Vstupy</h2>" + table(
        ["Kopie", "Soubor", "Velikost B", "SHA-256"],
        [[e(i["label"]), e(i["name"]), e(i["size"]), e(i["sha256"])] for i in inputs]))
    if len(inputs) == 2 and inputs[0]["sha256"] == inputs[1]["sha256"]:
        parts.append("<p>Oba vstupní soubory jsou bajtově shodné.</p>")
    parts.append("<h2>Přehled po listech</h2>" + table(
        ["List", "Řádků původní", "Řádků nová", "Spárováno", "Přidáno", "Chybí v nové kopii",
         "Změněných buněk", "Řádků se změnou", "Ruční kontrola", "Hlavička původní", "Hlavička nová", "Výsledek"],
        [[e(x["sheet"]), e(x["old_rows"]), e(x["new_rows"]), e(x["paired"]), e(x["added"]), e(x["missing"]),
          e(x["changes"]), e(x["changed_rows"]), e(x["manual"]), e(x["old_header"]), e(x["new_header"]),
          "shodné" if x["identical"] else "k posouzení"] for x in s["sheets"]]))
    parts.append("<h2>Změněné buňky</h2><p>Peníze, význam částky a barter jsou odděleny. Prázdná hodnota "
                 "se liší od nuly.</p>" + table(
        ["List", "Kategorie", "Firma", "Pole", "Řádek původní", "Řádek nová", "Zdroj původní", "Zdroj nová",
         "Před", "Po"],
        [[e(x["sheet"]), e(x["category"]), c(x["name"]), e(x["field"]), row_no(x["o_row"]), row_no(x["n_row"]),
          c(x["o_src"]), c(x["n_src"]), c(x["before"]), c(x["after"])] for x in s["changes"]]))
    for title, key, label in (("Přidané řádky v nové kopii", "added", "Řádek v nové kopii"),
                              ("Chybějící v nové kopii", "missing", "Řádek v původní kopii")):
        parts.append("<h2>%s</h2>" % title + table(
            ["List", label, "Zdroj", "Neprázdné hodnoty"],
            [[e(x["sheet"]), e(x["row"]), c(x["src"]),
              "<br>".join("%s: %s" % (e(f), e(v)) for f, v in x["values"]) or "<i>(bez hodnot)</i>"]
             for x in s[key]]))
    parts.append("<h2>K ruční kontrole</h2>" + table(
        ["List", "Firma", "Důvod", "Podrobnost", "Řádek původní", "Řádek nová", "Zdroj původní", "Zdroj nová",
         "Pole", "Před", "Po"],
        [[e(x["sheet"]), c(x["name"]), e(x["reason"]), e(x["detail"]), row_no(x["o_row"]), row_no(x["n_row"]),
          c(x["o_src"]), c(x["n_src"]), c(x["field"]) if x["field"] else "—",
          c(x["before"]) if x["field"] else "—", c(x["after"]) if x["field"] else "—"] for x in s["manual"]]))
    parts.append("<h2>Hranice přehledu</h2><ul><li>Přesun celého řádku není změna.</li>"
                 "<li>Zdrojový odkaz je metadata, ne identita v databázi ani důkaz pohybu.</li>"
                 "<li>Podklady jsou důkaz, ne součet plateb; nic se nesčítá a žádná úhrada se nedomýšlí.</li>"
                 "<li>Vzorce se nepřepočítávají. List Přehled se vynechává.</li>"
                 "<li>Podobné názvy jen navrhují ruční kontrolu, nikdy se samy nespojují.</li></ul>"
                 "</body></html>")
    return "".join(parts)


# --------------------------------------------------------------------- CLI

def private_destination(output, inputs):
    dest = Path(output).expanduser().absolute()
    parent = dest.parent.resolve()
    dest = parent / dest.name
    if dest.suffix.lower() != ".html" or os.path.lexists(dest):
        raise CompareError("cíl musí být nový soubor .html")
    if not parent.is_dir():
        raise CompareError("složka cíle neexistuje")
    if any(os.path.lexists(p / ".git") for p in [parent, *parent.parents]):
        raise CompareError("cíl musí ležet mimo repozitář Git")
    a, b = (Path(i).resolve() for i in inputs)
    if a == b:
        raise CompareError("původní a nová kopie musí být dva různé soubory")
    return dest


def main(argv=None):
    parser = argparse.ArgumentParser(description="Soukromé porovnání dvou kopií XLSX s historií Partnerů")
    parser.add_argument("original", type=Path)
    parser.add_argument("updated", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args(argv)
    try:
        dest = private_destination(args.output, (args.original, args.updated))
        raws = [load_bytes(args.original), load_bytes(args.updated)]
        result = compare(*raws)
        inputs = [{"label": label, "name": Path(p).name, "size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
                  for label, p, raw in (("Původní", args.original, raws[0]), ("Nová", args.updated, raws[1]))]
        page = render(result, inputs)
        write_private_report(dest, page)
        print("Porovnáno listů", len(result["sheets"]))
        print("Změněných buněk", len(result["changes"]), "· přidaných", len(result["added"]),
              "· chybějících", len(result["missing"]), "· k ruční kontrole", len(result["manual"]))
    except CompareError as exc:
        parser.exit(1, "Porovnání nedokončeno. Důvod: %s.\n" % exc)
    except OSError:
        parser.exit(1, "Porovnání nedokončeno. Ověř vstupy a nový soukromý cíl mimo Git.\n")
    return 0


def write_private_report(dest, page):
    fd, temporary = tempfile.mkstemp(prefix=".svdt-porovnani-", dir=dest.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write(page)
            handle.flush()
            os.fsync(handle.fileno())
        os.link(temporary, dest)
    finally:
        os.unlink(temporary)


if __name__ == "__main__":
    main()
