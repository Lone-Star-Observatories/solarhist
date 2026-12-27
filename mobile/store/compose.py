"""Builds the store screenshots from raw/ simulator captures. Needs Pillow."""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
FONT = '/System/Library/Fonts/Avenir Next.ttc'  # index 0 bold, 7 regular
SHOTS = [('images', 'See the Sun as\nthe flare erupts'), ('now', 'Check what the\nSun is doing now'),
         ('history', 'Explore 30 years\nof solar flares'), ('flare', 'Follow a flare\nto Earth'),
         ('globe', 'See where radio\nwent quiet'), ('flares', 'Find the biggest\nflares since 1996')]

def background(w, h):
    col = Image.new('RGB', (1, 256))
    a, b = (22, 11, 46), (74, 18, 56)
    for y in range(256): col.putpixel((0, y), tuple(round(p + (q - p) * y / 255) for p, q in zip(a, b)))
    im = col.resize((w, h), Image.BICUBIC)
    glow = Image.new('L', (w // 8, h // 8), 0)
    ImageDraw.Draw(glow).ellipse([-w // 40, h // 8 * .30, w // 8 + w // 40, h // 8 * 1.15], fill=130)
    glow = glow.filter(ImageFilter.GaussianBlur(w // 50)).resize((w, h), Image.BICUBIC)
    im.paste(Image.new('RGB', (w, h), (255, 122, 34)), (0, 0), glow)
    return im

def rounded(size, r):
    m = Image.new('L', (size[0] * 2, size[1] * 2), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size[0] * 2 - 1, size[1] * 2 - 1], r * 2, fill=255)
    return m.resize(size, Image.LANCZOS)

def make(kind, name, text, w, h, out, scale, size, radius):
    im = background(w, h); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, size, index=0)
    top = int(h * .045)
    if kind == 'ipad': text = text.replace('\n', ' ')
    d.multiline_text((w / 2, top), text, font=f, fill='white', anchor='ma', align='center', spacing=size * .12)
    bottom = d.multiline_textbbox((w / 2, top), text, font=f, anchor='ma', align='center', spacing=size * .12)[3]
    shot = Image.open(f'{HERE}/raw/{kind}/{name}.png').convert('RGB')
    sw = int(w * scale); shot = shot.resize((sw, round(shot.height * sw / shot.width)), Image.LANCZOS)
    y = int(bottom) + int(h * .035); x = (w - sw) // 2; b = int(w * .014)
    frame = (sw + 2 * b, shot.height + 2 * b)
    im.paste(Image.new('RGB', frame, (38, 40, 52)), (x - b, y - b), rounded(frame, radius + b))
    im.paste(shot, (x, y), rounded(shot.size, radius))
    os.makedirs(os.path.dirname(out), exist_ok=True); im.save(out)

for i, (name, text) in enumerate(SHOTS, 1):
    make('iphone', name, text, 1320, 2868, f'{HERE}/screenshots/iphone-6.9/{i}-{name}.png', .84, 132, 110)
i = 0
for name, text in SHOTS:
    if name == 'globe': continue
    i += 1
    make('ipad', name, text, 2064, 2752, f'{HERE}/screenshots/ipad-13/{i}-{name}.png', .90, 116, 44)

# App Store Connect's main iPhone slot takes the 6.3-inch size.
os.makedirs(f'{HERE}/screenshots/iphone-6.3', exist_ok=True)
for f in sorted(os.listdir(f'{HERE}/screenshots/iphone-6.9')):
    Image.open(f'{HERE}/screenshots/iphone-6.9/{f}').resize((1206, 2622), Image.LANCZOS).save(f'{HERE}/screenshots/iphone-6.3/{f}')

# Mac: whole windows captured at 3840x1984, set on 2880x1800.
MAC_SHOTS = [('flare', 'See the Sun as the flare erupts'), ('now', 'Watch the Sun live in 9 views'),
             ('corona', 'Look beyond the Sun’s edge'), ('flares', 'Browse the biggest flares since 1996'),
             ('history', 'Trace 30 years of solar activity')]

def make_mac(name, text, out, w=2880, h=1800):
    im = background(w, h); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, 112, index=0)
    d.text((w / 2, 92), text, font=f, fill='white', anchor='ma')
    shot = Image.open(f'{HERE}/raw/mac/{name}.png').convert('RGBA')
    sw = 2700; shot = shot.resize((sw, round(shot.height * sw / shot.width)), Image.LANCZOS)
    x, y = (w - sw) // 2, 300
    im.paste(Image.new('RGB', (sw + 6, shot.height + 6), (58, 60, 74)), (x - 3, y - 3), rounded((sw + 6, shot.height + 6), 40))
    flat = Image.new('RGB', shot.size, (13, 15, 22)); flat.paste(shot, (0, 0), shot)
    im.paste(flat, (x, y), rounded(shot.size, 38))
    os.makedirs(os.path.dirname(out), exist_ok=True); im.save(out)

for i, (name, text) in enumerate(MAC_SHOTS, 1):
    make_mac(name, text, f'{HERE}/screenshots/mac/{i}-{name}.png')
