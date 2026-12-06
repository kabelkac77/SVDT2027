"""Offline review of normalized SVDT evidence. No database, network or import."""
import argparse
import csv
import hashlib
import io
import json
import os
from collections import Counter, defaultdict
from pathlib import Path
import re
from uuid import UUID

FIELDS = "source event year organization_id name category kind amount_czk description verified".split()
KINDS = {"received", "refund", "estimate", "agreed", "invoice", "barter", "unknown"}


def minor(value):
    if not value:
        return None
    if not re.fullmatch(r"(?:[0-9]+|[0-9]{1,3}(?:[ \u00a0\u202f][0-9]{3})+)(?:[,.][0-9]{1,2})?", value):
        raise ValueError("amount")
    whole, _, fraction = "".join(value.split()).replace(",", ".").partition(".")
    return int(whole) * 100 + int(fraction.ljust(2, "0"))


def review(raw):
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""), delimiter=";")
    if reader.fieldnames != FIELDS:
        raise ValueError("header")
    rows = []
    sources, groups, aliases = defaultdict(list), defaultdict(list), defaultdict(set)
    for row in reader:
        if None in row or None in row.values():
            raise ValueError("columns")
        item = {key: value.strip() for key, value in row.items()}
        flags = item["check"] = []
        item["line"] = reader.line_num
        if not item["source"]:
            flags.append("missing_source")
        else:
            sources[item["source"]].append(item)
        if item["event"] != "SVDT" or not re.fullmatch(r"20[0-9]{2}", item["year"]):
            flags.append("event_or_year")
        try:
            org = str(UUID(item["organization_id"]))
            item["organization_id"] = org
            groups[(org, item["year"])].append(item)
            aliases[" ".join(item["name"].casefold().split())].add(org)
        except ValueError:
            flags.append("match_identity_manually")
        if not item["name"]:
            flags.append("missing_name")
        if item["verified"] != "yes":
            flags.append("unverified")
        if item["kind"] not in KINDS - {"unknown"}:
            flags.append("unknown_kind")
        if item["kind"] == "barter" and not item["description"]:
            flags.append("describe_barter")
        try:
            amount = minor(item["amount_czk"])
            item["amount_minor"] = None if amount is None else str(amount)
            if amount is None and item["kind"] != "barter":
                flags.append("unknown_amount")
        except ValueError:
            item["amount_minor"] = None
            flags.append("invalid_amount")
        rows.append(item)
    for index, reason in [(sources, "duplicate_source"), (groups, "check_overlap")]:
        for matches in index.values():
            if len(matches) > 1:
                for item in matches:
                    item["check"].append(reason)
    for item in rows:
        if len(aliases[" ".join(item["name"].casefold().split())]) > 1:
            item["check"].append("same_name_different_ids")
    return {"mode": "review_only", "sha256": hashlib.sha256(raw).hexdigest(),
            "counts": dict(Counter(flag for item in rows for flag in item["check"])), "rows": rows}


def main():
    parser = argparse.ArgumentParser(description="Soukromá kontrola podkladů bez importu")
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    try:
        dest = args.output.resolve()
        if dest.suffix != ".json" or any((p / ".git").exists() for p in dest.parents):
            raise ValueError("private destination")
        result = review(args.source.read_bytes())
        content = json.dumps(result, ensure_ascii=False, indent=2)
        with os.fdopen(os.open(dest, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf8") as out:
            out.write(content)
        print("Zkontrolováno řádků", len(result["rows"]))
        print("K ruční kontrole", sum(bool(r["check"]) for r in result["rows"]))
    except (ValueError, OSError, csv.Error):
        parser.exit(1, "Kontrola nedokončena. Ověř formát a nový soukromý cíl mimo Git.\n")


if __name__ == "__main__":
    main()
