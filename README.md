# Ateliér Linie

![Vila v Troji – obývací pokoj s betonovým krbem a výhledem do zahrady](podklady/obrazky/troja.webp)

Česká šablona pro architekty a designéry s obrazovým portfoliem, ceníkem, kontakty a interaktivní mapou světových veletrhů designu. Vzhled i obsah upravíte přímo v prohlížeči, bez instalace.

## První úprava

1. Na GitHubu zvolte **Code → Download ZIP**, archiv rozbalte a v prohlížeči otevřete `sablona.html`.
2. Vpravo nahoře klikněte na ikonu dvou posuvníků **Upravit šablonu** a vyberte část webu.
3. Na kartě **Vzhled** nastavte rozvržení, písmo a barvy. Na kartě **Obsah** nahraďte ukázkové projekty, fotografie, ceny a kontakty vlastními údaji.

| Tlačítko | Co získáte |
| --- | --- |
| **Uložit kopii** | `sablona.html` s úpravami a editorem. Kopii si uschovejte pro další práci. |
| **Stáhnout web** | `index.html` pro návštěvníky s vloženými obrázky, písmem a mapou, bez editoru. |

Prohlížeč ukládá změny místně. Původní soubor na disku se automaticky nepřepíše. Další tipy najdete v [návodu k šabloně](START.txt).

## Vlastní hosting

Nahraďte ukázkový `web/index.html` svým exportem. Na statický hosting nahrajte **pouze obsah složky [web](web/)**. Pokud chcete zachovat stávající stránky, použijte samostatnou podsložku, například `/studio/`. Při dalších úpravách stačí nahrát nový `index.html`.

## Mapa veletrhů

Mapa načítá [kalendář](web/fairs.json) a automaticky skrývá skončené akce podle místního data v místě konání. Při otevření z disku nebo nedostupnosti kalendáře se použijí termíny uložené v HTML.

Pro aktualizaci termínů 20 sledovaných veletrhů spusťte z kořene repozitáře příkaz `python3 nastroje/update_fairs.py web` s Pythonem 3.9 nebo novějším. Na statický hosting pak přeneste aktualizovaný `web/fairs.json`. Pravidelnou kontrolu můžete nastavit podle [návodu k plánovači](nastroje/VELETRHY.txt). Nové akce, změny místa a zrušené ročníky vyžadují ruční kontrolu.

## Úpravy zdrojového kódu

Zdrojové soubory najdete v [src](src/). Po úpravách spusťte z kořene repozitáře `node tools/build.cjs` s Node.js 18 nebo novějším. Před sestavením si vlastní exporty zazálohujte.

Ateliér Linie a ukázkové projekty jsou fiktivní. [Ilustrační snímky](podklady/obrazky/) vznikly pomocí generativní AI. Mapa využívá data [Natural Earth](https://www.naturalearthdata.com/). Písma [DM Sans](podklady/OFL.txt) a [Instrument Serif](podklady/OFL-Instrument-Serif.txt) se šíří pod licencí SIL Open Font License 1.1.
