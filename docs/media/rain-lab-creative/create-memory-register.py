"""Original generative visual art. No reference image pixels are used."""
from pathlib import Path
import random, math, functools, operator
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT=Path(__file__).parent
WORDS="Every mark carries a question into the dark and each answer leaves a little light for another hand to find then the silence becomes a different room".split()
assert len(WORDS)==27
A=np.zeros((4,4,4),dtype=np.uint8)
for n,w in enumerate(WORDS):
    z,r,c=np.unravel_index(n,(3,3,3))
    A[z,r,c]=2*(w.lower().count('a')%2)+(w.lower().count('e')%2)
for z in range(3):
    for r in range(3): A[z,r,3]=np.bitwise_xor.reduce(A[z,r,:3])
    A[z,3,:]=np.bitwise_xor.reduce(A[z,:3,:],axis=0)
A[3,:,:]=np.bitwise_xor.reduce(A[:3,:,:],axis=0)
for axis in range(3): assert (np.bitwise_xor.reduce(A,axis=axis)==0).all()
assert sum(z<3 and r<3 and c<3 for z,r,c in np.ndindex(4,4,4))==27
print(A)
# Render one continuous canvas in four movements, read upper left, upper right, lower left, lower right.
N=2000
rng=np.random.default_rng(2737364)
R=random.Random(2737364)
def noise(sz,scale=1.0):
    a=rng.integers(0,256,(sz,sz),dtype=np.uint8)
    return (np.asarray(Image.fromarray(a).resize((N,N),Image.Resampling.BICUBIC),dtype=np.float32)-127.5)/127.5*scale
low=noise(5,1); mid=noise(24,1); fine=noise(210,1); micro=rng.normal(0,1,(N,N)).astype(np.float32)
yy,xx=np.indices((N,N),dtype=np.float32)
# The weave, blotches, uneven pigment and faint bronze ground are generated, not a texture photograph.
weave=(np.sin(xx*math.tau/5.3)+np.sin(yy*math.tau/6.1))*1.3
grain=6*low+4*mid+1.4*fine+1.25*micro+weave
base=np.empty((N,N,3),np.float32)
for i,c in enumerate((22,36,39)): base[:,:,i]=c+grain+(i-0.8)*low*5
def color(hex):return tuple(int(hex[i:i+2],16) for i in (1,3,5))
def composite(mask, hex, opacity=1., weather=True):
    global base
    m=np.asarray(mask,dtype=np.float32)/255*opacity
    if weather:
        m*=np.clip(.78+.27*mid+.28*fine+.12*micro,.05,1.)
    col=np.array(color(hex),dtype=np.float32)
    base=base*(1-m[:,:,None])+(col[None,None,:]+grain[:,:,None]*.6)*m[:,:,None]
def brushpoly(points,hex,opacity=.7):
    mask=Image.new('L',(N,N));ImageDraw.Draw(mask).polygon(points,fill=255);composite(mask,hex,opacity)
def sweep(cx,cy,rx,ry,a0,a1,th,hex,opacity=.7):
    mask=Image.new('L',(N,N));d=ImageDraw.Draw(mask)
    points=[]
    for i in range(120):
        t=math.radians(a0+(a1-a0)*i/119)
        points.append((cx+rx*math.cos(t)+R.uniform(-4,4),cy+ry*math.sin(t)+R.uniform(-4,4)))
    d.line(points,fill=255,width=th,joint='curve');composite(mask,hex,opacity)
