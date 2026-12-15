"""python src/vehicle/maskdbg.py out.jpg v031 [v034 ...] : sheet with each view's foreground mask outlined (green) and its box (red)"""
import sys, os, cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tmpl, vbuild as VB, vspecs
rows = []
for vid in sys.argv[2:]:
    cat = VB.rows()[vid]['category']; spec = dict(vspecs.VSPEC.get('_' + cat, {})); spec.update(vspecs.VSPEC.get(vid, {})); spec.setdefault('length', vspecs.LENGTH[cat])
    sh = tmpl.Sheet(vid, spec); im = sh.img.copy()
    for k, V in sh.v.items():
        cs, _ = cv2.findContours(V['m'].astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(im, cs, -1, (0, 255, 0), 2)
        cv2.rectangle(im, (V['x0'], V['y0']), (V['x1'], V['y1']), (0, 0, 255), 1)
    cv2.putText(im, vid, (10, 30), 0, 1, (0, 0, 255), 2); rows.append(cv2.resize(im, (768, int(768 * im.shape[0] / im.shape[1]))))
cv2.imwrite(sys.argv[1], np.vstack(rows))
