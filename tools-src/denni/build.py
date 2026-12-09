#!/usr/bin/env python3
"""Vyrobí denní hry a mapové hry na hejtman.eu.

Spuštění z kořene repa:  python3 -I tools-src/denni/build.py
Vstupy:  tools-src/denni/seznam.json (co se hraje), data.json (souřadnice, obrázky a licence; vyrábí zjisti.py),
         kviz_tydne.py (Kvíz týdne), geo.json (řeky a Evropa, Natural Earth), kviz-src/kraje.json (kraje).
Výstup:  kde-to-je/, kviz-tydne/, slepa-mapa/evropa/, slepa-mapa/reky-cr/ (a denni-hry/, denni-mapa/, erb-dne/, ze-vzduchu/,
         když jsou hry zapnuté v AKTIVNI).
Sitemap a odkazy z ostatních stránek přidává kviz-src/build.py (spouštěj potom).
"""
import json, math, os, random, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "tools-src", "denni")
sys.path.insert(0, os.path.join(ROOT, "kviz-src"))
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location("kvizbuild", os.path.join(ROOT, "kviz-src", "build.py"))
_kb = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(_kb)
head, crumbs, stores, FOOT, write, E, SITE, card = _kb.head, _kb.crumbs, _kb.stores, _kb.FOOT, _kb.write, _kb.E, _kb.SITE, _kb.card
sys.path.insert(0, HERE)
from kviz_tydne import TYDNY  # noqa: E402

START = "2026-12-08"          # den č. 1 denních her (český čas)
START_WEEK = "2026-12-07"     # pondělí, kdy začíná Kvíz týdne č. 1
DAYS = 364                    # na kolik dní dopředu se plánuje pořadí (pak se opakuje)
WMS = "https://ags.cuzk.gov.cz/arcgis1/services/ORTOFOTO/MapServer/WMSServer"
OKNA = [0.3, 0.6, 1.2, 2.4, 4.8, 9.6]   # polovina šířky leteckého snímku v km pro 1.–6. pokus

seznam = json.load(open(os.path.join(HERE, "seznam.json"), encoding="utf-8"))
data = json.load(open(os.path.join(HERE, "data.json"), encoding="utf-8"))
geo = json.load(open(os.path.join(HERE, "geo.json"), encoding="utf-8"))
kraje = json.load(open(os.path.join(ROOT, "kviz-src", "kraje.json"), encoding="utf-8"))
A, F, Z = data["clanky"], data["soubory"], data["znaky"]

K = math.cos(math.radians(49.8)); LON0, LAT1 = 12.05, 51.10; S = 1000 / ((18.90 - 12.05) * K)
proj = lambda la, lo: ((lo - LON0) * K * S, (LAT1 - la) * S)


def rings(d):
    out = []
    for part in re.findall(r"M[^M]+", d):
        pts = [tuple(map(float, p.split(","))) for p in re.findall(r"-?[\d.]+,-?[\d.]+", part)]
        out.append(pts)
    return out


KRAJ_RINGS = [(k["name"], rings(k["d"])) for k in kraje["kraje"]]


