#!/usr/bin/env python3
"""Builds the hero pack (public/assets/hero/ashot.heropack.json) from the hero concept sheet.

Usage:  python3 tools/hero/build_pack.py private/hero-sheet.webp
Needs:  macOS 14+ (on-device Vision matting via matte.swift), Pillow, numpy.

Nothing is uploaded by this script, but its output is part of the public site. The sheet itself
stays in the git-ignored private/ folder. See docs/HERO_ASSETS.md for the pack format.
"""
import base64, glob, io, json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
UP = 4                      # working upscale for matting
OUT = 2                     # atlas pixels per game unit
FW, FH = 140, 156           # frame size in game units
AX, AY = 70, 150            # anchor (between the feet) in game units

# (x0, y0, x1, y1) boxes in the 1199x1312 sheet.
CELLS = {
    'idle': [(748, 342, 793, 461), (856, 342, 901, 461), (964, 342, 1010, 461), (1071, 342, 1116, 461)],
    'run': [(711, 481, 796, 594), (805, 481, 883, 594), (884, 482, 974, 594), (981, 482, 1065, 594), (1073, 482, 1152, 593)],
    'dribble': [(744, 616, 819, 737), (852, 616, 941, 737), (964, 616, 1036, 737), (1067, 615, 1145, 736)],
    'kick': [(719, 760, 806, 880), (835, 759, 915, 880), (946, 760, 1026, 880), (1052, 759, 1138, 880)],
    'jump': [(738, 913, 793, 1019), (828, 899, 894, 1008), (922, 898, 994, 994), (1015, 910, 1090, 1019)],
    'cel': [(674, 1072, 734, 1236), (787, 1071, 849, 1238), (860, 1051, 974, 1238), (992, 1060, 1072, 1238), (1075, 1039, 1165, 1237)],
    'kit': [None, (163, 1066, 236, 1264), (261, 1066, 337, 1264), (363, 1066, 436, 1264), (463, 1066, 536, 1264)],
}
SCALE = {'cel': 0.726, 'kit': 0.6}
KITS = ['home', 'away', 'keeper', 'training', 'alternative']
# Extra shapes to erase (sheet coordinates): the drawn ball that touches a foot.
ERASE = {'dribble1': ('circle', 926, 721, 17)}
# Heads: source cell, polygon in cell pixels (UP-scaled), neck joint, top and chin rows.
HEADS = {
    'front': ('kit1', [(40, 20), (300, 20), (300, 293), (40, 293)], (167, 282), 40, 278),
    'side': ('kick1', [(90, 25), (275, 25), (275, 180), (245, 218), (200, 242), (165, 236), (135, 206), (112, 180), (90, 130)], (152, 212), 38, 236),
    'happy': ('cel3', [(45, 20), (262, 20), (262, 175), (215, 240), (190, 266), (112, 266), (92, 235), (45, 180)], (150, 256), 34, 260),
}


def matte(src: Image.Image, tmp: str, name: str) -> Image.Image:
    path = os.path.join(tmp, name + '.png')
    src.convert('RGB').save(path)
    subprocess.run([os.path.join(tmp, 'matte'), path, path + '.m'], check=True, capture_output=True)
    mask = Image.new('L', src.size, 0)
    for f in glob.glob(path + '.m-*.png'):
        mask = ImageChops.lighter(mask, Image.open(f).convert('L'))
    out = src.convert('RGBA')
    out.putalpha(mask.filter(ImageFilter.GaussianBlur(0.8)))
    return out


def data_url(im: Image.Image, quality=88) -> str:
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=quality, method=6, alpha_quality=95)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()


def shirt_center(im: Image.Image) -> float:
    a = np.asarray(im).astype(int)
    m = (a[..., 3] > 128) & (a[..., 0] > 150) & (a[..., 1] < 70) & (a[..., 2] < 80)
    m[int(a.shape[0] * 0.68):] = False
    xs = np.nonzero(m)[1]
    return float(xs.mean()) if len(xs) else a.shape[1] / 2


