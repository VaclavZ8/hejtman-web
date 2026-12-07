import json, math
K=math.cos(math.radians(49.8)); LON0,LAT1=12.05,51.10; S=1000/((18.90-12.05)*K)
def P(lon,lat): return ((lon-LON0)*K*S, (LAT1-lat)*S)
def dp(pts,eps):
    if len(pts)<3: return pts
    a,b=pts[0],pts[-1]; dmax=0; idx=0
    for i in range(1,len(pts)-1):
        x,y=pts[i]; den=math.hypot(b[0]-a[0],b[1]-a[1]) or 1
        dd=abs((b[1]-a[1])*x-(b[0]-a[0])*y+b[0]*a[1]-b[1]*a[0])/den
        if dd>dmax: dmax,idx=dd,i
    if dmax>eps: return dp(pts[:idx+1],eps)[:-1]+dp(pts[idx:],eps)
    return [a,b]
def ring(pts,eps):
    h=len(pts)//2; return dp(pts[:h+1],eps)[:-1]+dp(pts[h:],eps)
out={}
kr=json.load(open('/home/user/hejtman-web/kviz-src/kraje.json'))
out['cz']={'h':kr['h'],'kraje':[{'slug':k['slug'],'name':k['name'],'d':k['d']} for k in kr['kraje']]}
# rivers
RIV={'Elbe':'Labe','Vltava':'Vltava','Morava':'Morava','Oder':'Odra','Dyje':'Dyje','Eger':'Ohře','Sázava':'Sázava','Svratka':'Svratka','Luzicka Nisa':'Lužická Nisa','Svitava':'Svitava'}
riv={}
for fn in ['/tmp/ne/rivers.geojson','/tmp/ne/rivers_eu.geojson']:
    for f in json.load(open(fn))['features']:
        n=f['properties'].get('name'); g=f['geometry']
        if n not in RIV or not g: continue
        ls=g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]
        for l in ls:
            seg=[]
            for lon,lat,*_ in l:
                if 11.9<lon<19.0 and 48.4<lat<51.2: seg.append(P(lon,lat))
                else:
                    if len(seg)>1: riv.setdefault(RIV[n],[]).append(seg)
                    seg=[]
            if len(seg)>1: riv.setdefault(RIV[n],[]).append(seg)
out['rivers']=[{'name':n,'d':''.join('M'+'L'.join(f'{x:.1f},{y:.1f}' for x,y in dp(s,0.8)) for s in segs)} for n,segs in riv.items()]
# europe
CS={'GBR':'Spojené království','UKR':'Ukrajina','CHE':'Švýcarsko','SWE':'Švédsko','ESP':'Španělsko','SVK':'Slovensko','SVN':'Slovinsko','SRB':'Srbsko','RUS':'Rusko','ROU':'Rumunsko','PRT':'Portugalsko','POL':'Polsko','NOR':'Norsko','NLD':'Nizozemsko','MNE':'Černá Hora','MDA':'Moldavsko','MKD':'Severní Makedonie','LUX':'Lucembursko','LTU':'Litva','LVA':'Lotyšsko','KOS':'Kosovo','ITA':'Itálie','IRL':'Irsko','ISL':'Island','HUN':'Maďarsko','GRC':'Řecko','DEU':'Německo','FRA':'Francie','FIN':'Finsko','EST':'Estonsko','DNK':'Dánsko','CZE':'Česko','HRV':'Chorvatsko','BGR':'Bulharsko','BIH':'Bosna a Hercegovina','BEL':'Belgie','BLR':'Bělorusko','AUT':'Rakousko','ALB':'Albánie','TUR':'Turecko','CYP':'Kypr','MLT':'Malta'}
NOTARGET={'RUS','TUR','MLT'}
KE=math.cos(math.radians(52)); L0,LT=-25,71.5; SE=1000/(70*KE)
def PE(lon,lat): return ((lon-L0)*KE*SE,(LT-lat)*SE)
eu=[]; bg=''
for f in json.load(open('/tmp/ne/adm0.geojson'))['features']:
    p=f['properties']; a=p['ADM0_A3']; g=f['geometry']
    polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    d=''
    for poly in polys:
        r=poly[0]
        if not any(-26<x<46 and 33<y<72 for x,y in r): continue
        pts=[PE(x,y) for x,y in r]; s=ring(pts,0.7)
        if len(s)<4: continue
        d+='M'+'L'.join(f'{x:.1f},{y:.1f}' for x,y in s)+'Z'
    if not d: continue
    if a in CS: eu.append({'code':a,'name':CS[a],'d':d,'target':a not in NOTARGET})
    else: bg+=d
H=round((LT-34)*SE)
out['europe']={'h':H,'countries':eu,'bg':bg}
json.dump(out,open('/tmp/gen/protodata.json','w'),ensure_ascii=False)
print({k:len(json.dumps(v)) for k,v in out.items()}, [r['name'] for r in out['rivers']], len(eu), H)
