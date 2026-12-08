#!/usr/bin/env python3
"""Vyrobí kvízové stránky, slepou mapu krajů, stránku pro učitele, rozcestník a sitemap.

Spuštění z kořene repa:  python3 -I kviz-src/build.py
Obsah kvízů je v kviz-src/kvizy.py, geometrie krajů v kviz-src/kraje.json (Natural Earth, public domain).
Výstup jde rovnou do kviz/, slepa-mapa/, pro-ucitele/ a sitemap.xml. Vygenerované HTML se commituje.
"""
import html, json, os, subprocess, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "kviz-src"))
from kvizy import KVIZY  # noqa: E402

SITE = "https://hejtman.eu"
APP_STORE = "https://apps.apple.com/app/id6791612459"
PLAY = "https://play.google.com/store/apps/details?id=cz.hejtman.app"
E = html.escape
L = "ABCD"


def head(title, desc, path, og_title, og_desc, og_img, ld, og_type="website", hdr=None, hdr_y=None):
    """hdr: malba stránky (assets/img/denni/), stojí v kartě u nadpisu (nadpis a úvod musí být v <div class="intro">). None = bez malby.
    hdr_y: svislý výřez malby (např. "58%"), když námět neleží tam, kde ho bere výchozí výřez."""
    lds = "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>\n' for x in ld)
    return f'''<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<link rel="canonical" href="{SITE}{path}">
<link rel="icon" href="/assets/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<meta name="theme-color" content="#022419">
<meta name="apple-itunes-app" content="app-id=6791612459">
<meta property="og:type" content="{og_type}">
<meta property="og:locale" content="cs_CZ">
<meta property="og:site_name" content="Hejtman">
<meta property="og:title" content="{E(og_title)}">
<meta property="og:description" content="{E(og_desc)}">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{SITE}{og_img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/assets/site.css">
{lds}</head>
<body{f' class="art" style="--art:url({hdr}){";--art-y:" + hdr_y if hdr_y else ""}"' if hdr else ""}>
<header>
  <a href="/"><img class="erb" src="/assets/img/ikona.webp" alt="" width="96" height="96"></a>
  <p class="h1-site"><a href="/">Hejtman</a></p>
  {top_nav(path)}
</header>
'''


# Horní lišta je na všech stránkách stejná. "opt" se na úzkém telefonu schová (odkaz zůstává v patičce).
NAV = [("/denni-hry/", "Denní hry", ""), ("/kviz/", "Kvízy", ""), ("/slepa-mapa/", "Slepé mapy", "opt"), ("/pro-ucitele/", "Pro učitele", "opt")]
NAV_SECTION = {"/denni-mapa/": "/denni-hry/", "/kde-to-je/": "/denni-hry/", "/erb-dne/": "/denni-hry/", "/ze-vzduchu/": "/denni-hry/",
               "/kviz-tydne/": "/denni-hry/", "/hra/": "/denni-hry/"}


def top_nav(path=None, get=True):
    """Odkazy v horní liště. path = cesta stránky (zvýrazní její oddíl), get = tlačítko ke stažení hry."""
    cur = None
    if path:
        first = "/" + path.strip("/").split("/")[0] + "/"
        cur = NAV_SECTION.get(first, first)
    out = []
    for href, text, cls in NAV:
        here = f' aria-current="{"page" if href == path else "true"}"' if href == cur else ""
        out.append(f'<a{f' class="{cls}"' if cls else ""} href="{href}"{here}>{text}</a>')
    if get:
        out.append('<a class="get" href="/#stahnout" data-get>Stáhnout<span class="opt"> hru</span></a>')
    return '<nav class="top" aria-label="Hlavní nabídka">' + "".join(out) + "</nav>"


def crumbs(items):
    """items: [(název, cesta nebo None)] — HTML drobečková navigace + schema.org BreadcrumbList."""
    parts = []
    for name, path in items:
        parts.append(f'<a href="{path}">{E(name)}</a>' if path else f'<span aria-current="page">{E(name)}</span>')
    nav = '<nav class="crumbs" aria-label="Drobečková navigace">' + ' <span aria-hidden="true">›</span> '.join(parts) + '</nav>'
    ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, **({"item": SITE + p} if p else {})} for i, (n, p) in enumerate(items)]}
    return nav, ld


