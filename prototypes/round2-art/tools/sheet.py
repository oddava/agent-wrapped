import sys
from PIL import Image
d, out = sys.argv[1], sys.argv[2]
a=[Image.open(f'{d}/{f}') for f in ['a-opening.png','b-reveal.png','c-cliffhanger.png']]
v=Image.open(f'{d}/b-reveal-vertical.png').convert('RGB').resize((540,960))
S=Image.new('RGB',(960+20+540, 1640),'#222')
for i,im in enumerate(a): S.paste(im.convert('RGB').resize((960,540)),(0,i*550))
S.paste(v,(980,0)); S.save(out)
