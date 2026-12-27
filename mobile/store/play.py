"""Builds the Google Play images: phone and tablet screenshots, feature graphic and icon. Needs Pillow and rsvg-convert.
The captures come from iOS, so the status bar is cut off the top and the tab bar runs off the bottom."""
import contextlib, io, os
from PIL import Image, ImageDraw, ImageFont
with contextlib.redirect_stdout(io.StringIO()):
    import compose as c, creative as k
OUT = f'{c.HERE}/screenshots/play'
os.makedirs(OUT, exist_ok=True)

def shot(kind, name, text, w, h, size, scale, cut, out):
    im = c.background(w, h); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(c.FONT, size, index=0)
    top = int(h * .04)
    if kind == 'mac': text = text.replace('\n', ' ')
    box = dict(font=f, anchor='ma', align='center', spacing=size * .12)
    d.multiline_text((w / 2, top), text, fill='white', **box)
    y = int(d.multiline_textbbox((w / 2, top), text, **box)[3] + h * .03)
    s = Image.open(f'{c.HERE}/raw/{kind}/{name}.png').convert('RGB')
    s = s.crop((0, cut, s.width, s.height)); sw = int(w * scale)
    s = s.resize((sw, round(s.height * sw / s.width)), Image.LANCZOS).crop((0, 0, sw, h - y + 60))
    x, b = (w - sw) // 2, 8
    frame = (sw + 2 * b, s.height + 2 * b)
    im.paste(Image.new('RGB', frame, (58, 60, 74)), (x - b, y - b), c.rounded(frame, 48))
    im.paste(s, (x, y), c.rounded(s.size, 40))
    os.makedirs(os.path.dirname(out), exist_ok=True); im.save(out)

for i, (name, text) in enumerate(c.SHOTS, 1):
    shot('iphone', name, text, 1080, 1920, 100, .84, 165, f'{OUT}/phone/{i}-{name}.png')
for i, (name, text) in enumerate([s for s in c.SHOTS if s[0] != 'globe'], 1):
    shot('mac', name, text, 2560, 1440, 88, .80, 62, f'{OUT}/tablet/{i}-{name}.png')

# Feature graphic, 1024x500: name on the left, the icon's loops on the right.
w, h = 2048, 1000; R = 2900
loops = k.threads(1500, 800, 640, 350, 11, 13)
im = k.render(w, h, k.stars(w, h * .6, 90, 5) + '<ellipse cx="1500" cy="800" rx="1150" ry="800" fill="url(#g)"/>'
              f'<g filter="url(#b)" opacity=".75">{loops}</g>{loops}<circle cx="1500" cy="{740 + R}" r="{R}" fill="url(#s)"/>')
d = ImageDraw.Draw(im)
d.multiline_text((130, 250), 'Solar\nWeatherbug', font=ImageFont.truetype(c.FONT, 156, index=0), fill='white', spacing=4)
d.text((136, 640), '30 years of solar flares', font=ImageFont.truetype(c.FONT, 64, index=2), fill=(255, 217, 160))
im.resize((1024, 500), Image.LANCZOS).save(f'{OUT}/feature-graphic.png')
Image.open(f'{c.HERE}/../assets/images/icon.png').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{OUT}/icon-512.png')
