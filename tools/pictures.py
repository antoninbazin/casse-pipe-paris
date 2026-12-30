# The photographs of the game, from public-domain sources (Poly Haven, ambientCG), brought down to what a browser needs: WebP, 512 to 1024 pixels.
#   python3 tools/pictures.py <folder of the downloads>      (run by hand when a picture is added; the results are kept in public/tex)
import sys, math, random
from PIL import Image, ImageFilter, ImageEnhance, ImageChops
SRC, OUT = sys.argv[1], 'public/tex/'
def put(im, name, size, q, **k): im = im.resize((size, size), Image.LANCZOS); im.save(OUT + name + '.webp', 'WEBP', quality=q, method=6, **k); return im
# stone: the grain of a limestone wall, neutral (it is multiplied into the painted fronts by engine/tex.js)
g = Image.open(SRC + '/tex/beige_wall_002_d.jpg').convert('RGB'); put(ImageEnhance.Contrast(g).enhance(1.9), 'stone_d', 512, 88)
put(Image.open(SRC + '/tex/bark_platanus_n.jpg').convert('RGB'), 'bark_n', 256, 85)
# foliage: a bough of plane-tree leaves (four photographed leaves, scattered over twigs), with its cut-out. The colour runs on under the
# edges so that no dark line appears around the leaves.
C, A = Image.open(SRC + '/leaf/LeafSet010_1K-JPG_Color.jpg').convert('RGB'), Image.open(SRC + '/leaf/LeafSet010_1K-JPG_Opacity.jpg').convert('L')
W, H = C.size; leaves = []
for i in range(2):
    for j in range(2):
        b = (i * W // 2, j * H // 2, (i + 1) * W // 2, (j + 1) * H // 2); a = A.crop(b); bb = a.point(lambda v: 255 if v > 90 else 0).getbbox(); im = C.crop(b).crop(bb); im.putalpha(a.crop(bb)); leaves.append(im)
N, R = 1024, random.Random(7); out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
from PIL import ImageDraw
tw = ImageDraw.Draw(out); tips = []
for k in range(13):                                                # twigs from the middle outwards
    a, x, y, w = k / 13 * 6.283 + R.random() * .4, N / 2, N / 2, 9
    for s in range(9):
        a += (R.random() - .5) * .5; nx, ny = x + math.cos(a) * N * .05, y + math.sin(a) * N * .05; tw.line((x, y, nx, ny), fill=(74, 62, 40, 255), width=max(2, int(w))); w *= .82; x, y = nx, ny
        for q in range(3): tips.append((x + (R.random() - .5) * 90, y + (R.random() - .5) * 90, a + (R.random() - .5) * 2.2, s))
tips.sort(key=lambda t: R.random())
for n, (x, y, a, s) in enumerate(tips):
    if math.hypot(x - N / 2, y - N / 2) > N * .455: continue
    L = R.choice(leaves); sz = R.uniform(52, 104); k = sz / max(L.size); im = L.resize((max(2, int(L.width * k)), max(2, int(L.height * k * R.uniform(.7, 1)))), Image.LANCZOS)
    deep = n / len(tips); f = (.34 + .3 * deep) * R.uniform(.82, 1.18); r, gg, bb_, al = im.split()     # the photographs are lit from behind: brought down to the green of a summer tree
    im = Image.merge('RGBA', (r.point(lambda v: int(min(255, v * f * .78))), gg.point(lambda v: int(min(255, v * f * .92))), bb_.point(lambda v: int(min(255, v * f * 1.1 + 6))), al.point(lambda v: 255 if v > 110 else 0)))
    im = im.rotate(-math.degrees(a) - 90, expand=True, resample=Image.BICUBIC); sh = Image.new('RGBA', im.size, (8, 14, 4, 0)); sh.putalpha(im.getchannel('A').point(lambda v: int(v * .4)).filter(ImageFilter.GaussianBlur(3)))
    px, py = int(x - im.width / 2), int(y - im.height / 2)
    base = out.getchannel('A'); lay = Image.new('RGBA', (N, N), (0, 0, 0, 0)); lay.paste(sh, (px + 3, py + 5)); lay.putalpha(ImageChops.multiply(lay.getchannel('A'), base)); out.alpha_composite(lay); out.alpha_composite(im, (max(0, px), max(0, py))) if px >= 0 and py >= 0 and px + im.width <= N and py + im.height <= N else None
al = out.getchannel('A'); rgb = out.convert('RGB'); fill = Image.new('RGB', (N, N), (46, 66, 26)); cur = Image.composite(rgb, fill, al)
for rad in (24, 12, 6, 3): m = al.filter(ImageFilter.GaussianBlur(rad)); bl = Image.composite(rgb, Image.new('RGB', (N, N)), al).filter(ImageFilter.GaussianBlur(rad)); px = Image.new('RGB', (N, N)); \
    px = Image.merge('RGB', [Image.frombytes('L', (N, N), bytes(min(255, v * 255 // max(1, w)) if w > 6 else f0 for v, w, f0 in zip(c.tobytes(), m.tobytes(), f1.tobytes()))) for c, f1 in zip(bl.split(), fill.split())]); fill = px
cur = Image.composite(rgb, fill, al); cur.putalpha(al)
small = cur.convert('RGB').resize((512, 512), Image.LANCZOS); small.putalpha(al.resize((512, 512), Image.LANCZOS)); small.save(OUT + 'leaves.webp', 'WEBP', quality=68, method=6, alpha_quality=60, exact=True)
for n, s, q in [('asphalt', 1024, 60), ('cobble', 1024, 55), ('paving', 1024, 58)]:
    for k in 'dnr':
        try: im = Image.open(OUT + n + '_' + k + '.jpg').convert('RGB')
        except FileNotFoundError: continue
        z = s if k == 'd' else 512; put(im, n + '_' + k, min(z, im.width), q if k == 'd' else 93 if k == 'n' else 70)
