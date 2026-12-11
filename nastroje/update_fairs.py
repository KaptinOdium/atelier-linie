#!/usr/bin/env python3
"""Aktualizace termínů pořadatelů a pařížské obchodní komory. Vyžaduje Python 3.9+."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import sys
import tempfile
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlparse
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.robotparser import RobotFileParser
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


# Odkaz návštěvníka může mířit na jinou stránku než veřejný kalendář.
DATE_PAGES = {
    "maison-objet": "https://www.cci-paris-idf.fr/evenements-salons/salons-foires-paris-ile-de-france/maisonobjet",
    "design-show-australia": "https://nationalmedia.com.au/event/design-show-australia/",
}
# Pouze známé zdroje. Obsah souboru s daty se nikdy nespouští.
SOURCES = {
    "maison-objet": "www.cci-paris-idf.fr",
    "design-show-australia": "nationalmedia.com.au",
    "ids-toronto": "interiordesignshow.com",
    "abimad": "www.abimad.com.br",
    "ambiente": "ambiente.messefrankfurt.com",
    "stockholm-furniture": "stockholmfurniturefair.se",
    "seoul-living": "livingdesignfair.co.kr",
    "miff": "miff.com.my",
    "for-interior": "forinterior.cz",
    "salone-milano": "www.salonemilano.it",
    "index-dubai": "www.indexexhibition.com",
    "decorex-cape-town": "www.decorex.co.za",
    "3daysofdesign": "www.3daysofdesign.dk",
    "neocon": "neocon.com",
    "interior-lifestyle": "interiorlifestyle-tokyo.jp.messefrankfurt.com",
    "las-vegas-market": "www.lasvegasmarket.com",
    "decorex-joburg": "www.decorex.co.za",
    "furniture-china": "expo.furniture-china.cn",
    "decorex-london": "www.decorex.com",
    "icff": "icff.com",
}
AGENT = "StudioFairCalendar"
LIMIT = 4_000_000


class SameHost(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        target = urlparse(newurl)
        if target.scheme != "https" or target.netloc != urlparse(req.full_url).netloc:
            raise ValueError("přesměrování mimo doménu pořadatele")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(url):
    req = Request(url, headers={"User-Agent": AGENT + "/1.0", "Accept": "text/html, text/plain"})
    with build_opener(SameHost()).open(req, timeout=16) as response:
        data = response.read(LIMIT + 1)
        if len(data) > LIMIT:
            raise ValueError("stránka je příliš velká")
        return data.decode(response.headers.get_content_charset() or "utf-8", "replace")


def fetch(row):
    url = DATE_PAGES.get(row["id"], row["url"])
    address = urlparse(url)
    if address.scheme != "https" or address.netloc != SOURCES[row["id"]]:
        raise ValueError("doména neodpovídá seznamu zdrojů")
    try:
        rules = RobotFileParser()
        rules.parse(download(urljoin(url, "/robots.txt")).splitlines())
        if not rules.can_fetch(AGENT, url):
            raise ValueError("pravidla webu nepovolují načtení")
    except HTTPError as exc:
        if exc.code not in (404, 410):
            raise
    return download(url)


class VisibleText(HTMLParser):
    """Vynechá i archivní metadata, jež na některých webech uvádějí staré ročníky."""
    def __init__(self):
        super().__init__()
        self.skip = None
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if not self.skip and tag in ("style", "script", "svg", "template", "noscript"):
            self.skip = tag

    def handle_endtag(self, tag):
        if self.skip == tag:
            self.skip = None

    def handle_data(self, text):
        if not self.skip:
            self.parts.append(text)


MONTH = {v: i for i, v in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split(), 1)}
MONTH.update({"fev": 2, "abr": 4, "mai": 5, "ago": 8, "set": 9, "out": 10, "dez": 12})
M = r"(?:jan|feb|fev|mar|apr|abr|may|mai|jun|jul|aug|ago|sep|set|oct|out|nov|dec|dez)[a-z]*\.?"
D = r"(\d{1,2})(?:st|nd|rd|th)?"
Y = r"(20\d{2})(?!\d)"
SEP = r"\s*(?:-|to|a)\s*"
# 13–18 April 2027, 29 July – 1 August 2027, 26–29 de janeiro 2027
DAY_FIRST = re.compile(
    rf"(?<!\d){D}(?:\s+({M}))?{SEP}{D}\s+(?:de )?({M}),?\s+(?:de )?{Y}"
)
# November 14–16, 2027, July 25 – Thursday, July 29, 2027
MONTH_FIRST = re.compile(
    rf"\b({M})\s+{D}{SEP}(?:[a-z]+day,\s+)?(?:({M})\s+)?{D},?\s+{Y}"
)
NUMERIC = re.compile(rf"(?<!\d)(\d{{1,2}})\.\s*(?:(\d{{1,2}})\.)?{SEP}(\d{{1,2}})\.\s*(\d{{1,2}})\.\s*{Y}")
CHINESE = re.compile(rf"中国国际家具展览会\s*{Y}\.(\d{{1,2}})\.(\d{{1,2}}){SEP}(\d{{1,2}})")


def spans(html, event_id):
    parser = VisibleText()
    parser.feed(html)
    parser.close()
    text = " ".join(" ".join(parser.parts).lower().split())
    text = re.sub("[‐‑‒–—−]", "-", text)
    text = re.sub(r"(?<=\d) (st|nd|rd|th)\b", r"\1", text)
    if event_id == "maison-objet":
        # Pařížská obchodní komora uvádí i podzimní akce. Sledujeme lednovou edici.
        for a, b, y in re.findall(rf"maison\s*&\s*objet(?: premier)? du {D} au {D} janvier {Y}", text):
            yield y, 1, a, 1, b
        return
    if event_id == "design-show-australia":
        # Sydney a Melbourne se střídají. Termín jiného města nesmí změnit tuto značku.
        for a, b, m, y in re.findall(rf"melbourne edition {D}{SEP}{D} ({M}) {Y} melbourne convention", text):
            yield y, MONTH[m[:3]], a, MONTH[m[:3]], b
        return
    if event_id == "miff":
        # V programu pod hlavní pozvánkou jsou i kratší doprovodné akce.
        text = text.partition("upcoming events")[0]
    if event_id == "furniture-china":
        # Stejná stránka uvádí i souběžný festival s jinými daty.
        for y, m, a, b in CHINESE.findall(text):
            yield y, m, a, m, b
        return
    for a, m, b, n, y in DAY_FIRST.findall(text):
        yield y, MONTH[(m or n)[:3]], a, MONTH[n[:3]], b
    for m, a, n, b, y in MONTH_FIRST.findall(text):
        yield y, MONTH[m[:3]], a, MONTH[(n or m)[:3]], b
    for a, m, b, n, y in NUMERIC.findall(text):
        yield y, m or n, a, n, b


def select_dates(row, html, today):
    """Pouze výslovně uvedené datum se začátkem, koncem i rokem."""
    reference = date.fromisoformat(row["start"])
    duration = date.fromisoformat(row["end"]) - reference
    options = set()
    for y, m, a, n, b in spans(html, row["id"]):
        try:
            start = date(int(y), int(m), int(a))
            end = date(int(y), int(n), int(b))
        except ValueError:
            continue
        # Zvlášť rozlišujeme zimní a letní ročníky i dvě místa na stejném webu.
        if end < today or start < today - timedelta(days=15) or start > today + timedelta(days=730):
            continue
        if not 1 <= (end - start).days <= 14 or abs((end - start - duration).days) > 2:
            continue
        distance = abs((start.replace(year=2000) - reference.replace(year=2000)).days)
        if min(distance, 366 - distance) <= 35:
            options.add((start, end))
    if not options:
        raise ValueError("nenalezen jednoznačný aktuální termín")
    first = min(options)
    if sum(s.year == first[0].year for s, _ in options) != 1:
        raise ValueError("několik různých termínů pro tentýž ročník")
    return first


def read_catalog(path):
    raw = path.read_text(encoding="utf-8-sig")
    raw = re.sub(r"^\s*window\.FAIR_CATALOG\s*=\s*", "", raw).strip().rstrip(";")
    data = json.loads(raw)
    if not isinstance(data, list) or not data:
        raise ValueError("prázdný katalog")
    ids = set()
    required = "id name city country region lat lng start end url zone".split()
    for row in data:
        if not isinstance(row, dict) or not all(k in row for k in required) or row["id"] in ids:
            raise ValueError("chybějící pole nebo duplicitní identifikátor")
        if date.fromisoformat(row["start"]) > date.fromisoformat(row["end"]):
            raise ValueError("neplatné datum")
        ids.add(row["id"])
    return data


def local_day(zone):
    try:
        return datetime.now(ZoneInfo(zone)).date()
    except ZoneInfoNotFoundError:
        # Windows bez databáze IANA. Přesný konec ještě ověřuje prohlížeč.
        return (datetime.now(timezone.utc) - timedelta(hours=12)).date()


def update(row, previous):
    today = local_day(row["zone"])
    current = row.copy()
    if previous and previous["url"] == row["url"] and previous["end"] >= today.isoformat():
        current.update(start=previous["start"], end=previous["end"])
    if row["id"] not in SOURCES:
        return current, "ruční termín"
    try:
        start, end = select_dates(row, fetch(row), today)
        # Nikdy nepřeskočit dosud neproběhlý ročník kvůli později vypsanému datu.
        if current["end"] >= today.isoformat() and start.year > int(current["start"][:4]):
            return current, "zdroj uvádí až další ročník"
        current.update(start=start.isoformat(), end=end.isoformat())
        return current, None
    except (OSError, URLError, HTTPException, ValueError, LookupError) as exc:
        return current, str(exc)


def save(path, records):
    # Celý výstup se nahradí najednou, i když čtenář otevře web během zápisu.
    temp = None
    try:
        with tempfile.NamedTemporaryFile("w", dir=path.parent, encoding="utf-8", delete=False) as f:
            temp = Path(f.name)
            json.dump(records, f, ensure_ascii=False, indent=2)
            f.write("\n")
        os.chmod(temp, 0o644)
        os.replace(temp, path)
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="složka webu se souborem fairs-data.js")
    parser.add_argument("--catalog", type=Path, help="jiné umístění katalogu (JS nebo JSON)")
    parser.add_argument("--check", action="store_true", help="ověřit zdroje, nezapisovat soubor")
    args = parser.parse_args()
    rows = read_catalog(args.catalog or args.folder / "fairs-data.js")
    output = args.folder / "fairs.json"
    past = {}
    if output.exists():
        try:
            past = {r["id"]: r for r in read_catalog(output)}
        except (ValueError, TypeError):
            print("Předchozí soubor nelze číst, používám základní katalog.", file=sys.stderr)
    completed = []
    verified = 0
    with ThreadPoolExecutor(max_workers=3) as pool:
        for record, warning in pool.map(lambda r: update(r, past.get(r["id"])), rows):
            if warning is None:
                verified += 1
            if record["end"] >= local_day(record["zone"]).isoformat():
                completed.append(record)
            print(record["name"], record["start"], record["end"], warning or "ověřeno",
                  file=sys.stderr if warning else sys.stdout)
    if not verified or not completed:
        sys.exit("Žádný web nepotvrdil aktuální termín. Původní soubor zůstává zachován.")
    completed.sort(key=lambda r: (r["start"], r["id"]))
    if not args.check:
        save(output, completed)
    print(f"Ověřeno ve zdrojích {verified}/{len(rows)}. Aktuálních akcí {len(completed)}.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, TypeError, OSError) as error:
        sys.exit(f"Aktualizace selhala. {error}")
