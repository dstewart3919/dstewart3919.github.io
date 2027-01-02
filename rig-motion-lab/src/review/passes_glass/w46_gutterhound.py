import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w46_gutterhound', base=GLASSBASE)
s = m.sel(mat=0, box=[[.012, .435, .19], [.06, .47, .30]]); b = m.image('base', 0); H_, S_, V_ = hsv(m); red = ((H_ < 18) | (H_ > 340)) & (S_ > .45) & (V_ > .25); k = cv2.dilate((red & (region(m, V_.shape, s) > 0)).astype(np.uint8), np.ones((9, 9))); print('stray eye texels', k.sum())
if k.sum(): m.set_image('base', cv2.inpaint(b, k, 7, cv2.INPAINT_TELEA), 0); e = m.image('emis', 0); e[cv2.resize(k, e.shape[1::-1], interpolation=0) > 0] = 0; m.set_image('emis', e, 0)      # a second painted eye on one side of the crown only
p, n = side(m, .410, .243, .014, (0, .1, .35)); eye(m, p, n, .0160, (1, .10, .04), 3.0, lid=(.045, .038, .02), sink=.3, squash=(1.2, 1))
organ(m, [0, .318, .374], [.053, .016, .015], (1, .12, .04), 2.2, light=dict(mode='breathe', rate=.4, amt=.4), face=(0, 0, 1), veins=11)      # wet gullet behind the teeth
m.save()