def stores(campaign, text):
    return f'''  <div class="kviz-cta" data-campaign="{campaign}">
    <p>{text}</p>
    <div class="stores">
      <a class="store" data-store="ios" href="{APP_STORE}"><small>Stáhnout v</small><span>App Store</span></a>
      <a class="store" data-store="android" href="{PLAY}"><small>Nainstalovat z</small><span>Google Play</span></a>
    </div>
    <p class="cta-small"><a href="/">Víc o hře Hejtman</a></p>
  </div>
'''


def more_links(current):
    items = [(f"/kviz/{k['slug']}/", k["title"]) for k in KVIZY if k["slug"] != current]
    items.append(("/slepa-mapa/kraje-cr/", "Slepá mapa krajů ČR"))
    lis = "".join(f'<li><a href="{p}">{E(t)}</a></li>' for p, t in items if p != current)
    return f'  <h2>Další kvízy</h2>\n  <ul class="more">{lis}</ul>\n'


def footer(legal=False):
    """Patička všech stránek. legal = řádek o anglickém znění (právní stránky)."""
    bug = '<a href="/nahlasit-chybu/">Nahlásit chybu</a>' if os.path.isdir(os.path.join(ROOT, "nahlasit-chybu")) else ""
    en = '\n  <p class="en">An English version of these documents is available on request at vaclav@dyzi.cz.</p>' if legal else ""
    return f'''<footer>
  <div class="foot">
    <div><p>Hry v prohlížeči</p><a href="/denni-hry/">Denní hry</a><a href="/kviz-tydne/">Kvíz týdne</a><a href="/kviz/">Kvízy</a><a href="/slepa-mapa/">Slepé mapy</a></div>
    <div><p>Hejtman</p><a href="/">O hře</a><a href="/pro-ucitele/">Pro učitele</a><a href="/podpora/">Podpora</a>{bug}</div>
    <div><p>Pravidla a soukromí</p><a href="/podminky/">Podmínky služby</a><a href="/nakupy/">Nákupy a reklamace</a><a href="/soukromi/">Ochrana soukromí</a><a href="/smazani-uctu/">Smazání účtu</a></div>
  </div>
  <p>© 2026 Hejtman · DyZi s.r.o.</p>
  <p class="ident">Provozovatel: DyZi s.r.o., IČO 21365792 · <a href="/podpora/">Údaje o provozovateli a kontakt</a></p>{en}
</footer>'''


FOOT = f'''<div class="wrap">
{footer()}
</div>
<script src="/assets/js/web.js" defer></script>
'''


# Malby na kartách: cesta stránky -> soubor v assets/img/denni/ (bez přípony, karta má příponu -k).
CARD_ART = {
    "/slepa-mapa/": "slepe-mapy", "/denni-hry/": "denni-mapa", "/kviz-tydne/": "kviz-tydne", "/slepa-mapa/kraje-cr/": "slepe-mapy",
    "/slepa-mapa/evropa/": "slepa-mapa-evropy", "/slepa-mapa/reky-cr/": "reky-ceska",
    "/kviz/ceske-dejiny/": "ceske-dejiny", "/kviz/zemepis-cesko/": "zemepis-cesko",
    "/kviz/hlavni-mesta-evropy/": "hlavni-mesta-evropy", "/kviz/vanocni-kviz/": "vanocni-kviz",
}
# Svislý výřez malby ve vysoké hlavičce kvízu.
QUIZ_ART_Y = {"ceske-dejiny": "40%", "zemepis-cesko": "40%", "hlavni-mesta-evropy": "45%", "vanocni-kviz": "45%"}


def card(p, t, d, n, cls=""):
    """Karta rozcestníku. Když má stránka malbu, dostane ji i karta."""
    art = CARD_ART.get(p)
    img = f'<img class="card-img" src="/assets/img/denni/{art}-k.webp" alt="" width="640" height="360" loading="lazy">' if art else ""
    return f'<li{cls and f' class="{cls}"'}><a href="{p}">{img}<span class="card-t">{E(t)}</span><span class="card-d">{E(d)}</span><span class="card-n">{E(n)}</span></a></li>'


