# Krátké video pro TikTok / Reels / Shorts

Svislé video 1080×1920, 30 snímků/s, 26 s: háček, tři kvízové otázky s odpočtem, odhalení správné odpovědi,
závěr „Napiš to do komentářů“. Stránka `kviz.html` je čistá funkce času (`render(t)`), takže záznam je přesný.
Stránka se z webu neodkazuje a má `noindex`.

## Přegenerování

```bash
python3 -m http.server 8123 &                       # z kořene repa
NODE_PATH=/opt/node22/lib/node_modules node social-src/zaznam.cjs /tmp/kviz-bez-zvuku.mp4 /tmp/kviz-events.json
python3 social-src/zvuky.py /tmp/kviz-events.json /tmp/kviz-sfx.wav 26
ffmpeg -i /tmp/kviz-bez-zvuku.mp4 -i /tmp/kviz-sfx.wav -c:v copy -c:a aac -b:a 192k -shortest kviz.mp4
```

Náhled jednotlivých snímků: `node social-src/nahled.cjs 0.9,3,7.5` (soubory `/tmp/kviz-<t>.png`).

## Úpravy

- Otázky a odpovědi: pole `QS` v `kviz.js` (správná odpověď je `ok`, index od 0, řádek `fact` se ukáže po odhalení).
- Časování: `Q_START`, `T_LEN`, `REVEAL`, `END` nahoře v `kviz.js`.
- Zvuky (tikání, odhalení, závěrečný náraz) jsou syntetizované skriptem `zvuky.py`, bez cizí licence.
  Trendovou hudbu je nejlepší přidat až přímo v TikToku / Instagramu při nahrávání, tam je licencovaná.
- Pro další díl stačí vyměnit tři otázky a znovu nahrát.
