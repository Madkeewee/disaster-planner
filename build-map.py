import json, math
with open('roads.geojson', encoding='utf8') as f:
    source=json.load(f)
roads=[]
for feature in source.get('features',[]):
    p=feature.get('properties') or {}
    g=feature.get('geometry') or {}
    if not p.get('highway') or g.get('type')!='LineString':
        continue
    coords=g['coordinates']
    if len(coords)<2:
        continue
    # Preserve endpoints and bends at roughly 5 metre resolution.
    points=[coords[0]]
    for xy in coords[1:-1]:
        if math.hypot((xy[0]-points[-1][0])*81, (xy[1]-points[-1][1])*111)>=0.005:
            points.append(xy)
    points.append(coords[-1])
    roads.append([p['highway'],p.get('name',''),[[round(x,5),round(y,5)] for x,y,*rest in points]])
with open('canterbury-roads.json','w',encoding='utf8') as f:
    json.dump({'attribution':'© OpenStreetMap contributors','roads':roads},f,separators=(',',':'),ensure_ascii=False)
print('Roads:',len(roads))
if not roads: raise RuntimeError('No roads extracted')
