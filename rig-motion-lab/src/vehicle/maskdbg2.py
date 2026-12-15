import sys, os, cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vbuild as VB, vseg
rows = []
for vid in sys.argv[2:]:
    im = cv2.imread(VB.sheet_of(vid)); fg, v = vseg.split_views2(im, {})
    for k, V in v.items():
        cs, _ = cv2.findContours(V['m'], cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(im, cs, -1, (0, 255, 0), 2)
    cv2.putText(im, vid, (10, 30), 0, 1, (0, 0, 255), 2); rows.append(cv2.resize(im, (768, int(768 * im.shape[0] / im.shape[1]))))
cv2.imwrite(sys.argv[1], np.vstack(rows))
