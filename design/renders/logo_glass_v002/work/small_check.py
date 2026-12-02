import cv2, numpy as np, sys
src, dst = sys.argv[1], sys.argv[2]
heights = [int(h) for h in (sys.argv[3] if len(sys.argv) > 3 else '24,32,48').split(',')]
im=cv2.imread(src,cv2.IMREAD_UNCHANGED).astype(np.float32)/65535
h,w=im.shape[:2]
# crop to alpha bbox first, like the delivered file
a=im[:,:,3]; ys,xs=np.nonzero(a>0.002); im=im[ys.min():ys.max()+1, xs.min():xs.max()+1]
h,w=im.shape[:2]
rows=[]
for H in heights:
    W=round(w*H/h)
    pm=im.copy(); pm[:,:,:3]*=pm[:,:,3:4]
    s=cv2.resize(pm,(W,H),interpolation=cv2.INTER_AREA)
    a=s[:,:,3:4]
    row=[]
    for bg in (1.0, 0.95, 0.85):
        out=s[:,:,:3]+bg*(1-a)
        t=np.clip(out*255+0.5,0,255).astype(np.uint8)
        pad=np.full((H+12,W+12,3),int(bg*255),np.uint8); pad[6:6+H,6:6+W]=t
        row.append(pad)
    r=np.hstack(row)
    rows.append(cv2.resize(r,None,fx=3,fy=3,interpolation=cv2.INTER_NEAREST))
    cv2.imwrite(dst.replace('.png','_%dpx_1x.png'%H), r)
Wmax=max(r.shape[1] for r in rows)
sheet=np.vstack([np.pad(r,((0,6),(0,Wmax-r.shape[1]),(0,0)),constant_values=128) for r in rows])
cv2.imwrite(dst,sheet)