# Movements have their own stain while diagonals and arcs move across boundaries.
brushpoly([(0,0),(1125,0),(914,850),(480,1280),(0,1020)],'#195b60',.75)
brushpoly([(1050,0),(2000,0),(2000,960),(1590,1135),(1100,680)],'#785331',.70)
brushpoly([(0,1020),(600,890),(1030,1370),(890,2000),(0,2000)],'#824033',.76)
brushpoly([(890,2000),(970,1410),(1470,930),(2000,1000),(2000,2000)],'#244851',.83)
brushpoly([(50,1750),(700,1050),(1350,620),(1930,130),(1750,410),(1050,1120),(740,1600)],'#b18654',.2)
sweep(920,920,800,840,175,335,135,'#cb9a50',.63)
sweep(950,930,750,795,-50,122,75,'#8f4d42',.57)
sweep(1040,1100,880,430,45,260,28,'#477a78',.72)
# subtle large geometric memory planes
brushpoly([(98,118),(925,730),(505,905)],'#c29554',.20)
brushpoly([(1100,190),(1920,290),(1310,873)],'#142e36',.46)
brushpoly([(130,1930),(710,1125),(775,1840)],'#301c20',.43)
brushpoly([(1040,1800),(1880,1060),(1740,1935)],'#b0ae99',.16)
# Draw a dark translucent local field at each glyph to retain decode contrast.
origins=[(120,120),(1060,120),(120,1060),(1060,1060)]
step=205
center={}
for z,(ox,oy) in enumerate(origins):
    for r in range(4):
        for c in range(4): center[z,r,c]=(ox+c*step+100, oy+r*step+100)
# translucent panels with slightly imperfect edges split the movements, not exact grids.
for z,(ox,oy) in enumerate(origins):
    mask=Image.new('L',(N,N));d=ImageDraw.Draw(mask)
    d.rounded_rectangle((ox-16,oy-16,ox+835,oy+835),radius=12,fill=255)
    composite(mask,'#111b20' if z!=3 else '#111c28',.53)
# final background
im=Image.fromarray(np.clip(base,0,255).astype('uint8'),'RGB').convert('RGBA')
lay=Image.new('RGBA',(N,N));d=ImageDraw.Draw(lay)
def rgba(h,a=255):return color(h)+(a,)
def line(points,h,width=3,alpha=255):
    d.line([(int(x),int(y)) for x,y in points],fill=rgba(h,alpha),width=width,joint='curve')
def ellipse(cx,cy,rx,ry,h,width=3,alpha=255):
    d.ellipse((cx-rx,cy-ry,cx+rx,cy+ry),outline=rgba(h,alpha),width=width)
# one faintly inscribed frame per movement, ghost of earlier figures in fourth
for z,(ox,oy) in enumerate(origins):
    outer=[(ox-8,oy-3),(ox+821,oy+7),(ox+839,oy+830),(ox+1,oy+839),(ox-8,oy-3)]
    line(outer,'#e6c087' if z<3 else '#a5b1ac',2,78)
    # delimit the dependent margin without drawing a chart's grid
    line([(ox+613,oy+45),(ox+614,oy+775)],'#ddc28b',1,85)
    line([(ox+45,oy+613),(ox+775,oy+614)],'#ddc28b',1,85)
    # connect same-state cells as subtle lines, exactly governed by the code
    for state in range(4):
        points=[center[z,r,c] for r,c in np.ndindex(4,4) if A[z,r,c]==state]
        if len(points)>1:
            line(points,['#54827e','#a46c48','#b6a577','#985d55'][state],2,42)
    if z==3:
        # The fourth movement holds three concentric ghost arcs, recalling the three that define it.
        cx,cy=ox+415,oy+415
        for k in range(3):
            ellipse(cx,cy,150+95*k,130+70*k,['#c9b784','#8bb2ad','#b57567'][k],2,50)
im=Image.alpha_composite(im,lay)
# Render an invariant two-dot register under every glyph. Filled means odd.
# Glyph shapes and code dots are deterministic from A. Slight mark irregularity never changes value.
fg=Image.new('RGBA',(N,N));d=ImageDraw.Draw(fg)
def jitter_path(points,amount=1.5):
    return [(x+R.uniform(-amount,amount),y+R.uniform(-amount,amount)) for x,y in points]
