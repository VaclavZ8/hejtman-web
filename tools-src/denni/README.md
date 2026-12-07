# Denní hry na webu

Stránky `/denni-hry/`, `/denni-mapa/`, `/kde-to-je/`, `/erb-dne/`, `/ze-vzduchu/`, `/kviz-tydne/`,
`/slepa-mapa/evropa/` a `/slepa-mapa/reky-cr/` se generují. Ručně je neupravuj.

## Postup

1. Uprav `seznam.json`: místa (`mapa`, `foto`, `vzduch`) jako `[zobrazený název, titulek článku na cs.wikipedii]`,
   znaky (`erb`) jako titulky článků měst. Kvíz týdne je v `kviz_tydne.py`. Nové týdny přidávej na konec.
2. `python3 -I tools-src/denni/zjisti.py` doplní do `data.json` souřadnice, obrázky, autory a licence.
   Čte jen to, co v `data.json` chybí. S `--znovu` načte autory a licence všech souborů znovu.
3. `python3 -I tools-src/denni/build.py` vyrobí stránky a vypíše, co vynechal a proč
   (bez souřadnic, bez obrázku, nevolná licence, neznámý autor).
4. `python3 -I kviz-src/build.py` přegeneruje rozcestník kvízů a `sitemap.xml`.
5. `node kviz-src/og.cjs` vyrobí obrázky pro sdílení (jen když přibude stránka).

## Jak to funguje

- Den č. 1 je `START` v `build.py` a den se počítá podle českého času. Pořadí je zamíchané na 364 dní dopředu.
  Totéž místo nepadne ve dvou hrách na stejný den ani na den vedle sebe.
- Fotky a znaky se načítají z Wikimedia Commons (hotlink je povolený). Autor a licence jsou u každého obrázku.
  Do hry jdou jen volné licence (CC BY, CC BY-SA, CC0, volné dílo, FAL).
- Letecké snímky jdou přímo z WMS ČÚZK (Ortofoto ČR, otevřená data pod CC BY 4.0, vrstva 0, EPSG:3857).
- Výsledky, série a statistiky jsou jen v localStorage prohlížeče. Nic se neodesílá.
- Mapové podklady jsou z Natural Earth (volné dílo). `geo.json` vyrábí `geo_prep.py` ze stažených shapefilů.
