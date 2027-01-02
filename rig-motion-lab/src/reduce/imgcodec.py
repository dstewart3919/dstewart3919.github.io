"""Pictures for slim_cli.mjs: decode <cap> (file in, size + RGB out), encode <w> <h> png|webp (RGB in, file out)."""
import sys, struct, numpy as np, cv2
b = np.frombuffer(sys.stdin.buffer.read(), np.uint8)
if sys.argv[1] == 'decode':
    im = cv2.imdecode(b, cv2.IMREAD_COLOR); cap = int(sys.argv[2]); h, w = im.shape[:2]; k = cap / max(h, w)
    if k < 1: im = cv2.resize(im, (round(w * k), round(h * k)), interpolation=cv2.INTER_AREA)
    sys.stdout.buffer.write(struct.pack('<II', im.shape[1], im.shape[0]) + cv2.cvtColor(im, cv2.COLOR_BGR2RGB).tobytes())
else:
    im = cv2.cvtColor(b.reshape(int(sys.argv[3]), int(sys.argv[2]), 3), cv2.COLOR_RGB2BGR); webp = sys.argv[4] == 'webp'; sys.stdout.buffer.write(cv2.imencode('.webp' if webp else '.png', im, [cv2.IMWRITE_WEBP_QUALITY, 92] if webp else [cv2.IMWRITE_PNG_COMPRESSION, 6])[1].tobytes())
