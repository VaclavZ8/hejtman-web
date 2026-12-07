"""Zjistí podklady denních her z Wikipedie a Wikidat: souřadnice, obrázek, autora a licenci.

Spuštění z kořene repa:  python3 -I tools-src/denni/zjisti.py
Čte seznam.json, píše data.json (a doplňuje jen to, co chybí, takže jde pustit znovu).
Čte běžné HTML stránky (API Wikimedie bývá z cloudu omezené), mezi dotazy čeká.
Obrázky se nestahují: web je načítá z Wikimedia Commons (hotlink je povolený) s uvedením autora a licence.
"""
import hashlib, html, json, os, re, sys, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
UA = 'HejtmanWebBuild/1.0 (+https://hejtman.eu/podpora/)'
REDO = '--znovu' in sys.argv  # znovu načíst autory a licence všech souborů
FREE = re.compile(r'^(CC BY|CC-BY|CC0|Public domain|PD|FAL|Free Art|Copyrighted free use)', re.I)

def get(url, tries=5):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                time.sleep(1.2)
                return r.read().decode('utf-8', 'replace')
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            print('  ', e.code, url[:100]); time.sleep(10 * (i + 1))
        except Exception as e:  # noqa: BLE001
            print('  ', e, url[:100]); time.sleep(5 * (i + 1))
    return None

def wiki(title):
    return get('https://cs.wikipedia.org/wiki/' + urllib.parse.quote(title.replace(' ', '_')))

def article(title):
    s = wiki(title)
    if not s:
        return {'error': 'stránka nenalezena'}
    c = re.search(r'"wgCoordinates":\{"lat":([-0-9.]+),"lon":([-0-9.]+)\}', s)
    q = re.search(r'"wgWikibaseItemId":"(Q\d+)"', s)
    img = re.search(r'og:image" content="https://[a-z.]+/wikipedia/commons/thumb/([0-9a-f])/([0-9a-f]{2})/([^/"]+)/', s)
    dis = 'rozcestník' in s[:200000] and 'Rozcestníky' in s
    return {'lat': float(c.group(1)) if c else None, 'lon': float(c.group(2)) if c else None,
            'qid': q.group(1) if q else None, 'image': urllib.parse.unquote(img.group(3)) if img else None,
            'disambiguation': dis}

def file_meta(name):
    s = wiki('Soubor:' + name)
    if not s:
        return {'error': 'soubor nenalezen'}
    lic = [x.strip() for x in re.findall(r'licensetpl_short[^>]*>([^<]*)<', s)]
    urls = re.findall(r'class="licensetpl_link"[^>]*>([^<]*)<', s)
    aut = ''
    i = s.find('id="fileinfotpl_aut"')
    if i >= 0:
        j = s.find('</td>', i) + 5
        st = s.find('<td', j)
        depth, pos, k = 0, st, len(s)
        for m in re.finditer(r'<(/?)td\b', s[st:]):
            depth += -1 if m.group(1) else 1
            if depth == 0:
                k = st + m.start(); break
        cell = s[st:k]
        cell = re.sub(r'<(style|script)[^>]*>.*?</\1>', '', cell, flags=re.S)
        aut = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', cell))).strip()
        aut = re.sub(r'\s*<?\s*(td|tr)\s*$', '', aut).strip(' |·-')
        if len(aut) > 80:
            m = re.search(r'credit (?:me|the author|the photographer) as:?\s*(.+?)(?:\s\.|\.\s|$)', aut, re.I) or \
                re.search(r'(?:work|photo|photograph) (?:by|of)\s+(.+?)\s*\.', aut, re.I)
            aut = m.group(1).strip() if m and len(m.group(1)) <= 80 else ''
    free = [l for l in lic if FREE.search(l)]
    pick = free[0] if free else (lic[0] if lic else '?')
    lurl = ''
    if pick in lic and lic.index(pick) < len(urls):
        lurl = urls[lic.index(pick)]
    return {'license': pick, 'license_url': lurl, 'free': bool(free), 'author': aut[:120] or 'neuveden'}

def thumb(name, w):
    n = name.replace(' ', '_')
    h = hashlib.md5(n.encode()).hexdigest()
    q = urllib.parse.quote(n)
    suffix = '.png' if n.lower().endswith('.svg') else ''
    return f'https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{w}px-{q}{suffix}'

def main():
    seznam = json.load(open(os.path.join(HERE, 'seznam.json'), encoding='utf-8'))
    path = os.path.join(HERE, 'data.json')
    data = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    A = data.setdefault('clanky', {})
    F = data.setdefault('soubory', {})
    E = data.setdefault('znaky', {})
    save = lambda: json.dump(data, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    titles = [t for _, t in seznam['mapa']] + [t for _, t in seznam['foto']] + seznam['erb'] + [t for _, t in seznam['vzduch']]
    foto_titles = {t for _, t in seznam['foto']}
    for t in dict.fromkeys(titles):
        if t in A and 'error' not in A[t] and A[t].get('lat') is not None and (t not in foto_titles or A[t].get('image')):
            continue
        if t not in A or 'error' in A[t]:
            A[t] = article(t); print('článek', t, A[t])
        a = A[t]
        if a.get('qid') and (a.get('lat') is None or (t in foto_titles and not a.get('image'))) and not a.get('disambiguation'):
            s = get(f'https://www.wikidata.org/wiki/Special:EntityData/{a["qid"]}.json')
            if s:
                cl = json.loads(s)['entities'][a['qid']]['claims']
                if a.get('lat') is None and cl.get('P625'):
                    v = cl['P625'][0]['mainsnak'].get('datavalue', {}).get('value') or {}
                    a['lat'], a['lon'] = v.get('latitude'), v.get('longitude')
                if not a.get('image') and cl.get('P18'):
                    a['image'] = cl['P18'][0]['mainsnak'].get('datavalue', {}).get('value')
                print('wikidata', t, a)
        save()
    for _, t in seznam['foto']:
        img = A.get(t, {}).get('image')
        if img and (img not in F or F[img].get('author') == 'neuveden' or '<' in F[img].get('author', '') or REDO):
            F[img] = file_meta(img); print('soubor', img, F[img]); save()
    for t in seznam['erb']:
        q = A.get(t, {}).get('qid')
        if q and q not in E:
            s = get(f'https://www.wikidata.org/wiki/Special:EntityData/{q}.json')
            fn = None
            if s:
                cl = json.loads(s)['entities'][q]['claims'].get('P94') or []
                cl = sorted(cl, key=lambda c: c.get('rank') != 'preferred')
                fn = cl[0]['mainsnak'].get('datavalue', {}).get('value') if cl else None
            E[q] = fn; print('znak', t, fn); save()
        fn = E.get(q)
        if fn and (fn not in F or REDO):
            F[fn] = file_meta(fn); print('soubor', fn, F[fn]); save()
    for f in F:
        F[f]['w1280'] = thumb(f, 1280); F[f]['w640'] = thumb(f, 640); F[f]['w500'] = thumb(f, 500)
    save(); print('HOTOVO')

if __name__ == '__main__':
    sys.exit(main())