def write(rel, content):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)


def quiz_page(k):
    path = f"/kviz/{k['slug']}/"
    nav, bc = crumbs([("Hejtman", "/"), ("Kvízy", "/kviz/"), (k["title"], None)])
    quiz_ld = {
        "@context": "https://schema.org", "@type": "Quiz", "name": k["h1"], "about": k["title"],
        "inLanguage": "cs", "educationalLevel": "základní a střední škola", "url": SITE + path,
        "hasPart": [{
            "@type": "Question", "eduQuestionType": "Multiple choice", "text": q,
            "suggestedAnswer": [{"@type": "Answer", "text": o[i], "position": i} for i in range(4) if i != ok],
            "acceptedAnswer": {"@type": "Answer", "text": o[ok], "position": ok, "answerExplanation": {"@type": "Comment", "text": f}},
        } for q, o, ok, f in k["q"]],
    }
    items = []
    for q, o, ok, f in k["q"]:
        opts = " · ".join(f"{L[i]}) {E(x)}" for i, x in enumerate(o))
        items.append(f'''    <li>
      <p class="q">{E(q)}</p>
      <p class="opts">{opts}</p>
      <details><summary>Ukázat odpověď</summary><p><strong>{L[ok]}) {E(o[ok])}.</strong> {E(f)}</p></details>
    </li>''')
    data = {"title": k["title"], "share": k["share"], "url": SITE + path,
            "q": [{"q": q, "o": o, "ok": ok, "f": f} for q, o, ok, f in k["q"]]}
    n = len(k["q"])
    body = f'''{nav}
<div class="wrap">
<main>
  <div class="intro">
  <h1 class="page-h1">{E(k["h1"])}</h1>
  <p>{E(k["lead"])}</p>
  </div>

  <section class="hra" id="hra" hidden aria-live="polite">
    <div class="hra-start">
      <p class="hra-kicker">Hraj online</p>
      <p class="hra-title">{n} otázek, jedna po druhé. Kolik dáš?</p>
      <button class="btn" type="button" data-act="start">Spustit kvíz</button>
    </div>
  </section>

  <h2>Všechny otázky a odpovědi</h2>
  <ol class="kviz">
{chr(10).join(items)}
  </ol>

{stores("kviz-" + k["slug"], "Podobné otázky rozhodují o dobytí krajů ve hře <strong>Hejtman</strong>. Zahraj si proti přátelům, počítači nebo živým hráčům. Zdarma na iPhonu i Androidu.")}
{more_links(k["slug"])}
</main>
</div>
<script type="application/json" id="kviz-data">{json.dumps(data, ensure_ascii=False)}</script>
<script src="/assets/js/kviz-hra.js" defer></script>
'''
    write(f"kviz/{k['slug']}/index.html",
          head(f"{k['seo_title']} · Hejtman", k["desc"], path, k["og"], k["card"] + ". Otázky s odpověďmi a vysvětlením.",
               f"/assets/img/og/kviz-{k['slug']}.jpg", [bc, quiz_ld], "article",
               hdr=f"/assets/img/denni/{k['slug']}.webp", hdr_y=QUIZ_ART_Y.get(k["slug"])) + body + FOOT + "</body>\n</html>\n")