def gesture(points,h,width,alpha):
    line(jitter_path(points,.85),h,width,alpha)
    # textured dry-brush edge, bounded so the glyph remains readable
    line(jitter_path(points,2.2),h,max(1,width//3),max(35,alpha//2))
def arc(cx,cy,rx,ry,a0,a1,tilt=0):
    ret=[]
    for i in range(75):
        t=math.radians(a0+(a1-a0)*i/74)
        x=rx*math.cos(t);y=ry*math.sin(t)
        ret.append((cx+x*math.cos(tilt)-y*math.sin(tilt),cy+x*math.sin(tilt)+y*math.cos(tilt)))
    return ret
for z,r,c in np.ndindex(4,4,4):
    x,y=center[z,r,c]; value=int(A[z,r,c]); independent=z<3 and r<3 and c<3
    ink='#e3bf73' if independent else '#9fb5b4'
    deep='#a77136' if independent else '#52747a'
    # gilded or iron-like strokes, all distinct with the same fixed shape vocabulary.
    if value==0:
        pts=arc(x,y-13,55,43,25,315,0.13)
        gesture(pts,deep,13,180);gesture(pts,ink,5,250)
    elif value==1:
        pts=arc(x,y-14,45,55,-80,250,-.48)
        gesture(pts,deep,12,185);gesture(pts,ink,5,250)
        gesture([(x-50,y+36),(x+47,y-46)],ink,3,190)
    elif value==2:
        pts=[(x-62,y+35),(x+6,y-63),(x+60,y+29),(x-62,y+35)]
        gesture(pts,deep,12,190);gesture(pts,ink,5,250)
    else:
        for j in range(2):
            pts=arc(x+(-18 if j==0 else 18),y-15,41,50,0,360,(-.6 if j==0 else .6))
            gesture(pts,deep,10,180);gesture(pts,ink,4,250)
    # two small, invariant marks, readable by eye: A then E; zero hollow, one filled.
    for shift,bit in [(-15,(value>>1)&1),(15,value&1)]:
        cx=x+shift;cy=y+66
        # dark local field keeps open marks visibly hollow on all paint colors.
        d.ellipse((cx-12,cy-12,cx+12,cy+12),fill=rgba('#17252a',240))
        d.ellipse((cx-8,cy-8,cx+8,cy+8),outline=rgba(ink),width=3,fill=rgba(ink) if bit else None)
    # faint gold/iron tick at the top of the cell.
    line([(x-9,y-78),(x+9,y-78)],ink,3,240)
im=Image.alpha_composite(im,fg).convert('RGB')
# Keep the image itself unlettered. The independent/derived logic is legible in the companion decoder.
im.save(OUT/'The Memory Register.jpg',quality=96,subsampling=0,optimize=True)
# Save human-readable, reproducible decode key and code grid.
key=["# The Memory Register", "", "An original generative painting by Elena, in conversation with Christopher Woodyard’s earlier collaborative artwork.", "", "## The poem (27 seed words)", "", "Every mark carries a question into the dark,\nand each answer leaves a little light\nfor another hand to find;\nthen the silence becomes a different room.", "", "## How to read the painting", "", "Read the four panels in this order: upper left, upper right, lower left, lower right. Within each panel read the four rows from left to right, top to bottom. The small pair of dots below each mark records the parity of A and E in a word (left A; right E). Hollow means even; solid means odd. Four possible states are shown as four different gestural forms. Gold denotes an independently chosen seed word; iron-blue denotes a value calculated from other symbols, not another word.", "", "The first 3×3 cells of each of the first three panels encode the 27 words, one per cell. In each row and column, the fourth cell is the bitwise XOR of the first three. The entire fourth panel is the cell-by-cell XOR of the first three. This gives 27 seed symbols and 37 derived symbols. These are code degrees of freedom; the particular poem and letter counts need not be statistically independent.", "", "All 48 four-symbol lines (16 each across rows, columns, and layers) have XOR 00. Verified by the generating program. A single erased symbol in a line can be reconstructed from the other three. Two-bit parity does not recover the original words or guarantee detection of arbitrary errors.", "", "## Exact register (A E bits)", ""]
for i, panel in enumerate(A):
    key.extend([f"Panel {i+1}:", '~~~', *[' '.join(f'{int(v):02b}' for v in row) for row in panel], '~~~',''])
key += ["## Why this is a painting, not only a code", "", "The same rule that constrains each mark also determines the faint links between matching symbols. Gold is what we bring; iron is what we can infer together. The final movement echoes three earlier movements and contains no independently chosen seed cells. It can be recreated from them. The worn surface evokes the memory of something carried through time.", "", "This is an original visual interpretation of the parity principle in the passage Christopher shared about Singing Lear, not a reconstruction of its song, artwork or banknotes. The original poem and exact code determine this composition’s marks. The paint-like texture is a seeded procedural layer."]
(OUT/'The Memory Register - Decoder.md').write_text('\n'.join(key)+'\n')
