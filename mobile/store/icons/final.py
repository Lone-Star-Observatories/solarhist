"""Builds every app icon from the chosen design, "fine threads". Needs rsvg-convert."""
import random, subprocess, os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/images')
DEFS = '''<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#160B2E"/><stop offset="1" stop-color="#4A1238"/></linearGradient>
<radialGradient id="s"><stop offset="0" stop-color="#FFF3BE"/><stop offset=".8" stop-color="#FFB92E"/><stop offset="1" stop-color="#FF7A22"/></radialGradient>
<radialGradient id="g"><stop offset="0" stop-color="#FF7A22" stop-opacity=".7"/><stop offset="1" stop-color="#FF7A22" stop-opacity="0"/></radialGradient>
<clipPath id="disc"><circle cx="512" cy="512" r="500"/></clipPath>
<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter>'''
def threads(n, width, color=None):
    s = ''
    for i in range(n):
        k = i / (n - 1); w = 95 + k * 235; h = 230 + k * 395
        c = color or ['#FFE9A8', '#FFD067', '#FFB13B', '#FF8A2B', '#FF5E2B'][min(4, int(k * 5))]
        s += f'<path d="M{512-w:.0f} 790 C{512-w*1.22:.0f} {790-h*1.3:.0f},{512+w*1.22:.0f} {790-h*1.3:.0f},{512+w:.0f} 790" fill="none" stroke="{c}" stroke-width="{width}"/>'
    return s
T = threads(11, 13)
art = f'<circle cx="512" cy="760" r="620" fill="url(#g)"/><g filter="url(#b)" opacity=".75">{T}</g>{T}<circle cx="512" cy="1500" r="800" fill="url(#s)"/>'
bg = '<rect width="1024" height="1024" fill="url(#bg)"/>'
inset = 'translate(512 512) scale(.66) translate(-512 -512)'  # Android shows only the middle two thirds
def png(name, body, opaque=False):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>{DEFS}</defs>{body}</svg>'
    subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', '-o', f'{OUT}/{name}.png'], input=svg.encode(), check=True)
png('icon', bg + art)
png('android-foreground', f'<g transform="{inset}">{art}</g>')
png('android-monochrome', f'<g transform="{inset}">{threads(6, 24, "#fff")}<mask id="m"><rect x="-600" y="-600" width="2300" height="3000" fill="#fff"/></mask><circle cx="512" cy="1500" r="800" fill="#fff"/></g>')
png('splash', f'<g clip-path="url(#disc)">{bg}{art}</g>')
