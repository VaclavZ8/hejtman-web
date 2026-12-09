# Denní hry na webu

Stránky `/kde-to-je/`, `/kviz-tydne/`, `/slepa-mapa/evropa/` a `/slepa-mapa/reky-cr/` se generují. Ručně je neupravuj.

**Od 9. 12. 2026 je z denních her zapnutá jen fotohádanka Kde to je?** Denní mapa, Erb dne, Ze vzduchu a rozcestník
`/denni-hry/` se čtyřbojem jsou vypnuté: kód i data zůstaly, stránky, malby a obrázky pro sdílení se smazaly.
Zapínají se seznamem `AKTIVNI` v `build.py` (rozcestník se vyrábí od dvou her). Při návratu hry je potřeba vrátit i její
malbu do `assets/img/denni/`, řádky v `kviz-src/og.cjs` a `assets/js/denni-hub.js` (z historie Gitu) a doplnit odkazy
v `kviz-src/build.py` (`NAV`, `footer()`, sitemap). Popis výzvy, čtyřboje a čtyř her níž platí pro zapnuté hry.

## Postup

1. Uprav `seznam.json`: místa (`mapa`, `foto`, `vzduch`) jako `[zobrazený název, titulek článku na cs.wikipedii]`,
   znaky (`erb`) jako titulky článků měst. Kvíz týdne je v `kviz_tydne.py`. Nové týdny přidávej na konec.
2. `python3 -I tools-src/denni/zjisti.py` doplní do `data.json` souřadnice, obrázky, autory a licence.
   Čte jen to, co v `data.json` chybí. S `--znovu` načte autory a licence všech souborů znovu.
3. `python3 -I tools-src/denni/build.py` vyrobí stránky a vypíše, co vynechal a proč
   (bez souřadnic, bez obrázku, nevolná licence, neznámý autor).
4. `python3 -I kviz-src/build.py` přegeneruje rozcestník kvízů a `sitemap.xml`.
5. `node kviz-src/og.cjs` vyrobí obrázky pro sdílení (jen když přibude stránka) a 28 náhledů výzev.

## Jak to funguje

- Den č. 1 je `START` v `build.py` a den se počítá podle českého času. Pořadí je zamíchané na 364 dní dopředu.
  Totéž místo nepadne ve dvou hrách na stejný den ani na den vedle sebe.
- Fotky a znaky se načítají z Wikimedia Commons (hotlink je povolený). Autor a licence jsou u každého obrázku.
  Do hry jdou jen volné licence (CC BY, CC BY-SA, CC0, volné dílo, FAL).
- Letecké snímky jdou přímo z WMS ČÚZK (Ortofoto ČR, otevřená data pod CC BY 4.0, vrstva 0, EPSG:3857).
- Výsledky, série a statistiky jsou jen v localStorage prohlížeče. Nic se neodesílá.
- Mapové podklady jsou z Natural Earth (volné dílo). `geo.json` vyrábí `geo_prep.py` ze stažených shapefilů.
- Ruční opravy jsou v `build.py`: `KRAJ_FIX` (místa těsně u hranice krajů, kde zjednodušená mapa určí kraj špatně),
  `AUTHOR_FIX` a `clean_author` (úklid popisků autorů z Commons) a `IN_TOWN` (kdy poslední nápověda řekne
  „je to přímo ve městě“ místo nejbližšího města). Po přidání míst si výpis nápověd a autorů zkontroluj.
- U fotek vybírej článek, jehož hlavní obrázek místo opravdu ukazuje. Název souboru to většinou prozradí
  (například „pohled z hradu“ ukazuje okolí, ne hrad).
- Na telefonu se značky na mapě kreslí v pixelech obrazovky (`draw` v `denni.js`), výpis tipů se během hry schová
  a slepá mapa Evropy se dá přiblížit (`klik-mapa.js`). Po úpravách vždy zkus hru i v šířce 390 px.

## Výzva, oblouk a čtyřboj

- **Oblouk na mapě:** po špatném tipu se nakreslí osmina kruhu ve vzdálenosti tipu a v oznámeném směru. Hledané místo
  leží vždy na něm. Poslední oblouk je výrazný, starší zeslábnou. Hra je tím lehčí (většina lidí dohraje do čtyř pokusů);
  kdyby to bylo moc, stačí v `draw()` v `denni.js` oblouky vypnout.
- **Výzva:** sdílený odkaz je `/<hra>/vyzva/<výsledek>/?v=<den>.<barvy tipů>` (barvy 1 zelená až 4 červená).
  Stránky `/vyzva/1…6,x/` vyrábí `vyzva_pages()`; mají jen vlastní náhled (obrázek s pečetí) a přesměrují do hry.
  Hra z `?v=` ukáže „Máš výzvu“ a po dohrání verdikt souboje. Odkaz nenese jméno, souřadnice ani odpověď.
  Výzva se pamatuje v `hejtman:<hra>:vyzva-<den>`. Vlastní odkaz (stejné barvy) výzvu nespustí.
- **Denní čtyřboj:** čtyři hry dohromady, trefa napoprvé 6 bodů, každý další pokus o bod míň, nejvýš 24.
  Stav a sdílení jsou na `/denni-hry/` (`assets/js/denni-hub.js`), konec každé hry nabídne zbývající hry.
- **Konec hry:** pečeť s číslem pokusu, výzva jako hlavní tlačítko, série s řádkem týdne, čtyřboj, odpočet,
  aplikace, statistiky rozbalovací. Kdo už hrál (`body.d-back`), nemá na telefonu úvodní odstavec.

## Malby

Malby her a kvízů jsou v `assets/img/denni/` (`<hra>.webp` 1600 × 900, `<hra>-k.webp` 640 × 360 na kartu čtyřboje).
Pocházejí ze sady ilustrací v repu hejtman (`assets/illustrations-2026-12-08`). Parametr `hdr` ve funkci `head()`
dá `<body class="art">` s proměnnou `--art`: malba stojí v kartě u nadpisu (`<div class="intro">`), na telefonu
jako pruh nad nadpisem a od 760 px vpravo vedle něj, a rozpouští se do pergamenu. Platí to pro hry, slepé mapy,
kvízy i Kvíz týdne. Horní lišta je všude stejná a čistá (popis v `kviz-src/README.md`). Při tisku se malba netiskne.
Svislý výřez malby jde u stránky upravit parametrem `hdr_y` (např. `"58%"`), když námět neleží uprostřed.
Obrázky pro sdílení je berou podle mapy `ART` v `kviz-src/og.cjs`.

Karty rozcestníků dělá `card()` v `kviz-src/build.py`: stránka, která je v mapě `CARD_ART`, má na kartě malbu
(`<hra>-k.webp`). Seznam `cards pic` má malbu nahoře a na telefonu vlevo jako řádek, `rows` je řádek vždy,
`li.wide` je karta přes celou šířku. Počet sloupců určují `duo`, `trio` a `quad`. Úvodní stránka (`index.html`)
se negeneruje, karty „Vyzkoušej si to“ jsou v ní zapsané ručně. Nová stránka s malbou: obrázek 1600 × 900
a 640 × 360 do `assets/img/denni/`, záznam do `CARD_ART`, `hdr=` u stránky a záznam do `ART` v `og.cjs`.
