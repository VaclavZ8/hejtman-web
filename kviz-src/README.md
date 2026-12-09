# Kvízové stránky a slepá mapa

Statické stránky pro vyhledávače i sdílení. Vygenerované HTML se commituje, GitHub Pages nic nestaví.

- `kvizy.py`: obsah kvízů (otázka, 4 možnosti, index správné, vysvětlení). Otázky jsou psané pro web, **nikdy ne z banky hry**.
- `kraje.json`: zjednodušené hranice krajů z Natural Earth (volné dílo), vyrábí `kraje_svg.py` z `ne_10m_admin_1_states_provinces.geojson`.
- `build.py`: vyrobí `kviz/`, `slepa-mapa/` (rozcestník map), `slepa-mapa/kraje-cr/`, `pro-ucitele/` a `sitemap.xml`.
- `og.cjs`: obrázky pro sdílení 1200×630 do `assets/img/og/` (Playwright). `node kviz-src/og.cjs slepe-mapy` vyrobí jen vyjmenované.

Nový kvíz: přidej položku do `KVIZY` v `kvizy.py`, doplň obrázek do seznamu v `og.cjs` a spusť z kořene repa

```bash
python3 -I kviz-src/build.py
node kviz-src/og.cjs
```

## Horní lišta a patička

Všechny stránky mají stejnou horní lištu (značka, Kvízy, Slepé mapy, Kde to je?, Pro učitele, tlačítko Stáhnout hru)
a stejnou patičku se třemi sloupci odkazů. Obojí je na jednom místě v `build.py`: `NAV` + `top_nav()` a `footer()`.
Ručně psané stránky (úvod, právní stránky, 404, případně `nahlasit-chybu/`) si je berou odtud: `sync_chrome()`
je při každém spuštění `build.py` přepíše na aktuální podobu. Odkaz se tedy mění jen v `build.py`, ne v jednotlivých stránkách.

- Právním stránkám skript nesahá do `<header>` (je v něm řádek o účinnosti). Odkazy lišty vkládá hned za hlavičku
  a do lišty je posadí CSS (`header + .top`). `archiv/` se nemění vůbec, starší znění mají lištu jen se značkou.
- Tlačítko Stáhnout hru vede na počítači na `/#stahnout` (úvodní stránka, oba obchody), na telefonu ho `web.js`
  přepíše rovnou na obchod podle zařízení (zdroj `web-<stránka>-lista`).
- Na telefonu jsou v liště jen Kvízy, Slepé mapy a tlačítko; ostatní odkazy (`class="opt"`) jsou v patičce.
- `nahlasit-chybu/` se do patičky a do `sitemap.xml` přidá samo, jakmile složka v repu existuje.

Chování v prohlížeči: `assets/js/kviz-hra.js` (kvíz), `assets/js/mapa-hra.js` (slepá mapa), `assets/js/web.js`
(obchod podle zařízení, označení zdroje v odkazech do obchodů, sdílení, hodnosti podle výsledku).
Zdroj v App Store začne fungovat po doplnění `APP_STORE_PROVIDER_TOKEN` ve `web.js`.

## Náhled PR na Vercelu

Ostrý web běží z GitHub Pages (větev `main`, doména hejtman.eu). Repozitář je navíc připojený k Vercelu jen kvůli
náhledům: každá větev s PR tam dostane vlastní adresu, kde jde web vyzkoušet před sloučením. `vercel.json` v kořeni
říká vyhledávačům, ať kopii na Vercelu neindexují, a přidává lomítko na konec adres stejně jako GitHub Pages.