def hub_page():
    path = "/kviz/"
    nav, bc = crumbs([("Hejtman", "/"), ("Kvízy", None)])
    cards = [(f"/kviz/{k['slug']}/", k["title"], k["card"], f"{len(k['q'])} otázek") for k in KVIZY]
    cards.insert(1, ("/slepa-mapa/kraje-cr/", "Slepá mapa krajů ČR", "Najdi všech 14 krajů na mapě", "hra na mapě"))
    cards.insert(0, ("/denni-hry/", "Denní hry o Česku", "Denní mapa, Kde to je?, Erb dne, Ze vzduchu", "každý den"))
    cards.insert(2, ("/kviz-tydne/", "Kvíz týdne", "10 nových otázek pro hospodu i třídu", "každé pondělí"))
    # První karta (denní hry) je přes celou šířku, šest kvízů pod ní po třech.
    lis = "".join(card(p, t, d, n, "wide" if i == 0 else "") for i, (p, t, d, n) in enumerate(cards))
    ld = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": SITE + p, "name": t} for i, (p, t, _, _) in enumerate(cards)]}
    body = f'''{nav}
<div class="wrap">
<main>
  <h1 class="page-h1">Kvízy zdarma: dějepis, zeměpis a české zvyky</h1>
  <p>Kvízy s odpověďmi a vysvětlením, které můžeš hrát online nebo volně použít ve škole, v rodině a v hospodském kvízu. Každý kvíz jde zahrát přímo v prohlížeči a výsledek poslat kamarádům.</p>
  <ul class="cards pic trio">{lis}</ul>
{stores("kviz-rozcestnik", "Tisíce dalších otázek a souboj o kraje Koruny české najdeš ve hře <strong>Hejtman</strong>. Zdarma na iPhonu i Androidu.")}
</main>
</div>
'''
    write("kviz/index.html", head("Kvízy zdarma s odpověďmi: dějepis, zeměpis, slepá mapa · Hejtman",
          "Kvízy zdarma s odpověďmi a vysvětlením: české dějiny, zeměpis Česka, hlavní města Evropy, vánoční kvíz a slepá mapa krajů ČR. Hraj online nebo použij ve škole.",
          path, "Kvízy zdarma: dějepis, zeměpis, slepá mapa", "Hraj online, pošli výsledek kamarádům, použij ve škole.",
          "/assets/img/og/kviz.jpg", [bc, ld]) + body + FOOT + "</body>\n</html>\n")


