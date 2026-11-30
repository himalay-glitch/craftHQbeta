import cv2, numpy as np, sys
# preview.py in.png out.png [bg: white|grey|checker] [maxw]
src, dst = sys.argv[1], sys.argv[2]
bgm = sys.argv[3] if len(sys.argv) > 3 else 'white'
maxw = int(sys.argv[4]) if len(sys.argv) > 4 else 0
im = cv2.imread(src, cv2.IMREAD_UNCHANGED).astype(np.float32)
im /= 65535.0 if im.max() > 255 else 255.0
if im.shape[2] == 4:
    a = im[:, :, 3:4]; rgb = im[:, :, :3]
    h, w = a.shape[:2]
    if bgm == 'checker':
        yy, xx = np.mgrid[0:h, 0:w]
        bg = (((yy // 16 + xx // 16) % 2) * 0.15 + 0.75)[:, :, None].repeat(3, 2)
    elif bgm == 'grey':
        bg = np.full((h, w, 3), 0.5, np.float32)
    elif bgm == 'dark':
        bg = np.full((h, w, 3), 0.1, np.float32)
    else:
        bg = np.ones((h, w, 3), np.float32)
    out = rgb * a + bg * (1 - a)
else:
    out = im
if maxw and out.shape[1] > maxw:
    s = maxw / out.shape[1]
    out = cv2.resize(out, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
cv2.imwrite(dst, np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8))