def inside(x, y, ring):
    c = False
    for i in range(len(ring)):
        x1, y1 = ring[i]; x2, y2 = ring[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


# Místa těsně u hranice krajů, kde zjednodušená mapa určí kraj špatně.
KRAJ_FIX = {"Hrad Pernštejn": "Jihomoravský kraj"}


def kraj_of(la, lo):
    x, y = proj(la, lo)
    hits = [n for n, rs in KRAJ_RINGS if sum(inside(x, y, r) for r in rs) % 2]
    if "Hlavní město Praha" in hits:
        return "Hlavní město Praha"
    if hits:
        return hits[0]
    # těsně u hranice (zjednodušená mapa): nejbližší vrchol
    best = min(((n, min((px - x) ** 2 + (py - y) ** 2 for r in rs for px, py in r)) for n, rs in KRAJ_RINGS), key=lambda t: t[1])
    return best[0]


def km(a, b):
    dl, dn = math.radians(b[0] - a[0]), math.radians(b[1] - a[1])
    h = math.sin(dl / 2) ** 2 + math.cos(math.radians(a[0])) * math.cos(math.radians(b[0])) * math.sin(dn / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


TOWNS = [(re.sub(r" \(.*\)$", "", t), A[t]["lat"], A[t]["lon"]) for t in seznam["erb"] if A.get(t, {}).get("lat")]
TOWNS.append(("Praha", 50.0755, 14.4378))


# Jak daleko od středu se místo ještě počítá jako „přímo ve městě“ (km).
IN_TOWN = {"Praha": 9, "Brno": 5, "Ostrava": 5, "Plzeň": 4}


def near(la, lo, name, hidden):
    """Poslední nápověda. hidden = hráč název místa nevidí (fotka, letecký snímek)."""
    c = sorted((km((la, lo), (tl, to)), tn) for tn, tl, to in TOWNS)
    d, n = c[0]
    if d <= IN_TOWN.get(n, 2.5):
        if hidden or n not in name:
            return f"je to přímo ve městě {n}"
        c = c[1:]  # název město prozrazuje, napoví až další nejbližší
    c = [x for x in c if x[1] not in name or hidden]
    d, n = c[0]
    if d < 6:
        return f"je to hned u města {n}"
    return f"nejbližší větší město je {n} ({round(d)} km)"


def thumbs(fn, w):
    f = F[fn]
    alt = f[f"w{w}"].replace("upload.wikimedia.org", "thumb.wikimedia.org") if f.get(f"w{w}") else None
    fp = "https://commons.wikimedia.org/wiki/Special:FilePath/" + fn.replace(" ", "_") + f"?width={w}"
    return [x for x in (f.get(f"w{w}"), alt, fp) if x]


def commons_page(fn):
    return "https://commons.wikimedia.org/wiki/File:" + fn.replace(" ", "_")


AUTHOR_FIX = {
    "Jan Tejkal [1] (upload) Steschke": "Jan Tejkal",
    "Szczepan dyskusja Mail 11:06, 27 February 2007 (UTC)": "Szczepan",
    "SVG made by pan BMP using work of Spedona and Zigeuner (see source)": "pan BMP, Spedona a Zigeuner",
    "Původní dílo: Stanislav Pokorný Vektory: Bałuty1908": "Stanislav Pokorný, vektory Bałuty1908",
    "Erb Teplic 2.png : Jankolman derivative work: Jurkij": "Jankolman, Jurkij",
    "derivative work: Plzen_CoA.gif": "autor neznámý",
    "file - Jarda 75, design - ?": "Jarda 75",
}


def clean_author(aut):
    aut = (aut or "neuveden").strip()
    if aut in AUTHOR_FIX:
        return AUTHOR_FIX[aut]
    if re.search(r"unknown|neznámý|neuveden", aut, re.I):
        return "autor neznámý"
    aut = re.sub(r"^Původně soubor načetl (\S+) na projektu.*$", r"\1", aut)
    aut = re.sub(r"^Original uploader was (\S+) at .*$", r"\1", aut)
    aut = re.sub(r"^(?:SVG|svg) (?:made )?(?:by )?", "", aut)
    aut = re.sub(r"^\(of code\)\s*", "", aut)
    aut = re.sub(r'^User\s*"\s*(.+?)\s*".*$', r"\1", aut)
    aut = re.sub(r"\s*\((?:[^()]*)\)\s*$", "", aut)          # „Jméno ( přezdívka )“
    aut = re.sub(r"^(?:[a-z]{2}:)?User:", "", aut)
    aut = re.sub(r"\s+from\s+.*$", "", aut)                    # „Jméno from Město, Země“
    return aut.strip() or "autor neznámý"


def items(mode):
    out, skipped = [], []
    if mode == "erb":
        src = [(re.sub(r" \(.*\)$", "", t), t) for t in seznam["erb"]]
    else:
        src = seznam[mode]
    for name, t in src:
        a = A.get(t) or {}
        if a.get("lat") is None:
            skipped.append(f"{t}: bez souřadnic"); continue
        it = {"n": name, "la": round(a["lat"], 5), "lo": round(a["lon"], 5), "kraj": KRAJ_FIX.get(name) or kraj_of(a["lat"], a["lon"]), "t": t}
        if mode in ("mapa", "foto", "vzduch"):
            it["near"] = near(a["lat"], a["lon"], name, mode != "mapa")
        if mode in ("foto", "erb"):
            fn = a.get("image") if mode == "foto" else Z.get(a.get("qid"))
            f = F.get(fn) if fn else None
            if not f or "error" in f:
                skipped.append(f"{t}: bez obrázku"); continue
            if not f.get("free"):
                skipped.append(f"{t}: licence {f.get('license')}"); continue
            if mode == "foto" and f.get("author", "neuveden") == "neuveden":
                skipped.append(f"{t}: neznámý autor"); continue
            aut = clean_author(f.get("author"))
            it.update({"img": thumbs(fn, 1280 if mode == "foto" else 500), "aut": aut,
                       "lic": f["license"], "licUrl": f.get("license_url") or "", "src": commons_page(fn)})
        out.append(it)
    return out, skipped


def schedule(n, seed):
    rnd = random.Random(seed)
    order, last = [], None
    while len(order) < DAYS:
        cyc = list(range(n)); rnd.shuffle(cyc)
        if last is not None and cyc[0] == last and n > 1:
            cyc[0], cyc[1] = cyc[1], cyc[0]
        order += cyc; last = cyc[-1]
    return order[:DAYS]


def avoid_clash(orders, lists):
    """Stejné místo nesmí padnout ve dvou hrách na tentýž den ani den po sobě."""
    modes = list(orders)
    for d in range(DAYS):
        for i, m in enumerate(modes):
            for m2 in modes[:i]:
                def clash(day):
                    if day >= DAYS:
                        return False
                    t = lists[m][orders[m][day]]["t"]
                    return any(lists[m2][orders[m2][x]]["t"] == t for x in (day - 1, day, day + 1) if 0 <= x < DAYS)
                tries = 1
                while clash(d) and d + tries < DAYS:
                    orders[m][d], orders[m][d + tries] = orders[m][d + tries], orders[m][d]
                    tries += 1
    return orders


GAMES = {
    "mapa": dict(path="/denni-mapa/", name="Denní mapa", unit="místo", kicker="Každý den nové místo",
                 h1="Denní mapa: najdi místo v Česku",
                 title="Denní mapa: každý den jedno místo v Česku · Hejtman",
                 desc="Denní hra o Česku: každý den jedno místo, šest pokusů na mapě, vzdálenost a směr po každém tipu. Zdarma, bez registrace, se sdílením výsledku.",
                 og=("Denní mapa", "Najdeš dnešní místo na mapě Česka?"),
                 ask="Kde leží {n}?",
                 lead="Každý den jedno místo v Česku: hrad, hora, skály nebo město. Klepni na mapu, kde podle tebe leží. Po každém tipu uvidíš, jak daleko jsi a kterým směrem hledat. Máš šest pokusů."),
    "foto": dict(path="/kde-to-je/", name="Kde to je?", unit="fotka", kicker="Každý den nová fotka",
                 h1="Kde to je? Poznej místo z fotky",
                 title="Kde to je? Denní hra: poznej místo v Česku z fotky · Hejtman",
                 desc="Denní fotohádanka o Česku: vidíš výřez fotky a tipuješ na mapě, kde vznikla. Každý špatný tip výřez zvětší. Šest pokusů, zdarma.",
                 og=("Kde to je?", "Poznáš místo v Česku z kousku fotky?"),
                 ask="Kde vznikla tahle fotka?",
                 lead="Vidíš jen kousek fotky. Tipni na mapě, kde vznikla. Každý špatný tip výřez zvětší a po druhém omylu přibude nápověda. Máš šest pokusů."),
    "erb": dict(path="/erb-dne/", name="Erb dne", unit="znak", kicker="Každý den nový znak",
                h1="Erb dne: čí je to znak?",
                title="Erb dne: poznej české město podle znaku · Hejtman",
                desc="Denní hra s heraldikou: poznej české město podle jeho znaku a najdi ho na mapě. Po každém omylu přibude nápověda. Zdarma, bez registrace.",
                og=("Erb dne", "Poznáš české město podle znaku?"),
                ask="Kterému městu patří tento znak? Najdi ho na mapě.",
                lead="Každý den znak jednoho českého města. Najdi město na mapě. Po každém omylu přibude nápověda: kraj, první písmeno a nakonec část názvu. Máš šest pokusů."),
    "vzduch": dict(path="/ze-vzduchu/", name="Ze vzduchu", unit="snímek", kicker="Každý den nový letecký snímek",
                   h1="Ze vzduchu: poznej místo z leteckého snímku",
                   title="Ze vzduchu: denní hra s leteckými snímky Česka · Hejtman",
                   desc="Denní hra s ortofotem: poznej místo v Česku z leteckého snímku. Každý špatný tip záběr oddálí. Šest pokusů, zdarma.",
                   og=("Ze vzduchu", "Poznáš místo v Česku z letadla?"),
                   ask="Kde je tohle místo?",
                   lead="Letecký snímek zblízka, jako bys letěl nad Českem. Tipni na mapě, kde to je. Každý špatný tip záběr oddálí, až uvidíš celé okolí. Máš šest pokusů."),
}
ORDER = ["mapa", "foto", "erb", "vzduch"]
# Které denní hry se opravdu vyrábějí. Václav 9. 12. 2026 nechal jen fotky (Kde to je?); ostatní tři hry
# zůstávají v kódu vypnuté a dají se vrátit dopsáním do tohohle seznamu. ORDER se nemění, drží pořadí dní.
# Rozcestník /denni-hry/ se čtyřbojem se vyrábí, jen když jsou zapnuté aspoň dvě hry.
AKTIVNI = ["foto"]
HUB = len(AKTIVNI) > 1


def cz_svg(cls="dmapa", extra=""):
    h = kraje["h"]
    draw = [k for k in kraje["kraje"] if k["slug"] != "praha"] + [k for k in kraje["kraje"] if k["slug"] == "praha"]
    paths = "".join(f'<path class="kraj" d="{k["d"]}"/>' for k in draw)
    clip = "".join(f'<path d="{k["d"]}"/>' for k in kraje["kraje"])
    rivers = "".join(f'<path class="riv" d="{r["d"]}"/>' for r in geo["rivers"])
    cities = [(50.0755, 14.4378), (49.1951, 16.6068), (49.8209, 18.2625), (49.7384, 13.3736), (49.5938, 17.2509), (50.7671, 15.0562),
              (50.2104, 15.8327), (50.0343, 15.7812), (50.6607, 14.0323), (48.9745, 14.4743), (49.3961, 15.5912), (49.2265, 17.6707), (50.2306, 12.8712)]
    dots = "".join('<circle class="city" cx="%.1f" cy="%.1f" r="4"/>' % proj(*c) for c in cities)
    return (f'<svg class="{cls}" viewBox="0 0 1000 {h}" data-h="{h}" {extra}>'
            f'<defs><clipPath id="czclip">{clip}</clipPath></defs><g>{paths}</g><g clip-path="url(#czclip)">{rivers}</g><g aria-hidden="true">{dots}</g></svg>')


def others(current):
    links = [(GAMES[m]["path"], GAMES[m]["name"]) for m in AKTIVNI] + [("/kviz-tydne/", "Kvíz týdne"), ("/slepa-mapa/evropa/", "Slepá mapa Evropy"),
                                                                     ("/slepa-mapa/reky-cr/", "Řeky Česka"), ("/slepa-mapa/kraje-cr/", "Slepá mapa krajů")]
    lis = "".join(f'<li><a href="{p}">{E(t)}</a></li>' for p, t in links if p != current)
    more = '  <p><a href="/denni-hry/">Všechny denní hry</a></p>\n' if HUB else ""
    return f'  <h2>{"Další hry na každý den" if HUB else "Další hry v prohlížeči"}</h2>\n  <ul class="more">{lis}</ul>\n{more}'


def game_page(mode, its, order):
    g = GAMES[mode]
    path = g["path"]
    nav, bc = crumbs([("Hejtman", "/")] + ([("Denní hry", "/denni-hry/")] if HUB else []) + [(g["name"], None)])
    ld = {"@context": "https://schema.org", "@type": "Game", "name": g["name"], "url": SITE + path, "description": g["desc"],
          "inLanguage": "cs", "isAccessibleForFree": True, "genre": "Vědomostní hra", "numberOfPlayers": {"@type": "QuantitativeValue", "value": 1},
          "publisher": {"@type": "Organization", "name": "DyZi s.r.o.", "url": SITE}}
    pd = {"mode": mode, "slug": path.strip("/"), "name": g["name"], "unit": g["unit"], "url": SITE + path, "start": START,
          "radius": 12, "ask": g["ask"], "order": order,
          "hry": [[GAMES[m]["path"].strip("/"), GAMES[m]["name"]] for m in AKTIVNI],
          "items": [{k: v for k, v in it.items() if k != "t"} for it in its]}
    if mode == "vzduch":
        pd.update(wms=WMS, okna=OKNA)
    pic = ""
    if mode in ("foto", "erb", "vzduch"):
        alt = {"foto": "Fotka hledaného místa", "erb": "Znak hledaného města", "vzduch": "Letecký snímek hledaného místa"}[mode]
        zoom = '' if mode == "erb" else '<span class="dzoom"></span>'
        pic = f'''      <figure class="dpic{' erb' if mode == 'erb' else ''}"><img alt="{alt}" decoding="async"><span class="ph">Načítám obrázek…</span>{zoom}</figure>
      <p class="dcredit"></p>
'''
    how = {
        "mapa": "Na mapě jsou hranice krajů, hlavní řeky a tečky krajských měst. Klepni, kam tipuješ, a potvrď tlačítkem. Mapu si můžeš přiblížit tlačítkem plus nebo prsty.",
        "foto": "Fotky jsou z Wikimedia Commons pod volnými licencemi a u každé je uveden autor. Nejdřív vidíš malý výřez, s každým omylem větší.",
        "erb": "Znaky měst jsou z Wikimedia Commons. Ve hře jsou okresní města a několik dalších historických měst. Po prvním omylu se dozvíš kraj.",
        "vzduch": "Snímky jsou z ortofota České republiky od ČÚZK pod licencí CC BY 4.0. První záběr má šířku 600 metrů, poslední skoro 20 kilometrů.",
    }[mode]
    body = f'''{nav}
<div class="wrap wide">
<main>
  <div class="intro">
  <h1 class="page-h1">{E(g["h1"])}</h1>
  <p>{E(g["lead"])}</p>
  </div>

  <section class="denni" id="denni" hidden aria-label="{E(g['name'])}">
    <p class="dtop"><span class="dnum"></span>: šest pokusů, trefa do 12 km</p>
    <p class="dvyzva" hidden></p>
    <div class="dgrid">
      <div class="dleft">
{pic}        <div class="dpanel">
          <p class="dask">{E(g["ask"]) if "{n}" not in g["ask"] else ""}</p>
          <ol class="dtries" aria-label="Pokusy">{"<li></li>" * 6}</ol>
          <p class="dfeed" aria-live="polite"></p>
          <p class="dhint" aria-live="polite"></p>
          <ul class="dlist"></ul>
        </div>
      </div>
      <div class="dright">
        <div class="dmapwrap">
          {cz_svg("dmapa", 'tabindex="0" role="application" aria-label="Mapa Česka. Klepni nebo použij šipky a Enter."')}
          <div class="dzoombtns"><button type="button" data-act="in" aria-label="Přiblížit">+</button><button type="button" data-act="out" aria-label="Oddálit">−</button></div>
        </div>
        <div class="dplay"><button class="btn" type="button" data-act="guess" disabled>Klepni na mapu, kam tipuješ</button></div>
        <div class="dend" hidden aria-live="polite"></div>
      </div>
    </div>
    <p class="darch"></p>
  </section>
  <p id="denni-noscript" class="box">Hra potřebuje zapnutý JavaScript. Nebo si stáhni aplikaci Hejtman, kde je Denní výzva každý den.</p>

  <h2>Jak se hraje</h2>
  <ul>
    <li>Každý den o půlnoci je nové zadání, pro všechny stejné. Můžeš tak soutěžit s kamarády.</li>
    <li>Po každém tipu vidíš vzdálenost a směr. Na mapě se objeví oblouk: hledané místo leží někde na něm. Zelená je trefa do 12 km, žlutá do 50 km, oranžová do 120 km, červená dál.</li>
    <li>{E(how)}</li>
    <li>Výsledek pošleš jako výzvu. Kamarád uvidí, co má překonat, a po dohrání se dozví, kdo z vás vyhrál. Odpověď odkaz neprozradí.</li>
    <li>{'Čtyři denní hry dohromady tvoří <a href="/denni-hry/#ctyrboj">denní čtyřboj</a>. ' if HUB else ""}Statistiky a série se ukládají jen v tvém prohlížeči.</li>
  </ul>

{stores("denni-" + mode, "V aplikaci <strong>Hejtman</strong> tipuješ na mapě taky, jen o kraje: správnými odpověďmi dobýváš země Koruny české proti kamarádům i živým soupeřům. Každý den nová Denní výzva s žebříčkem. Zdarma na iPhonu i Androidu.")}
{others(path)}
</main>
</div>
<script type="application/json" id="denni-data">{json.dumps(pd, ensure_ascii=False, separators=(",", ":"))}</script>
<script src="/assets/js/denni.js" defer></script>
'''
    write(path.strip("/") + "/index.html", head(g["title"], g["desc"], path, g["og"][0] + " · Hejtman", g["og"][1],
                                                 f"/assets/img/og/denni-{mode}.jpg", [bc, ld],
                                                 hdr=f"/assets/img/denni/{path.strip('/')}.webp") + body + FOOT + "</body>\n</html>\n")


VYZVA = ["1", "2", "3", "4", "5", "6", "x"]


def vyzva_title(name, r):
    if r == "x":
        return f"{name}: šest pokusů nestačilo. Dáš to ty?"
    if r == "1":
        return f"{name}: trefa napoprvé. Vyrovnáš to?"
    return f"{name}: trefa na {r}. pokus. Dáš to líp?"


def vyzva_pages(mode):
    """Sdílený odkaz vede sem: /hra/vyzva/<výsledek>/?v=<den>.<barvy>. Stránka má vlastní náhled (og:) s výsledkem
    odesílatele a hned přesměruje do hry, která si z ?v= přečte, co má příjemce překonat.
    Schválně bez og:url a canonical: Facebook by jinak z odkazu zahodil ?v= a výzva by se ztratila."""
    g = GAMES[mode]
    slug = g["path"].strip("/")
    for r in VYZVA:
        path = f"{g['path']}vyzva/{r}/"
        t = vyzva_title(g["name"], r)
        d = g["og"][1] + " Šest pokusů, zdarma a bez registrace."
        html = f'''<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(t)} · Hejtman</title>
<meta name="robots" content="noindex,follow">
<meta name="description" content="{E(d)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="cs_CZ">
<meta property="og:site_name" content="Hejtman">
<meta property="og:title" content="{E(t)}">
<meta property="og:description" content="{E(d)}">
<meta property="og:image" content="{SITE}/assets/img/og/vyzva-{slug}-{r}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("{g['path']}" + location.search);</script>
</head>
<body>
<p><a href="{g['path']}">Pokračuj do hry {E(g["name"])}</a></p>
</body>
</html>
'''
        write(path.strip("/") + "/index.html", html)


def hub_page():
    path = "/denni-hry/"
    nav, bc = crumbs([("Hejtman", "/"), ("Denní hry", None)])
    daily = [(GAMES[m]["path"], GAMES[m]["name"], GAMES[m]["og"][1]) for m in ORDER]
    other = [("/kviz-tydne/", "Kvíz týdne", "10 otázek pro hospodu, třídu i rodinu", "každé pondělí"),
             ("/slepa-mapa/evropa/", "Slepá mapa Evropy", "Najdi státy Evropy na čas", "hra na mapě"),
             ("/slepa-mapa/reky-cr/", "Řeky Česka", "Vltava, Odra, Morava a další", "hra na mapě"),
             ("/slepa-mapa/kraje-cr/", "Slepá mapa krajů ČR", "Všech 14 krajů na čas", "hra na mapě")]
    dl = "".join(f'<li><a href="{p}" data-slug="{p.strip("/")}"><img class="card-img" src="/assets/img/denni/{p.strip("/")}-k.webp" alt="" width="640" height="360" loading="lazy"><span class="card-t">{E(t)}</span><span class="card-d">{E(d)}</span><span class="card-n" data-el="stav">Hrát dnešní kolo</span></a></li>' for p, t, d in daily)
    ol = "".join(card(p, t, d, n) for p, t, d, n in other)
    cards = [(p, t) for p, t, _ in daily] + [(p, t) for p, t, _, _ in other]
    il = {"@context": "https://schema.org", "@type": "ItemList", "name": "Denní hry o Česku", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": SITE + p, "name": t} for i, (p, t) in enumerate(cards)]}
    hry = json.dumps([[GAMES[m]["path"].strip("/"), GAMES[m]["name"], e] for m, e in zip(ORDER, ["🗺️", "📷", "🛡️", "✈️"])], ensure_ascii=False)
    body = f'''{nav}
<div class="wrap">
<main>
  <h1 class="page-h1">Denní hry o Česku</h1>
  <p>Čtyři krátké hry na každý den: najdi místo na mapě, poznej ho z fotky, ze znaku nebo z letadla. Zadání je pro všechny stejné, máš šest pokusů a výsledek pošleš kamarádům jako výzvu. Zdarma a bez registrace.</p>

  <section class="ctyr" id="ctyrboj" data-start="{START}" aria-labelledby="h-ctyr">
    <div class="ctyr-head">
      <h2 id="h-ctyr">Dnešní čtyřboj</h2>
      <p class="ctyr-sum" data-el="sum" aria-live="polite"></p>
    </div>
    <ul class="cards ctyr-cards">{dl}</ul>
    <p class="ctyr-rule">Trefa napoprvé je za 6 bodů, každý další pokus o bod míň. Za čtyři hry získáš nejvýš 24 bodů.</p>
    <div class="ctyr-share" data-el="share" hidden></div>
  </section>

  <h2>Další hry</h2>
  <ul class="cards pic rows duo">{ol}</ul>
{stores("denni-hry", "Chceš víc než jedno kolo denně? V aplikaci <strong>Hejtman</strong> dobýváš kraje věděním proti přátelům, počítači i živým soupeřům.")}
</main>
</div>
<script type="application/json" id="ctyr-data">{hry}</script>
<script src="/assets/js/denni-hub.js" defer></script>
'''
    write("denni-hry/index.html", head("Denní hry o Česku: mapa, fotky, znaky a letecké snímky · Hejtman",
          "Denní hry o Česku zdarma: Denní mapa, Kde to je?, Erb dne, Ze vzduchu, Kvíz týdne a slepé mapy. Každý den nové zadání a sdílení výsledku.",
          path, "Denní hry o Česku", "Mapa, fotky, znaky a letecké snímky. Každý den nové kolo.", "/assets/img/og/denni-hry.jpg", [bc, il]) + body + FOOT + "</body>\n</html>\n")


def europe_page():
    path = "/slepa-mapa/evropa/"
    eu = geo["europe"]
    nav, bc = crumbs([("Hejtman", "/"), ("Slepé mapy", "/slepa-mapa/"), ("Slepá mapa Evropy", None)])
    paths = "".join(f'<path class="c{"" if c["target"] else " nt"}" data-id="{c["code"]}" d="{c["d"]}"><title>{E(c["name"]) if not c["target"] else ""}</title></path>' for c in eu["countries"])
    tg = sorted([c for c in eu["countries"] if c["target"]], key=lambda c: c["name"])
    rows = "".join(f"<li>{E(c['name'])}</li>" for c in tg)
    pd = {"title": "Slepá mapa Evropy", "url": SITE + path, "slug": "slepa-mapa-evropa", "unit": "států",
          "modes": [["15 náhodných", 15], ["Všech " + str(len(tg)), len(tg)]],
          "targets": [{"id": c["code"], "n": c["name"]} for c in tg]}
    ld = {"@context": "https://schema.org", "@type": "LearningResource", "name": "Slepá mapa Evropy", "inLanguage": "cs",
          "learningResourceType": "Interaktivní cvičení", "educationalLevel": "základní a střední škola", "teaches": "Státy Evropy",
          "isAccessibleForFree": True, "url": SITE + path}
    body = f'''{nav}
<div class="wrap wide">
<main>
  <div class="intro">
  <h1 class="page-h1">Slepá mapa Evropy: najdi státy na čas</h1>
  <p>Klepni na stát, který je napsaný nad mapou. Druhý omyl ti stát ukáže. Zahraj si patnáct náhodných států, nebo všech {len(tg)} najednou, a pošli čas kamarádům.</p>
  </div>
  <section class="kmapa" id="kmapa" data-kind="evropa">
    <div class="km-bar"><div class="km-modes" role="group" aria-label="Počet států"></div><div class="km-stat"><span data-el="ok">0</span> · <span data-el="time">0:00</span></div></div>
    <p class="km-prompt" data-el="prompt" aria-live="polite">Klepni na <strong>Spustit</strong>.</p>
    <p class="km-feed" data-el="feed" aria-live="polite"></p>
    <svg class="km-svg eu" viewBox="0 0 1000 {eu["h"]}" role="img" aria-label="Slepá mapa Evropy"><path class="bgl" d="{eu["bg"]}"/>{paths}</svg>
    <div class="km-actions"><button class="btn" type="button" data-act="start">Spustit</button></div>
    <div class="km-end" data-el="end" hidden></div>
  </section>
  <h2>Státy na mapě</h2>
  <ul class="cols">{rows}</ul>
  <p class="src">Mapový podklad: Natural Earth (volné dílo), zjednodušeno. Rusko a Turecko jsou na mapě jen pro orientaci.</p>
{stores("slepa-mapa-evropa", "Ve hře <strong>Hejtman</strong> jsou mapové otázky z celé Evropy: ukážeš místo a kdo je blíž, dobude kraj.")}
{others(path)}
</main>
</div>
<script type="application/json" id="kmapa-data">{json.dumps(pd, ensure_ascii=False, separators=(",", ":"))}</script>
<script src="/assets/js/klik-mapa.js" defer></script>
'''
    write("slepa-mapa/evropa/index.html", head("Slepá mapa Evropy online: státy Evropy na čas · Hejtman",
          "Slepá mapa Evropy zdarma: procvič si státy Evropy, hraj na čas 15 náhodných nebo všechny státy a pošli výsledek kamarádům.",
          path, "Slepá mapa Evropy", "Kolik států Evropy najdeš na čas?", "/assets/img/og/slepa-mapa-evropa.jpg", [bc, ld], hdr="/assets/img/denni/slepa-mapa-evropy.webp", hdr_y="52%") + body + FOOT + "</body>\n</html>\n")


def rivers_page():
    path = "/slepa-mapa/reky-cr/"
    nav, bc = crumbs([("Hejtman", "/"), ("Slepé mapy", "/slepa-mapa/"), ("Řeky Česka", None)])
    h = kraje["h"]
    kr = "".join(f'<path class="kraj" d="{k["d"]}"/>' for k in kraje["kraje"])
    clip = "".join(f'<path d="{k["d"]}"/>' for k in kraje["kraje"])
    rv = "".join(f'<g class="rv" data-id="{E(r["name"])}"><path class="rvis" d="{r["d"]}"/><path class="rhit" d="{r["d"]}"/></g>' for r in geo["rivers"])
    names = sorted(r["name"] for r in geo["rivers"])
    pd = {"title": "Řeky Česka", "url": SITE + path, "slug": "slepa-mapa-reky", "unit": "řek",
          "modes": [["Všech " + str(len(names)), len(names)]], "targets": [{"id": n, "n": n} for n in names]}
    ld = {"@context": "https://schema.org", "@type": "LearningResource", "name": "Slepá mapa řek Česka", "inLanguage": "cs",
          "learningResourceType": "Interaktivní cvičení", "educationalLevel": "základní a střední škola", "teaches": "Řeky České republiky",
          "isAccessibleForFree": True, "url": SITE + path}
    body = f'''{nav}
<div class="wrap wide">
<main>
  <div class="intro">
  <h1 class="page-h1">Slepá mapa řek Česka</h1>
  <p>Klepni na řeku, která je napsaná nad mapou. Na mapě je {len(names)} hlavních řek: {", ".join(names)}. Druhý omyl ti řeku ukáže.</p>
  </div>
  <section class="kmapa" id="kmapa" data-kind="reky">
    <div class="km-bar"><div class="km-modes" role="group" aria-label="Režim"></div><div class="km-stat"><span data-el="ok">0</span> · <span data-el="time">0:00</span></div></div>
    <p class="km-prompt" data-el="prompt" aria-live="polite">Klepni na <strong>Spustit</strong>.</p>
    <p class="km-feed" data-el="feed" aria-live="polite"></p>
    <svg class="km-svg reky" viewBox="0 0 1000 {h}" role="img" aria-label="Slepá mapa řek Česka"><defs><clipPath id="rclip">{clip}</clipPath></defs><g>{kr}</g><g clip-path="url(#rclip)">{rv}</g><g class="labels"></g></svg>
    <div class="km-actions"><button class="btn" type="button" data-act="start">Spustit</button></div>
    <div class="km-end" data-el="end" hidden></div>
  </section>
  <p class="src">Mapový podklad: Natural Earth (volné dílo), zjednodušeno.</p>
{stores("slepa-mapa-reky", "Ve hře <strong>Hejtman</strong> dobýváš kraje Koruny české správnými odpověďmi. Proti přátelům, počítači i živým hráčům.")}
{others(path)}
</main>
</div>
<script type="application/json" id="kmapa-data">{json.dumps(pd, ensure_ascii=False, separators=(",", ":"))}</script>
<script src="/assets/js/klik-mapa.js" defer></script>
'''
    write("slepa-mapa/reky-cr/index.html", head("Slepá mapa řek Česka online · Hejtman",
          "Slepá mapa řek České republiky zdarma: najdi Vltavu, Labe, Odru, Moravu a další řeky na čas. Procvičování zeměpisu online.",
          path, "Řeky Česka na slepé mapě", "Najdeš Vltavu, Odru i Svitavu?", "/assets/img/og/slepa-mapa-reky.jpg", [bc, ld], hdr="/assets/img/denni/reky-ceska.webp", hdr_y="58%") + body + FOOT + "</body>\n</html>\n")


def weekly_page():
    path = "/kviz-tydne/"
    nav, bc = crumbs([("Hejtman", "/"), ("Kvízy", "/kviz/"), ("Kvíz týdne", None)])
    name, qs, roz = TYDNY[0]
    static = "".join(f'<li><p class="q">{E(q)}</p><details><summary>Odpověď</summary><p><strong>{E(a)}</strong>. {E(n)}</p></details></li>' for q, a, n in qs)
    pd = {"url": SITE + path, "start": START_WEEK, "weeks": [{"name": n, "q": [list(x) for x in q], "r": list(r)} for n, q, r in TYDNY]}
    ld = {"@context": "https://schema.org", "@type": "Quiz", "name": "Kvíz týdne", "inLanguage": "cs", "url": SITE + path,
          "about": "Česko, dějiny, zeměpis a kultura", "isAccessibleForFree": True}
    body = f'''{nav}
<div class="wrap">
<main>
  <div class="intro no-print">
  <p class="hra-kicker">Každé pondělí nová sada</p>
  <h1 class="page-h1">Kvíz týdne: 10 otázek pro hospodu, třídu i rodinu</h1>
  <p>Deset nových otázek každý týden a rozstřel na konec. Promítni je na plátno nebo televizi, vytiskni týmům listy na odpovědi a moderátorovi klíč. Hodí se do hospodského kvízu, do hodiny dějepisu i na rodinnou oslavu.</p>
  </div>
  <section class="kt" id="kt" aria-live="polite">
    <div class="kt-head no-print"><p class="kt-week" data-el="week">Týden 1 · {E(name)}</p>
      <div class="kt-actions">
        <button class="btn" type="button" data-act="show">Promítnout</button>
        <button class="btn ghost" type="button" data-act="print">Vytisknout listy</button>
        <button class="btn ghost" type="button" data-act="copy">Zkopírovat text</button>
      </div>
      <p class="kt-note" data-el="note" role="status"></p>
    </div>
    <ol class="kt-list no-print" data-el="list">{static}</ol>
    <p class="kt-roz no-print" data-el="roz"><strong>Rozstřel:</strong> {E(roz[0])}</p>
    <p class="kt-arch no-print" data-el="arch"></p>
    <div class="kt-share no-print"><h2>Pošli kvíz partě</h2><div data-share></div></div>
  </section>
  <div class="no-print">
{stores("kviz-tydne", "Kvízy tě baví? V aplikaci <strong>Hejtman</strong> hraješ kvíz o kraje proti přátelům v jedné místnosti, každý na svém telefonu.")}
{others(path)}
  </div>
  <div class="kt-print" data-el="print" aria-hidden="true"></div>
</main>
</div>
<div class="kt-show" data-el="showbox" hidden role="dialog" aria-modal="true" aria-label="Promítání kvízu">
  <p class="n" data-el="sn"></p><p class="q" data-el="sq"></p><p class="a" data-el="sa"></p><p class="t" data-el="st"></p>
  <div class="ctl">
    <button type="button" data-act="prev">‹ Zpět</button><button type="button" data-act="timer">Odpočet 30 s</button>
    <button type="button" data-act="reveal">Ukázat odpověď</button><button type="button" data-act="next">Další ›</button><button type="button" data-act="close">Zavřít</button>
  </div>
  <p class="foot">hejtman.eu/kviz-tydne · šipky ← → · mezerník odhalí odpověď · Esc zavře</p>
</div>
<script type="application/json" id="kt-data">{json.dumps(pd, ensure_ascii=False, separators=(",", ":"))}</script>
<script src="/assets/js/kviz-tydne.js" defer></script>
'''
    write("kviz-tydne/index.html", head("Kvíz týdne: 10 otázek pro hospodský kvíz zdarma · Hejtman",
          "Kvíz týdne zdarma: každé pondělí 10 nových otázek o Česku s rozstřelem. Promítání pro moderátora, listy k vytištění a klíč s odpověďmi.",
          path, "Kvíz týdne", "10 nových otázek každé pondělí. Promítni, vytiskni, hraj.", "/assets/img/og/kviz-tydne.jpg", [bc, ld], hdr="/assets/img/denni/kviz-tydne.webp", hdr_y="26%") + body + FOOT + "</body>\n</html>\n")


def main():
    lists, orders, report = {}, {}, []
    for i, m in enumerate(ORDER):
        its, sk = items(m)
        lists[m] = its
        orders[m] = schedule(len(its), 1000 + i)
        report.append(f"{m}: {len(its)} položek" + (f", vynecháno {len(sk)}: " + "; ".join(sk) if sk else ""))
    orders = avoid_clash(orders, lists)
    for m in AKTIVNI:
        game_page(m, lists[m], orders[m])
        vyzva_pages(m)
    # Vypnuté hry a rozcestník nesmí na webu zůstat po starém buildu.
    import shutil
    off = [GAMES[m]["path"].strip("/") for m in ORDER if m not in AKTIVNI] + ([] if HUB else ["denni-hry"])
    for d in off:
        shutil.rmtree(os.path.join(ROOT, d), ignore_errors=True)
    if HUB:
        hub_page()
    europe_page(); rivers_page(); weekly_page()
    print("\n".join(r for r, m in zip(report, ORDER) if m in AKTIVNI))
    print(f"hotovo: denní hry {', '.join(AKTIVNI)} ({len(AKTIVNI) * len(VYZVA)} stránek výzev){', rozcestník' if HUB else ''}, Evropa, řeky, Kvíz týdne")


if __name__ == "__main__":
    main()
