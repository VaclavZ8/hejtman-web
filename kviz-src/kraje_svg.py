import json, math, sys
d=json.load(open(sys.argv[1]))
NAMES={'CZ-US':('ustecky','Ústecký kraj','Ústí nad Labem'),'CZ-LI':('liberecky','Liberecký kraj','Liberec'),
'CZ-KA':('karlovarsky','Karlovarský kraj','Karlovy Vary'),'CZ-PL':('plzensky','Plzeňský kraj','Plzeň'),
'CZ-JC':('jihocesky','Jihočeský kraj','České Budějovice'),'CZ-KR':('kralovehradecky','Královéhradecký kraj','Hradec Králové'),
'CZ-OL':('olomoucky','Olomoucký kraj','Olomouc'),'CZ-PA':('pardubicky','Pardubický kraj','Pardubice'),
'CZ-MO':('moravskoslezsky','Moravskoslezský kraj','Ostrava'),'CZ-JM':('jihomoravsky','Jihomoravský kraj','Brno'),
'CZ-ZL':('zlinsky','Zlínský kraj','Zlín'),'CZ-VY':('vysocina','Kraj Vysočina','Jihlava'),
'CZ-ST':('stredocesky','Středočeský kraj','Praha'),'CZ-PR':('praha','Hlavní město Praha','Praha')}
CITY={'praha':(50.0755,14.4378),'jihomoravsky':(49.1951,16.6068),'moravskoslezsky':(49.8209,18.2625),'plzensky':(49.7384,13.3736),
'liberecky':(50.7663,15.0543),'olomoucky':(49.5938,17.2509),'jihocesky':(48.9745,14.4743),'kralovehradecky':(50.2092,15.8328),
'ustecky':(50.6607,14.0323),'pardubicky':(50.0343,15.7812),'zlinsky':(49.2265,17.6707),'vysocina':(49.3961,15.5912),'karlovarsky':(50.2319,12.8720)}
K=math.cos(math.radians(49.8))
LON0,LAT1=12.05,51.10; S=1000/((18.90-12.05)*K)
def P(lon,lat): return ((lon-LON0)*K*S, (LAT1-lat)*S)
def dp(pts,eps):
    if len(pts)<3: return pts
    a,b=pts[0],pts[-1]; dmax=0; idx=0
    for i in range(1,len(pts)-1):
        x,y=pts[i]; 
        num=abs((b[1]-a[1])*x-(b[0]-a[0])*y+b[0]*a[1]-b[1]*a[0]); den=math.hypot(b[0]-a[0],b[1]-a[1]) or 1
        dd=num/den
        if dd>dmax: dmax,idx=dd,i
    if dmax>eps: return dp(pts[:idx+1],eps)[:-1]+dp(pts[idx:],eps)
    return [a,b]
SHORT={'praha':'Praha','stredocesky':'Středočeský','jihocesky':'Jihočeský','plzensky':'Plzeňský','karlovarsky':'Karlovarský',
'ustecky':'Ústecký','liberecky':'Liberecký','kralovehradecky':'Královéhradecký','pardubicky':'Pardubický','vysocina':'Vysočina',
'jihomoravsky':'Jihomoravský','olomoucky':'Olomoucký','zlinsky':'Zlínský','moravskoslezsky':'Moravskoslezský'}
# Ruční posun popisků tam, kde těžiště leží špatně (Středočeský obklopuje Prahu).
NUDGE={'stredocesky':(0,48),'olomoucky':(-28,-24),'praha':(0,4)}
def centroid(pts):
    a=cx=cy=0
    for (x1,y1),(x2,y2) in zip(pts,pts[1:]+pts[:1]):
        c=x1*y2-x2*y1; a+=c; cx+=(x1+x2)*c; cy+=(y1+y2)*c
    a*=0.5
    return (cx/(6*a), cy/(6*a), abs(a))
out=[]; maxy=0
for f in d['features']:
    iso=f['properties']['iso_3166_2']; slug,name,city=NAMES[iso]
    g=f['geometry']; polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    path=''; best=(0,0,0)
    for poly in polys:
        c=centroid([P(*q[:2]) for q in poly[0]])
        if c[2]>best[2]: best=c
        for ring in poly:
            pts=[P(*c[:2]) for c in ring]; maxy=max(maxy,max(p[1] for p in pts))
            h=len(pts)//2
            s=dp(pts[:h+1],0.9)[:-1]+dp(pts[h:],0.9)
            if len(s)<4: continue
            path+='M'+'L'.join(f'{x:.1f},{y:.1f}' for x,y in s)+'Z'
    nx,ny=NUDGE.get(slug,(0,0))
    out.append({'slug':slug,'name':name,'short':SHORT[slug],'city':city,'lx':best[0]+nx,'ly':best[1]+ny,'d':path,'c':P(CITY.get(slug,CITY['praha'])[1],CITY.get(slug,CITY['praha'])[0])})
order=['praha','stredocesky','jihocesky','plzensky','karlovarsky','ustecky','liberecky','kralovehradecky','pardubicky','vysocina','jihomoravsky','olomoucky','zlinsky','moravskoslezsky']
out.sort(key=lambda o: order.index(o['slug']))
# stredocesky first drawn under praha: draw praha last
json.dump({'h':round(maxy+4),'kraje':out},open(sys.argv[2],'w'),ensure_ascii=False)
print(round(maxy), sum(len(o['d']) for o in out))