def map_page():
    path = "/slepa-mapa/kraje-cr/"
    geo = json.load(open(os.path.join(ROOT, "kviz-src", "kraje.json"), encoding="utf-8"))
    nav, bc = crumbs([("Hejtman", "/"), ("Slepé mapy", "/slepa-mapa/"), ("Slepá mapa krajů ČR", None)])
    kraje = geo["kraje"]
    # Praha nakonec, aby ležela nad Středočeským krajem.
    draw = [k for k in kraje if k["slug"] != "praha"] + [k for k in kraje if k["slug"] == "praha"]
    paths = "\n".join(f'    <path class="kraj" id="k-{k["slug"]}" data-slug="{k["slug"]}" d="{k["d"]}"><title>{E(k["name"])}</title></path>' for k in draw)
    nums = "\n".join(f'    <text class="num" x="{k["lx"]:.0f}" y="{k["ly"]:.0f}">{i + 1}</text>' for i, k in enumerate(kraje))
    names = "\n".join(f'    <text class="lbl" x="{k["lx"]:.0f}" y="{k["ly"]:.0f}">{E(k["short"])}</text>' for k in kraje)
    rows = "".join(f'<tr><td>{i + 1}</td><td>{E(k["name"])}</td><td>{E(k["city"])}</td></tr>' for i, k in enumerate(kraje))
    data = {"url": SITE + path, "kraje": [{"slug": k["slug"], "name": k["name"], "city": k["city"]} for k in kraje]}
    game_ld = {"@context": "https://schema.org", "@type": "LearningResource", "name": "Slepá mapa krajů ČR",
               "learningResourceType": ["Interaktivní cvičení", "Pracovní list"], "inLanguage": "cs",
               "educationalLevel": "základní a střední škola", "teaches": "Kraje České republiky a krajská města",
               "isAccessibleForFree": True, "url": SITE + path}
    body = f'''{nav}
<div class="wrap wide">
<main>
  <div class="intro">
  <h1 class="page-h1">Slepá mapa krajů ČR: online hra i k vytištění</h1>
  <p class="no-print">Česko má 14 krajů: 13 krajů a hlavní město Prahu. Klikni na správný kraj, zkus to na čas a pošli výsledek kamarádům. Slepou mapu s čísly si můžeš také vytisknout jako pracovní list.</p>
  </div>

  <section class="mapa-hra" id="mapa-hra" aria-live="polite">
    <div class="mh-bar no-print">
      <div class="mh-modes" role="group" aria-label="Režim">
        <button class="chip" type="button" data-mode="kraj" aria-pressed="true">Najdi kraj</button>
        <button class="chip" type="button" data-mode="mesto" aria-pressed="false">Krajská města</button>
        <button class="chip" type="button" data-mode="ucit" aria-pressed="false">Ukázat názvy</button>
      </div>
      <div class="mh-stat"><span data-el="round"></span> <span data-el="time"></span></div>
    </div>
    <p class="mh-prompt no-print" data-el="prompt">Klikni na <strong>Spustit</strong> a hledej kraje na mapě.</p>
    <svg class="mapa" viewBox="0 0 1000 {geo["h"]}" role="img" aria-label="Slepá mapa krajů České republiky">
{paths}
    <g class="nums" aria-hidden="true">
{nums}
    </g>
    <g class="lbls" aria-hidden="true">
{names}
    </g>
    </svg>
    <div class="mh-actions no-print">
      <button class="btn" type="button" data-act="start">Spustit</button>
      <button class="btn ghost" type="button" data-act="print">Vytisknout slepou mapu</button>
    </div>
    <div class="mh-end" data-el="end" hidden></div>
  </section>

  <h2>Seznam krajů a krajských měst</h2>
  <p class="no-print">Čísla odpovídají číslům na slepé mapě. Při tisku se tabulka vytiskne na druhou stranu jako klíč.</p>
  <table class="tbl"><thead><tr><th>Č.</th><th>Kraj</th><th>Krajské město</th></tr></thead><tbody>{rows}</tbody></table>
  <p class="no-print">Hlavní město Praha má postavení kraje i obce zároveň. Úřad Středočeského kraje sídlí také v Praze, i když Praha do Středočeského kraje nepatří.</p>
  <p class="no-print src">Mapový podklad: Natural Earth (volné dílo), zjednodušeno.</p>

  <div class="no-print">
{stores("slepa-mapa-kraje", "Ve hře <strong>Hejtman</strong> dobýváš kraje Koruny české správnými odpověďmi. Proti přátelům, počítači i živým hráčům, zdarma na iPhonu i Androidu.")}
{more_links("/slepa-mapa/kraje-cr/")}
  </div>
</main>
</div>
<script type="application/json" id="mapa-data">{json.dumps(data, ensure_ascii=False)}</script>
<script src="/assets/js/mapa-hra.js" defer></script>
'''
    write("slepa-mapa/kraje-cr/index.html", head("Slepá mapa krajů ČR: online hra i k vytištění · Hejtman",
          "Slepá mapa krajů České republiky zdarma: interaktivní procvičování krajů a krajských měst na čas a slepá mapa k vytištění jako pracovní list s klíčem.",
          path, "Slepá mapa krajů ČR: najdeš všech 14?", "Online hra na čas i pracovní list k vytištění.",
          "/assets/img/og/slepa-mapa-kraje.jpg", [bc, game_ld], hdr="/assets/img/denni/slepe-mapy.webp") + body + FOOT + "</body>\n</html>\n")


