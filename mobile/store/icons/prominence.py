"""Variations on candidate 2: the same Sun and sky, different prominences."""
import math, random
D='''<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#160B2E"/><stop offset="1" stop-color="#4A1238"/></linearGradient>
<radialGradient id="s"><stop offset="0" stop-color="#FFF3BE"/><stop offset=".8" stop-color="#FFB92E"/><stop offset="1" stop-color="#FF7A22"/></radialGradient>
<radialGradient id="g"><stop offset="0" stop-color="#FF7A22" stop-opacity=".7"/><stop offset="1" stop-color="#FF7A22" stop-opacity="0"/></radialGradient>
<linearGradient id="p" gradientUnits="userSpaceOnUse" x1="0" y1="180" x2="0" y2="760"><stop offset="0" stop-color="#FF4F2B"/><stop offset=".55" stop-color="#FF8A2B"/><stop offset="1" stop-color="#FFD56B"/></linearGradient>
<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter>'''
def svg(n,body): open(f'2{n}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>{D}</defs><rect width="1024" height="1024" fill="url(#bg)"/><circle cx="512" cy="760" r="620" fill="url(#g)"/>{body}<circle cx="512" cy="1500" r="800" fill="url(#s)"/></svg>')
def st(d,c,w,o=1): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-opacity="{o}" stroke-linecap="round" stroke-linejoin="round"/>'
glow=lambda s:f'<g filter="url(#b)" opacity=".75">{s}</g>{s}'
def taper(P,w0,w1,n=80,wob=0):
    """A filled ribbon along a cubic whose width goes foot -> top -> foot."""
    L,R=[],[]
    for i in range(n+1):
        t=i/n;u=1-t
        x=u**3*P[0][0]+3*u*u*t*P[1][0]+3*u*t*t*P[2][0]+t**3*P[3][0]; y=u**3*P[0][1]+3*u*u*t*P[1][1]+3*u*t*t*P[2][1]+t**3*P[3][1]
        dx=3*u*u*(P[1][0]-P[0][0])+6*u*t*(P[2][0]-P[1][0])+3*t*t*(P[3][0]-P[2][0]); dy=3*u*u*(P[1][1]-P[0][1])+6*u*t*(P[2][1]-P[1][1])+3*t*t*(P[3][1]-P[2][1])
        m=math.hypot(dx,dy); w=(w0+(w1-w0)*math.sin(math.pi*t)**1.3)/2*(1+wob*math.sin(t*21)); L.append((x-dy/m*w,y+dx/m*w)); R.append((x+dy/m*w,y-dx/m*w))
    return '<polygon fill="url(#p)" points="'+' '.join(f'{x:.1f},{y:.1f}' for x,y in L+R[::-1])+'"/>'
# a: one bold arch, thick at the crown
svg('a-bold-arch', glow(taper([(205,790),(130,60),(894,60),(819,790)],58,150)))
# b: leaning arch, swept to one side like a real eruption
svg('b-leaning', glow(taper([(250,790),(150,150),(960,-60),(790,800)],110,64)+taper([(385,770),(340,390),(800,270),(680,780)],62,38)))
# c: twisted rope: two strands crossing round an arch
def rope(ph):
    q=[]
    for i in range(161):
        t=math.pi*i/160; r=1+.115*math.sin(t*7+ph); q.append((512-300*r*math.cos(t),775-520*r*math.sin(t)))
    return 'M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in q)
svg('c-twisted-rope', glow(st(rope(math.pi),'#FF5A2B',50)+st(rope(0),'#FFC24A',50)))
# d: fine magnetic threads
random.seed(2); s=''
for i in range(11):
    k=i/10; w=95+k*235; h=230+k*395; c=['#FFE9A8','#FFD067','#FFB13B','#FF8A2B','#FF5E2B'][min(4,int(k*5))]
    s+=st(f'M{512-w:.0f} 790 C{512-w*1.22:.0f} {790-h*1.3:.0f},{512+w*1.22:.0f} {790-h*1.3:.0f},{512+w:.0f} 790',c,13)
svg('d-fine-threads', glow(s))
# e: eruption breaking free: closed loop below, open arch lifting away
svg('e-eruption', glow(st('M300 790 C230 420,794 420,724 790','#FFC24A',56)+st('M236 470 C262 130,762 130,788 470','#FF7A2B',64)+''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#FF7A2B"/>' for x,y,r in((226,590,24),(798,590,24)))))
# f: candidate 2's three loops, thicker with one offset pair
svg('f-chunky-loops', glow(''.join(st(f'M{512-w} 790 C{512-w*1.25} {790-h*1.3},{512+w*1.25} {790-h*1.3},{512+w} 790',c,64) for w,h,c in((310,600,'#FF5A2B'),(195,410,'#FF9A2E'),(82,225,'#FFE08A')))))
