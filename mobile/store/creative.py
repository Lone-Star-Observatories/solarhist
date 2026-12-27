"""Builds the App Store header and search results images. Needs rsvg-convert and Pillow.
Safe areas (Apple): header 1646x661 at (1097,493) of 3840x1646; search 2168x1030 at (836,765) of 3840x2560."""
import io, os, random, subprocess
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = f'{HERE}/screenshots/creative'
os.makedirs(OUT, exist_ok=True)
FONT = '/System/Library/Fonts/Avenir Next.ttc'
DEFS = '''<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#160B2E"/><stop offset="1" stop-color="#4A1238"/></linearGradient>
<radialGradient id="s"><stop offset="0" stop-color="#FFF3BE"/><stop offset=".9" stop-color="#FFB92E"/><stop offset="1" stop-color="#FF7A22"/></radialGradient>
<radialGradient id="g"><stop offset="0" stop-color="#FF7A22" stop-opacity=".75"/><stop offset="1" stop-color="#FF7A22" stop-opacity="0"/></radialGradient>
<filter id="b" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="26"/></filter>'''
COLORS = ['#FFE9A8', '#FFD067', '#FFB13B', '#FF8A2B', '#FF5E2B']

def threads(cx, base, tall, wide, n, stroke):
    """n nested loops; the tallest peaks `tall` px above `base`."""
    s = ''
    for i in range(n):
        k = i / (n - 1); w = wide * (.29 + .71 * k); h = tall * (.37 + .63 * k) / .975
        s += (f'<path d="M{cx-w:.0f} {base} C{cx-w*1.22:.0f} {base-h*1.3:.0f},{cx+w*1.22:.0f} {base-h*1.3:.0f},{cx+w:.0f} {base}" '
              f'fill="none" stroke="{COLORS[min(4, int(k * 5))]}" stroke-width="{stroke}"/>')
    return s

def stars(w, h, n, seed):
    r = random.Random(seed)
    return ''.join(f'<circle cx="{r.uniform(0, w):.0f}" cy="{h * r.random() ** 1.6:.0f}" r="{r.uniform(1.5, 5):.1f}" fill="#fff" opacity="{r.uniform(.15, .7):.2f}"/>' for _ in range(n))

def render(w, h, body):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><defs>{DEFS}</defs><rect width="{w}" height="{h}" fill="url(#bg)"/>{body}</svg>'
    png = subprocess.run(['rsvg-convert', '-w', str(w), '-h', str(h)], input=svg.encode(), stdout=subprocess.PIPE, check=True).stdout
    return Image.open(io.BytesIO(png)).convert('RGB')

def header():
    w, h = 3840, 1646; R = 5200; top = 1090  # the Sun's edge at the middle
    main = threads(1920, 1190, 680, 390, 11, 15)
    side = threads(690, 1330, 300, 170, 6, 10) + threads(3260, 1370, 380, 210, 7, 10)
    body = (stars(w, h * .62, 170, 4) + f'<ellipse cx="1920" cy="1200" rx="1900" ry="1050" fill="url(#g)"/>'
            f'<g filter="url(#b)" opacity=".75">{main}{side}</g><g opacity=".75">{side}</g>{main}<circle cx="1920" cy="{top + R}" r="{R}" fill="url(#s)"/>')
    render(w, h, body).save(f'{OUT}/header.png')

def search():
    w, h = 3840, 2560; R = 5200
    side = threads(420, 2330, 800, 300, 8, 14) + threads(3460, 2370, 960, 340, 9, 14)
    body = (stars(w, h * .5, 200, 9) + f'<ellipse cx="1920" cy="1950" rx="2300" ry="1500" fill="url(#g)"/>'
            f'<g filter="url(#b)" opacity=".7">{side}</g>{side}<circle cx="1920" cy="{1930 + R}" r="{R}" fill="url(#s)"/>')
    im = render(w, h, body)
    # The History chart itself, from the real app capture.
    shot = Image.open(f'{HERE}/raw/mac/history.png').convert('RGB').crop((32, 440, 2720, 1306))
    sw = 2168; shot = shot.resize((sw, round(shot.height * sw / shot.width)), Image.LANCZOS)
    x, y = 836, 1795 - shot.height
    def mask(size, r):
        m = Image.new('L', size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], r, fill=255); return m
    b = 8; frame = (sw + 2 * b, shot.height + 2 * b)
    im.paste(Image.new('RGB', frame, (74, 70, 92)), (x - b, y - b), mask(frame, 52))
    im.paste(shot, (x, y), mask(shot.size, 44))
    f = ImageFont.truetype(FONT, 184, index=0)
    ImageDraw.Draw(im).text((w / 2, 765), '30 years of solar flares', font=f, fill='white', anchor='mt')
    print('text width', f.getlength('30 years of solar flares'), 'chart top', y)
    im.save(f'{OUT}/search.png')

header(); search()
