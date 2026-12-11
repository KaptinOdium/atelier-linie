"""Místní testy bez připojení k internetu. Spuštění: python3 test_update_fairs.py"""

from contextlib import redirect_stdout, redirect_stderr
from datetime import date
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import update_fairs as app


TODAY = date(2026, 12, 11)
BASE = dict(id="salone-milano", name="Salone del Mobile", city="Milán",
            country="Itálie", region="Evropa", lat=45.52, lng=9.079,
            start="2027-04-13", end="2027-04-18", zone="Europe/Rome",
            url="https://www.salonemilano.it/en/visitor-information")


class CalendarTest(unittest.TestCase):
    def test_local_date_formats(self):
        cases = [
            ("Maison&amp;Objet Du 14 au 18 janvier 2027", "2027-01-14", "2027-01-18", "maison-objet"),
            ("MELBOURNE EDITION 3-5 June 2027 Melbourne Convention & Exhibition Centre",
             "2027-06-03", "2027-06-05", "design-show-australia"),
            ("ABIMAD 26 – 29 de janeiro 2027", "2027-01-26", "2027-01-29", "abimad"),
            ("29 January to 2 February 2027", "2027-01-29", "2027-02-02", "ambiente"),
            ("29.1. – 2.2.2027", "2027-01-29", "2027-02-02", "ambiente"),
            ("8. &ndash; 11. 4. 2027", "2027-04-08", "2027-04-11", "for-interior"),
            ("13<sup>th</sup> –18th April 2027",
             "2027-04-13", "2027-04-18", "salone-milano"),
            ("Nov. 14-16, 2027", "2027-11-14", "2027-11-16", "icff"),
            ("July 25 – Thursday, July 29, 2027", "2027-07-25", "2027-07-29", "las-vegas-market"),
            ("29 <em>July</em> - 01 August 2027", "2027-07-29", "2027-08-01", "decorex-joburg"),
            ("中国国际家具展览会 2027.9.8-11 上海 2027.9.7-10", "2027-09-08", "2027-09-11", "furniture-china"),
            ("1 – 4 March 2027 Upcoming Events 1 - 3 March 2027", "2027-03-01", "2027-03-04", "miff"),
        ]
        for html, start, end, event in cases:
            with self.subTest(event=event):
                row = dict(id=event, start=start, end=end)
                a, b = app.select_dates(row, html, TODAY)
                self.assertEqual((a.isoformat(), b.isoformat()), (start, end))

    def test_ambiguous_or_unsupported_is_not_guessed(self):
        for text in ("13-18 April", "12–15 April 2027, 13–18 April 2027",
                     "10-13 September 2027", "31–35 April 2027",
                     "<script>13-18 April 2027</script>", "13–18 April 2026"):
            with self.subTest(text=text), self.assertRaises(ValueError):
                app.select_dates(BASE, text, TODAY)

    def test_edition_guards(self):
        for key, data in (
            ("design-show-australia", "Sydney edition 3-5 June 2027 Sydney Convention Centre"),
            ("design-show-australia", "Melbourne edition 3-5 June 2027 Sydney Convention Centre"),
            ("maison-objet", "Maison&Objet Du 9 au 13 septembre 2027"),
            ("maison-objet", "Autre salon Du 14 au 18 janvier 2027"),
        ):
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.assertEqual(list(app.spans(data, key)), [])
                app.select_dates(dict(BASE, id=key), data, TODAY)

    def test_new_edition_and_previous_edition(self):
        html = "13–18 April 2027. 11–16 April 2028."
        self.assertEqual(app.select_dates(BASE, html, TODAY)[0], date(2027, 4, 13))
        self.assertEqual(app.select_dates(BASE, html, date(2027, 4, 18))[0], date(2027, 4, 13))
        self.assertEqual(app.select_dates(BASE, html, date(2027, 4, 19))[0], date(2028, 4, 11))

    def test_failed_source_retains_cached_dates(self):
        last = dict(BASE, start="2027-04-14", end="2027-04-19")
        with patch.object(app, "local_day", return_value=TODAY), patch.object(app, "fetch", side_effect=OSError("offline")):
            updated, issue = app.update(BASE, last)
        self.assertEqual(issue, "offline")
        self.assertEqual(updated, last)

    def test_invalid_host_is_blocked_before_network(self):
        with patch.object(app, "download") as download, self.assertRaises(ValueError):
            app.fetch(dict(BASE, url="https://example.org/"))
        download.assert_not_called()

    def test_web_folder(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(app, "local_day", return_value=TODAY), \
                patch.object(app.sys, "argv", ["update_fairs.py", temp]), redirect_stderr(StringIO()), \
                redirect_stdout(StringIO()):
            folder = Path(temp)
            gone = dict(BASE, id="gone", start="2026-01-01", end="2026-01-02")
            manual = dict(BASE, id="manual")
            catalog = "window.FAIR_CATALOG = " + json.dumps([BASE, gone, manual]) + ";"
            (folder / "fairs-data.js").write_text(catalog, encoding="utf-8")
            target = folder / "fairs.json"
            with patch.object(app, "fetch", return_value="14–19 April 2027"):
                app.main()
            self.assertEqual(len(app.read_catalog(target)), 2)
            self.assertEqual(app.read_catalog(target)[1]["start"], "2027-04-14")
            previous = target.read_bytes()
            with patch.object(app, "fetch", side_effect=OSError("offline")), self.assertRaises(SystemExit):
                app.main()
            self.assertEqual(target.read_bytes(), previous)


if __name__ == "__main__":
    unittest.main()