def main(sheet_path: str) -> None:
    sheet = Image.open(sheet_path).convert('RGB')
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['swiftc', '-O', os.path.join(ROOT, 'tools/hero/matte.swift'), '-o', os.path.join(tmp, 'matte')], check=True, capture_output=True)
        jobs = {}
        for name, boxes in CELLS.items():
            for i, b in enumerate(boxes):
                if b:
                    c = sheet.crop((b[0] - 6, b[1] - 6, b[2] + 6, b[3] + 6))
                    jobs[f'{name}{i}'] = c.resize((c.width * UP, c.height * UP), Image.LANCZOS)
        big = sheet.crop((0, 0, 590, 1000))
        jobs['portrait'] = big.resize((1180, 2000), Image.LANCZOS)
        with ThreadPoolExecutor(6) as ex:
            cut = dict(zip(jobs, ex.map(lambda k: matte(jobs[k], tmp, k), jobs)))

    for key, (_, cx, cy, r) in ERASE.items():
        name, i = key[:-1], int(key[-1])
        b = CELLS[name][i]
        x, y, r = (cx - b[0] + 6) * UP, (cy - b[1] + 6) * UP, r * UP
        a = cut[key].getchannel('A')
        ImageDraw.Draw(a).ellipse((x - r, y - r, x + r, y + r), fill=0)
        cut[key].putalpha(a)

    frames = {}

    def place(im: Image.Image, scale: float, center: float, lift=0.0, bottom=None) -> Image.Image:
        s = scale * OUT / UP
        im2 = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        box = im2.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
        fr = Image.new('RGBA', (FW * OUT, FH * OUT), (0, 0, 0, 0))
        x = round(AX * OUT - center * s)
        x = min(max(x, 2 - box[0]), FW * OUT - 2 - box[2])
        fr.alpha_composite(im2, (max(0, x), 0), (max(0, -x), max(0, box[3] - round(AY * OUT - lift * OUT)), im2.width, im2.height)) if box[3] > AY * OUT - lift * OUT else fr.alpha_composite(im2, (max(0, x), round(AY * OUT - lift * OUT) - box[3]), (max(0, -x), 0, im2.width, im2.height))
        return fr

    for name in ['idle', 'run', 'dribble', 'kick', 'jump', 'cel']:
        for i, b in enumerate(CELLS[name]):
            im = cut[f'{name}{i}']
            lift = (1019 - b[3]) * 0.35 if name == 'jump' else 0
            frames[f'{name}{i}'] = place(im, SCALE.get(name, 1), shirt_center(im), lift)
    slide = cut["kick0"].rotate(62, Image.BICUBIC, expand=True)
    frames['slide0'] = place(slide, 1, slide.width * 0.46)
    for i, kit in enumerate(KITS):
        if kit != 'home':
            im = cut[f'kit{i}']
            frames[f'kit-{kit}'] = place(im, SCALE['kit'], im.width / 2)

    cols = 7
    rows = -(-len(frames) // cols)
    atlas = Image.new('RGBA', (cols * FW * OUT, rows * FH * OUT), (0, 0, 0, 0))
    index = {}
    for k, (n, im) in enumerate(frames.items()):
        x, y = (k % cols) * FW * OUT, (k // cols) * FH * OUT
        atlas.paste(im, (x, y))
        index[n] = {'x': x, 'y': y}

    heads = {}
    for n, (cell, poly, joint, top, chin) in HEADS.items():
        im = cut[cell].copy()
        m = Image.new('L', im.size, 0)
        ImageDraw.Draw(m).polygon(poly, fill=255)
        im.putalpha(ImageChops.multiply(im.getchannel('A'), m.filter(ImageFilter.GaussianBlur(1.2))))
        box = im.getchannel('A').getbbox()
        heads[n] = {'image': data_url(im.crop(box), 92), 'w': box[2] - box[0], 'h': box[3] - box[1],
                    'jointX': joint[0] - box[0], 'jointY': joint[1] - box[1], 'faceHeight': chin - top}

    portrait = cut['portrait']
    portrait = portrait.crop(portrait.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
    kits = {'home': data_url(cut['cel0'].crop(cut['cel0'].getbbox()), 92)}
    for i, kit in enumerate(KITS):
        if kit != 'home':
            kits[kit] = data_url(cut[f'kit{i}'].crop(cut[f'kit{i}'].getbbox()), 92)

    pack = {
        'format': 'footballer-ashot-heropack', 'version': 1, 'number': 20,
        'frame': {'w': FW * OUT, 'h': FH * OUT, 'anchorX': AX / FW, 'anchorY': AY / FH, 'pixelsPerUnit': OUT},
        'atlas': data_url(atlas, 90), 'frames': index, 'heads': heads,
        'portrait': data_url(portrait, 90), 'kits': kits,
    }
    out = os.path.join(ROOT, 'public', 'assets', 'hero', 'ashot.heropack.json')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w') as f:
        json.dump(pack, f)
    print(f'{out}: {len(frames)} frames, {os.path.getsize(out) // 1024} KB')
    if os.environ.get('PREVIEW'):
        bg = Image.new('RGBA', atlas.size, (90, 180, 90, 255)); bg.alpha_composite(atlas); bg.convert('RGB').save(os.environ['PREVIEW'])
        hb = Image.new('RGBA', (900, 340), (90, 180, 90, 255)); x = 10
        for h in heads.values():
            i = Image.open(io.BytesIO(base64.b64decode(h['image'].split(',')[1]))).convert('RGBA')
            hb.alpha_composite(i, (x, 10)); ImageDraw.Draw(hb).ellipse((x + h['jointX'] - 4, 10 + h['jointY'] - 4, x + h['jointX'] + 4, 10 + h['jointY'] + 4), fill=(255, 0, 255)); x += i.width + 30
        hb.convert('RGB').save(os.environ['PREVIEW'] + '.heads.png')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
