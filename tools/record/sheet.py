"""python tools/record/sheet.py <name> <out.png>: 12 evenly spaced frames of public/video/<name>.mp4, to review a recording"""
import sys, cv2, numpy as np
v = cv2.VideoCapture(f"public/video/{sys.argv[1]}.mp4"); n = int(v.get(7)); fps = v.get(5); cells = []
for i in range(12):
    f = int((i + 0.5) * n / 12); v.set(1, f); ok, im = v.read(); im = cv2.resize(im, (520, 325), interpolation=cv2.INTER_AREA)
    cv2.putText(im, f"{f/fps:.1f}s", (8, 318), 0, 0.6, (0, 200, 255), 2); cells.append(im)
cv2.imwrite(sys.argv[2], np.vstack([np.hstack(cells[r * 3 : r * 3 + 3]) for r in range(4)]))
