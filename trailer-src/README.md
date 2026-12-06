# Animace ze hry (three.js)

Úvodní stránka ukazuje 24 s dlouhou animaci: tři rody dobývají kraje, otázky rozhodují o útocích, rod Ty stoupá ve hodnostech a vítěz získá korunu. V telefonu běží skutečné snímky obrazovky ze hry.
Obrysy krajů jsou ze hry (`mapdata.js`, z `czRegionPaths.ts`), barvy z `src/theme/tokens.ts`.

- `trailer.js` je celý scénář. Film je čistá funkce času, `render(t)` vykreslí snímek `t` (0–24 s). Stejné volání používá přehrávač i záznam.
- `../assets/js/trailer.js` je sbalená a zmenšená verze (zhruba 170 kB po komprimaci). Stránka ji stáhne až ve chvíli, kdy je animace vidět.
- Hotové zdrojové soubory jsou jen tady, web zůstává bez buildu.

## Úprava a sbalení

```
cd trailer-src
npm install
npm run build
```

Časy událostí (útoky, kamera, titulky, snímky v telefonu `SHOTS`) jsou nahoře v `trailer.js`.

## Snímky obrazovky v telefonu

`assets/img/trailer/*.webp` (560 px na šířku) jsou skutečné obrazovky webové verze hry z lokálního backendu a simulace soutěže
(`/mnt/project-files/screenshoty/zdroje/`, postup v `POSTUP.md`). Při změně vzhledu hry je nasnímej znovu a nahraď stejnojmenné soubory.
Na snímku s výsledkem je přemalovaný řádek o hradech (dlouhá hra zatím není v základu).

## Záznam do mp4 (TikTok, Reels, obchody)

Web musí běžet lokálně (`python3 -m http.server 8123` v kořeni repa) a je potřeba Playwright a ffmpeg:

```
node trailer-src/zaznam.cjs 1280x720  hejtman-16x9.mp4
node trailer-src/zaznam.cjs 1080x1920 hejtman-9x16.mp4
```

Obrázek `assets/img/trailer-poster.jpg` je snímek v čase 22,8 s (ukáže se před načtením a bez WebGL).
