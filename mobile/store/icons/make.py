"""Draws the candidate app icons as SVG. Run: python3 make.py, then rsvg-convert each file to PNG."""
import math, random
def svg(name, defs, body):
    open(f"{name}.svg","w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>{defs}</defs>{body}</svg>')
def rad(i, stops, extra=''):
    return f'<radialGradient id="{i}" {extra}>'+''.join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o,c,a in stops)+'</radialGradient>'
def lin(i, stops, extra='x1="0" y1="0" x2="0" y2="1"'):
    return f'<linearGradient id="{i}" {extra}>'+''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in stops)+'</linearGradient>'
BG='<rect width="1024" height="1024" fill="url(#bg)"/>'
night=lin('bg',[(0,'#1B2450'),(1,'#070A16')])
sun=[(0,'#FFF6C8',1),(.45,'#FFC53D',1),(1,'#F4581C',1)]

# 1 Flare pulse: a smooth flare curve (fast rise, slow decay) crossing the Sun
def flare(x):
    p=0
    for c,h,r,d in ((455,560,26,120),(180,95,20,55)):
        p+=h*(math.exp(-((x-c)/r)**2) if x<c else math.exp(-(x-c)/d))
    return 770-p
pts=' '.join(f'{x},{flare(x):.1f}' for x in range(-20,1046,3))
svg('1-flare-pulse', night+rad('s',sun,'cx=".42" cy=".36" r=".72"')+rad('g',[(0,'#FF9A2E',.75),(1,'#FF9A2E',0)]),
 BG+'<circle cx="512" cy="470" r="500" fill="url(#g)"/><circle cx="512" cy="470" r="300" fill="url(#s)"/>'
 f'<polyline points="{pts}" fill="none" stroke="#0A0E1E" stroke-width="92" stroke-linejoin="round"/><polyline points="{pts}" fill="none" stroke="#fff" stroke-width="46" stroke-linejoin="round"/>')

# 2 Coronal loops: magnetic arches standing on the Sun's edge
loops=''.join(f'<path d="M{512-w} 760 C{512-w*1.25} {760-h*1.3},{512+w*1.25} {760-h*1.3},{512+w} 760" fill="none" stroke="{c}" stroke-width="{s}" stroke-linecap="round"/>'
  for w,h,c,s in ((290,560,'#FF6A2B',38),(200,410,'#FFA02E',38),(110,255,'#FFE08A',38)))
svg('2-coronal-loops', lin('bg',[(0,'#160B2E'),(1,'#4A1238')])+rad('s',[(0,'#FFF3BE',1),(.8,'#FFB92E',1),(1,'#FF7A22',1)])+rad('g',[(0,'#FF7A22',.7),(1,'#FF7A22',0)]),
 BG+'<circle cx="512" cy="760" r="620" fill="url(#g)"/>'+loops+'<circle cx="512" cy="1500" r="800" fill="url(#s)"/>')

# 3 Corona: total eclipse with streamers
random.seed(4); rays=''
for i in range(48):
    a=i*math.pi/24; L=350+(125 if i%4==0 else 65 if i%2==0 else 20)+random.randint(-10,10); w=.055
    P=lambda r,t:f'{512+r*math.cos(t):.1f},{512+r*math.sin(t):.1f}'
    rays+=f'<polygon points="{P(250,a-w)} {P(L,a)} {P(250,a+w)}"/>'
svg('3-corona', rad('bg',[(0,'#3A2A7A',1),(1,'#080A1C',1)],'r=".75"')+rad('g',[(0,'#FFD36B',1),(.55,'#FFB13B',.9),(1,'#FF7A2E',0)]),
 BG+f'<circle cx="512" cy="512" r="470" fill="url(#g)"/><g fill="#FFF0BE">{rays}</g><circle cx="512" cy="512" r="276" fill="#fff"/><circle cx="512" cy="512" r="254" fill="#080A1C"/>')

# 4 Class dial: A-B-C-M-X scale as a ring round the Sun, needle dot on X
def arc(r,a,b):
    p=lambda t:(512+r*math.cos(math.radians(t)),512+r*math.sin(math.radians(t)))
    (x,y),(u,v)=p(a),p(b); return f'M{x:.1f} {y:.1f} A{r} {r} 0 0 1 {u:.1f} {v:.1f}'
cols=['#3E7BFA','#23C3C9','#6BD66B','#FFB52E','#FF4B3A']
seg=''.join(f'<path d="{arc(370,142+i*51+6,142+(i+1)*51-6)}" stroke="{c}" fill="none" stroke-width="84" stroke-linecap="butt"/>' for i,c in enumerate(cols))
ang=math.radians(142+4.5*51); 
svg('4-class-dial', night+rad('s',sun,'cx=".42" cy=".36" r=".72"'),
 BG+seg+'<circle cx="512" cy="512" r="215" fill="url(#s)"/>'+f'<circle cx="{512+370*math.cos(ang):.1f}" cy="{512+370*math.sin(ang):.1f}" r="66" fill="#fff"/>')

# 5 Sun to Earth: fronts leaving the Sun's limb toward a small Earth
fronts=''.join(f'<path d="{arc2}" fill="none" stroke="#FFC04A" stroke-opacity="{o}" stroke-width="34" stroke-linecap="round"/>' for arc2,o in
 [((lambda r:f'M{100+r*math.cos(-.95+.0):.1f} {924+r*math.sin(-1.22):.1f} A{r} {r} 0 0 1 {100+r*math.cos(-.35):.1f} {924+r*math.sin(-.35):.1f}')(r),o) for r,o in ()])
def fr(r,o):
    a,b=-math.pi/4-.42,-math.pi/4+.42; return f'<path d="M{r*math.cos(a):.1f} {1024+r*math.sin(a):.1f} A{r} {r} 0 0 1 {r*math.cos(b):.1f} {1024+r*math.sin(b):.1f}" fill="none" stroke="#FFC04A" stroke-opacity="{o}" stroke-width="38" stroke-linecap="round"/>'
svg('5-sun-to-earth', lin('bg',[(0,'#0B1C46'),(1,'#060814')])+rad('s',[(0,'#FFF6C8',1),(.6,'#FFC53D',1),(1,'#F4581C',1)])+rad('g',[(0,'#FF8A2A',.8),(1,'#FF8A2A',0)])+lin('e',[(0,'#8CE6FF'),(1,'#1E62E0')],'x1="0" y1="1" x2="1" y2="0"'),
 BG+'<circle cx="0" cy="1024" r="900" fill="url(#g)"/><circle cx="0" cy="1024" r="530" fill="url(#s)"/>'+fr(660,1)+fr(780,.7)+fr(900,.42)+'<circle cx="782" cy="242" r="112" fill="url(#e)"/>')
