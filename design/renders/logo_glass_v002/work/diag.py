import json, cv2, numpy as np, sys, importlib.util
spec=importlib.util.spec_from_file_location('tw','trace_wordmark.py'); tw=importlib.util.module_from_spec(spec); spec.loader.exec_module(tw)
d=json.load(open('work/wordmark_trace.json'))
g=cv2.imread(tw.REF,cv2.IMREAD_GRAYSCALE)
spots=[tuple(map(float,s.split(','))) for s in sys.argv[1:]]
Z=8; R=14
tiles=[]
for (x,y) in spots:
    x0,y0=int(x-R),int(y-R)
    crop=g[y0:y0+2*R,x0:x0+2*R]
    big=cv2.cvtColor(cv2.resize(crop,None,fx=Z,fy=Z,interpolation=cv2.INTER_NEAREST),cv2.COLOR_GRAY2BGR)
    big=(big*0.5+100).astype(np.uint8)
    for c in d['contours']:
        pp=tw.flatten(c['segs'],64)
        q=np.round((pp-[x0,y0]+0.5)*Z-0.5).astype(np.int32)
        cv2.polylines(big,[q],True,(0,0,255),1,cv2.LINE_AA)
        for s in c['segs']:
            p=np.round((np.array(s[0])-[x0,y0]+0.5)*Z-0.5).astype(int)
            cv2.circle(big,tuple(p),3,(255,0,0),-1)
    cv2.putText(big,f"{x:.0f},{y:.0f}",(4,14),cv2.FONT_HERSHEY_SIMPLEX,0.45,(0,128,0),1)
    tiles.append(big)
rows=[np.hstack(tiles[i:i+4]+[np.zeros_like(tiles[0])]*(4-len(tiles[i:i+4]))) for i in range(0,len(tiles),4)]
cv2.imwrite('work/diag.png',np.vstack(rows))