def teachers_page():
    path = "/pro-ucitele/"
    nav, bc = crumbs([("Hejtman", "/"), ("Pro učitele", None)])
    tools = "".join(card(p, t, d, n) for p, t, d, n in [
        ("/slepa-mapa/kraje-cr/", "Slepá mapa krajů ČR", "Hra na čas a pracovní list s klíčem", "k vytištění"),
        ("/kviz-tydne/", "Kvíz týdne", "10 otázek k promítnutí, listy pro týmy", "každé pondělí"),
        ("/kviz/ceske-dejiny/", "Kvíz z českých dějin", "Od Přemyslovců po rok 1993", "20 otázek"),
        ("/kviz/zemepis-cesko/", "Kvíz ze zeměpisu Česka", "Hory, řeky, kraje a města", "20 otázek"),
        ("/slepa-mapa/evropa/", "Slepá mapa Evropy", "Státy Evropy na čas", "hra na mapě"),
        ("/slepa-mapa/reky-cr/", "Řeky Česka", "Vltava, Odra, Morava a další", "hra na mapě")])
    body = f'''{nav}
<div class="wrap">
<main>
  <h1 class="page-h1">Hejtman pro učitele dějepisu a zeměpisu</h1>
  <p>Hejtman je vědomostní hra o zemích Koruny české. Žáci odpovídají na otázky z historie, zeměpisu a o Česku a správnými odpověďmi dobývají kraje. Na hodinu i do družiny se hodí tyto tři věci, všechny zdarma.</p>

  <h2>1. Kvízy a slepé mapy v prohlížeči</h2>
  <p>Bez instalace a bez registrace, na interaktivní tabuli, počítači i telefonu. Každý kvíz má i přehled otázek s odpověďmi a vysvětlením.</p>
  <ul class="cards pic rows duo">{tools}</ul>

  <h2>2. Hra s přáteli s vlastními otázkami</h2>
  <p>V aplikaci založíte soukromou hru a ostatním dáte kód místnosti. Do hry můžete dát vlastní sadu otázek se čtyřmi možnostmi, třeba z právě probírané látky. Hra je pro tři rody, takže třídu rozdělte do menších skupin.</p>
  <ol>
    <li>Stáhněte si Hejtmana a založte rod (stačí jméno, bez e-mailu).</li>
    <li>V menu zvolte Hrát s přáteli → Vytvořit hru → Otázky: Vlastní sada.</li>
    <li>Napište otázky, uložte sadu a pošlete žákům kód místnosti.</li>
  </ol>

  <h2>3. Denní výzva</h2>
  <p>Každý den osm otázek, pro všechny stejných. Žáci si můžou porovnat výsledky a sdílet je, třeba jako krátká rozcvička na začátku hodiny.</p>

  <h2>Máte nápad nebo našli chybu v otázce?</h2>
  <p>Napište na <a href="mailto:vaclav@dyzi.cz">vaclav@dyzi.cz</a>. Hru dělá jeden vývojář a zpětnou vazbu od učitelů opravdu čte.</p>

{stores("pro-ucitele", "Hejtman je zdarma na iPhonu i Androidu. Základní hra nevyžaduje registraci.")}
</main>
</div>
'''
    write("pro-ucitele/index.html", head("Hejtman pro učitele: kvízy, slepá mapa a vlastní otázky zdarma",
          "Výuková hra pro dějepis a zeměpis zdarma: interaktivní kvízy a slepá mapa krajů v prohlížeči, pracovní list k tisku a hra s vlastními otázkami pro třídu.",
          path, "Hejtman pro učitele dějepisu a zeměpisu", "Kvízy, slepá mapa krajů a hra s vlastními otázkami. Zdarma.",
          "/assets/img/og/pro-ucitele.jpg", [bc]) + body + FOOT + "</body>\n</html>\n")


def maps_hub():
    path = "/slepa-mapa/"
    nav, bc = crumbs([("Hejtman", "/"), ("Slepé mapy", None)])
    cards = [("/slepa-mapa/kraje-cr/", "Slepá mapa krajů ČR", "Najdi všech 14 krajů a krajská města. Jde i vytisknout.", "hra i pracovní list"),
             ("/slepa-mapa/evropa/", "Slepá mapa Evropy", "Najdi státy Evropy na čas.", "hra na mapě"),
             ("/slepa-mapa/reky-cr/", "Řeky Česka", "Vltava, Odra, Morava a další.", "hra na mapě")]
    lis = "".join(card(p, t, d, n) for p, t, d, n in cards)
    ld = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": SITE + p, "name": t} for i, (p, t, _, _) in enumerate(cards)]}
    body = f'''{nav}
<div class="wrap wide">
<main>
  <h1 class="page-h1">Slepé mapy online: kraje Česka, Evropa a řeky</h1>
  <p>Tři slepé mapy na procvičení zeměpisu. Hraješ přímo v prohlížeči, bez registrace, na telefonu, počítači i interaktivní tabuli. Výsledek můžeš poslat kamarádům nebo spolužákům.</p>
  <ul class="cards pic trio">{lis}</ul>
{stores("slepe-mapy", "Na mapě se tipuje i ve hře <strong>Hejtman</strong>: věděním dobýváš kraje Koruny české. Zdarma na iPhonu i Androidu.")}
</main>
</div>
'''
    write("slepa-mapa/index.html", head("Slepé mapy online zdarma: kraje ČR, Evropa, řeky Česka · Hejtman",
          "Slepé mapy online zdarma: kraje a krajská města České republiky, státy Evropy a řeky Česka. Interaktivní hra na čas v prohlížeči, mapa krajů i k vytištění.",
          path, "Slepé mapy online", "Kraje Česka, státy Evropy a řeky. Zdarma v prohlížeči.",
          "/assets/img/og/slepe-mapy.jpg", [bc, ld]) + body + FOOT + "</body>\n</html>\n")


