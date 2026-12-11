import sys
from PIL import Image
# usage: montage.py out.png img1 img2 ... (each 1200x620 cmp) -> 2 columns at half size
ims=[Image.open(p).convert('RGB').resize((600,310)) for p in sys.argv[2:]]
cols=2; rows=(len(ims)+1)//2; W=Image.new('RGB',(600*cols,310*rows),(40,0,0))
for i,im in enumerate(ims): W.paste(im,((i%cols)*600,(i//cols)*310))
W.save(sys.argv[1])
