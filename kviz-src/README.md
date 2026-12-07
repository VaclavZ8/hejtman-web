# Kvízové stránky a slepá mapa

Statické stránky pro vyhledávače i sdílení. Vygenerované HTML se commituje, GitHub Pages nic nestaví.

- `kvizy.py`: obsah kvízů (otázka, 4 možnosti, index správné, vysvětlení). Otázky jsou psané pro web, **nikdy ne z banky hry**.
- `kraje.json`: zjednodušené hranice krajů z Natural Earth (volné dílo), vyrábí `kraje_svg.py` z `ne_10m_admin_1_states_provinces.geojson`.
- `build.py`: vyrobí `kviz/`, `slepa-mapa/kraje-cr/`, `pro-ucitele/` a `sitemap.xml`.
- `og.cjs`: obrázky pro sdílení 1200×630 do `assets/img/og/` (Playwright).

Nový kvíz: přidej položku do `KVIZY` v `kvizy.py`, doplň obrázek do seznamu v `og.cjs` a spusť z kořene repa

```bash
python3 -I kviz-src/build.py
node kviz-src/og.cjs
```

Chování v prohlížeči: `assets/js/kviz-hra.js` (kvíz), `assets/js/mapa-hra.js` (slepá mapa), `assets/js/web.js`
(obchod podle zařízení, označení zdroje v odkazech do obchodů, sdílení, hodnosti podle výsledku).
Zdroj v App Store začne fungovat po doplnění `APP_STORE_PROVIDER_TOKEN` ve `web.js`.