# Ručně psané stránky: horní lišta a patička se do nich propisují odsud, ať je web jeden celek.
# Hlavičku (<header>) právních stránek skript nemění, je v ní řádek o účinnosti. archiv/ zůstává, jak je.
HAND = ["podminky/index.html", "nakupy/index.html", "soukromi/index.html", "smazani-uctu/index.html", "podpora/index.html",
        "nahlasit-chybu/index.html", "404.html", "index.html"]


def sync_chrome():
    import re
    done = []
    for rel in HAND:
        full = os.path.join(ROOT, rel)
        if not os.path.exists(full):
            continue
        s = open(full, encoding="utf-8").read()
        old = s
        home = rel == "index.html"
        legal = rel.split("/")[0] in ("podminky", "nakupy", "soukromi", "smazani-uctu", "podpora")
        path = None if rel in ("index.html", "404.html") else "/" + rel.replace("index.html", "")
        nav = top_nav(path, get=not home)
        if '<nav class="top"' in s:
            s = re.sub(r'<nav class="top".*?</nav>', lambda m: nav, s, count=1, flags=re.S)
        elif not home:
            # za hlavičku: před první <nav> (právní stránky), jinak před obsah
            anchor = "<nav>" if "\n<nav>" in s else '<div class="wrap">'
            s = s.replace("\n" + anchor, "\n" + nav + "\n" + anchor, 1)
        s = re.sub(r"<footer>.*?</footer>", lambda m: footer(legal), s, count=1, flags=re.S)
        if "/assets/js/web.js" not in s:
            s = s.replace("</body>", '<script src="/assets/js/web.js" defer></script>\n</body>', 1)
        if s != old:
            open(full, "w", encoding="utf-8").write(s)
            done.append(rel)
    return done


def sitemap():
    def lastmod(rel):
        out = subprocess.run(["git", "log", "-1", "--format=%cs", "--", rel], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        return out or datetime.date.today().isoformat()
    today = datetime.date.today().isoformat()
    static = ["", "podminky/", "nakupy/", "soukromi/", "smazani-uctu/", "podpora/"]
    if os.path.isdir(os.path.join(ROOT, "nahlasit-chybu")):
        static.append("nahlasit-chybu/")
    gen = ["kviz/", "slepa-mapa/", "slepa-mapa/kraje-cr/", "pro-ucitele/"] + [f"kviz/{k['slug']}/" for k in KVIZY]
    gen += ["denni-hry/", "denni-mapa/", "kde-to-je/", "erb-dne/", "ze-vzduchu/", "kviz-tydne/", "slepa-mapa/evropa/", "slepa-mapa/reky-cr/"]
    urls = [(p, lastmod(p + "index.html") if p else lastmod("index.html")) for p in static]
    urls[0] = ("", today)
    urls += [(p, today) for p in gen]
    body = "\n".join(f"  <url><loc>{SITE}/{p}</loc><lastmod>{d}</lastmod></url>" for p, d in urls)
    write("sitemap.xml", f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}\n</urlset>\n')


if __name__ == "__main__":
    for k in KVIZY:
        quiz_page(k)
    hub_page()
    map_page()
    teachers_page()
    maps_hub()
    sitemap()
    print("lišta a patička:", ", ".join(sync_chrome()) or "beze změny")
    print("hotovo:", len(KVIZY), "kvízy, rozcestník, slepá mapa, pro učitele, sitemap")
