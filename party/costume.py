"""แก้ชุดคุกกี้: แยกท่าทั้งหมดของตัวละครเป็นตารางช่องเท่ากัน แล้วนำภาพที่แก้แล้ว (ขนาดเดิม) กลับเข้าเกม
  python costume.py out ch37                 -> ../ชุดใหม่/ch37.png (ไฟล์สำหรับแก้) กับ ch37-ตำแหน่งท่า.png (ไว้ดูอย่างเดียว)
  python costume.py add ch37 ภาพที่แก้.png xmas คริสต์มาส   -> เพิ่มเป็นชุดให้เลือกในเกม (ใช้ชื่อย่อเดิม = แทนชุดนั้น)"""
import json, os, re, sys
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); ASSETS = os.path.join(HERE, 'assets'); DIR = os.path.join(HERE, '..', 'ชุดใหม่')
PAD, COLS = 20, 8                                            # เผื่อขอบให้หมวกหรือชายผ้าที่ใหญ่ขึ้น

def read():
    s = open(os.path.join(ASSETS, 'assets.js'), encoding='utf8', newline='').read()
    return s, json.loads(re.search(r'const PAGES = (\[.*?\]);', s)[1]), json.loads(re.search(r'const ATLAS = (\{.*\});', s)[1])

def poses(atlas, who): return sorted(k for k in atlas if re.fullmatch(who + r'_\d+', k))

def layout(who):                                             # ตารางเดียวกันทั้งขาออกและขาเข้า จดไว้ตอนแยกครั้งแรก
    return json.load(open(os.path.join(DIR, who + '.json'), encoding='utf8'))

def export(who):
    _, pages, atlas = read(); names = poses(atlas, who); os.makedirs(DIR, exist_ok=True)
    box = [min(atlas[n][4] for n in names) - PAD, min(atlas[n][5] for n in names) - PAD, max(atlas[n][4] + atlas[n][2] for n in names) + PAD, max(atlas[n][5] + atlas[n][3] for n in names) + PAD]
    w, h = box[2] - box[0], box[3] - box[1]; sheet = Image.new('RGBA', (w * COLS, h * -(-len(names) // COLS)))
    page = Image.open(os.path.join(ASSETS, pages[atlas[names[0]][8]] + '.png')).convert('RGBA'); cells = {}
    for i, n in enumerate(names):
        x, y, fw, fh, ox, oy, *_ = atlas[n]; cx, cy = i % COLS * w, i // COLS * h; cells[n] = [cx, cy]
        sheet.paste(page.crop((x, y, x + fw, y + fh)), (cx + ox - box[0], cy + oy - box[1]))
    sheet.save(os.path.join(DIR, who + '.png'), optimize=True)
    json.dump(dict(size=sheet.size, cell=[w, h], origin=box[:2], cells=cells), open(os.path.join(DIR, who + '.json'), 'w', encoding='utf8'))
    guide = Image.new('RGBA', sheet.size, '#5a6472'); guide.alpha_composite(sheet); d = ImageDraw.Draw(guide); font = ImageFont.truetype('arial.ttf', 26)
    for n, (x, y) in cells.items(): d.rectangle((x, y, x + w - 1, y + h - 1), outline='#ffffff'); d.text((x + 8, y + 6), n.split('_')[1].lstrip('0'), font=font, fill='#ffe066')
    guide.save(os.path.join(DIR, who + '-ตำแหน่งท่า.png'), optimize=True); print(who, len(names), 'ท่า ช่องละ', (w, h), 'ทั้งแผ่น', sheet.size)

def wear(who, path, key, title):                             # เพิ่มชุด: ไม่แตะภาพเดิม ได้ assets/ch37_<key>.png กับรายการใน assets/costumes.js
    _, _, atlas = read(); L = layout(who); src = Image.open(path); (w, h), (bx, by) = L['cell'], L['origin']; W0, H0 = L['size']
    if abs(src.width / src.height / (W0 / H0) - 1) > 0.02: sys.exit(f'สัดส่วนไม่ตรง: ได้ {src.size} ต้องเป็น {W0}x{H0}')
    if 'A' not in src.getbands() and 'transparency' not in src.info: sys.exit('ภาพไม่มีพื้นหลังโปร่งใส')
    src = src.convert('RGBA'); src.putalpha(src.getchannel('A').point(lambda a: 0 if a < 12 else a))
    new = src.convert('RGBa').resize((W0, H0), Image.LANCZOS).convert('RGBA'); solid = lambda im: im.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()
    pics, moved = {}, []
    for n, (cx, cy) in L['cells'].items():
        c = new.crop((cx, cy, cx + w, cy + h)); b = solid(c); ox, oy, fw, fh, fx, fy, *_ = atlas[n]
        if not b: sys.exit(f'ช่องท่า {n} ว่างเปล่า')
        foot = fy + fh - (b[3] + by); dy = foot if abs(foot) <= 5 else 0; moved.append(foot)      # เท้าต้องแตะพื้นเท่าชุดเดิม ไม่งั้นวิ่งแล้วตัวสั่น
        b = (max(0, b[0] - 1), max(0, b[1] - 1), min(w, b[2] + 1), min(h, b[3] + 1)); pics[n] = (c.crop(b), b[0] + bx, b[1] + by + dy)
    n = f'{who}_0032'; cx, cy = L['cells'][n]; k, q = src.width / W0, src.height / H0; face = src.crop((round(cx * k), round(cy * q), round((cx + w) * k), round((cy + h) * q))); pics['face'] = (face.crop(solid(face)), 0, 0)      # รูปบนการ์ด ใช้ความละเอียดเต็มของภาพที่ส่งมา
    W, x, y, row, at = 2048, 1, 1, 0, {}
    for n in sorted(pics, key=lambda n: -pics[n][0].height):
        c, ox, oy = pics[n]
        if x + c.width + 1 > W: x, y, row = 1, y + row + 2, 0
        at[n] = [x, y, c.width, c.height, ox, oy, *(atlas[n][6:8] if n in atlas else c.size)]; x += c.width + 2; row = max(row, c.height)
    out = Image.new('RGBA', (W, y + row + 1))
    for n, v in at.items(): out.paste(pics[n][0], tuple(v[:2]))
    file = f'{who}_{key}'; out.save(os.path.join(ASSETS, file + '.png'), optimize=True); js = os.path.join(ASSETS, 'costumes.js')
    all_ = json.loads(re.search(r'const COSTUMES = (.*);', open(js, encoding='utf8').read())[1]) if os.path.exists(js) else []
    all_ = [c for c in all_ if c['file'] != file] + [dict(who=who, key=key, name=title, file=file, frames=at)]
    with open(js, 'w', encoding='utf8', newline='') as f: f.write('// สร้างจาก costume.py อย่าแก้ด้วยมือ\nconst COSTUMES = ' + json.dumps(all_, ensure_ascii=False) + ';\n')
    print('เพิ่มชุด', title, out.size, 'เลื่อนเท้าให้ตรง', moved)

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    export(sys.argv[2]) if sys.argv[1] == 'out' else wear(*sys.argv[2:6])
