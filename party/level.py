"""อ่านแพทเทิร์นด่านจริงจาก ../CookieRun484.apk แล้วเขียน level.js:  python level.py
รูปแบบไฟล์ .dxb ตาม ../source/files484.py: ขนาดจริง, crc32, แล้วข้อมูลบีบอัดแบบ fastlz ที่เข้ารหัสไว้"""
import json, os, re, struct, zipfile, zlib
HERE = os.path.dirname(os.path.abspath(__file__))
KEY = [192, 1, 193, 225, 38, 17, 16, 218, 144, 144, 53, 129, 254, 186, 169, 127, 153]
# ท่อนของ Episode 1 เรียงตามตาราง StageScenarioList: (ความเร็ว, หมายเลขท่อน) ท่อนละ 12 ช่อง  บรรทัดที่ n ใช้ฉากที่ n ใน THEMES ของ extract.py
REST = [20040, 20041]                                                       # ช่วงพักท้ายฉาก มียาขวดใหญ่  ฉากยาวแทรกไว้กลางฉากด้วย พลังจะได้พอถึงเส้นชัย
STAGE = [
    (1.00, range(20034, 20042)),
    (1.03, [20034, *range(20042, 20050), 20040, 20041]),
    (1.05, [20034, *range(20050, 20060), 20040, 20041]),
    (1.10, [20034, *range(20060, 20074), 20040, 20041]),
    (1.15, [20034, *range(20074, 20089), 20040, 20041]),
    (1.20, [20034, *range(20089, 20107), 20040, 20041]),
    (1.25, [20034, *range(20107, 20124), 20040, 20041]),
    (1.30, [20034, *range(20124, 20141), 20040, 20041]),
    (1.35, [20034, *range(20141, 20160), 20040, 20041]),
    (1.40, [20034, *range(20160, 20181), *REST, *range(20181, 20201), *REST]),
    (1.40, [20034, *range(20201, 20223), *REST, *range(20223, 20243), *REST]),                    # ของเกมมีช่วงวิ่งช้า 3 ท่อนกลางฉาก เว็บใช้ความเร็วเดียวกันทั้งฉาก
    (1.45, [20034, *range(20243, 20264), *REST, *range(20264, 20285), *REST, *range(20285, 20306), *REST]),
    (1.50, [*range(20306, 20328), *REST, *range(20328, 20350), *REST, *range(20350, 20372), *REST, *range(20372, 20394), *REST]),   # ฉากสุดท้ายของเกมวนไม่จบ (261 ท่อน) เว็บใช้ช่วงต้น แล้ววนกลับไปฉากแรก
]
# สิ่งที่ต้องใช้ระบบที่เว็บยังไม่มี (โบนัสไทม์ ลูกบอลหิมะ ยาลอยหนี) แทนด้วยของใกล้เคียง
# i j s = ของที่โผล่จากพื้นหลังเราวิ่งผ่านไปแล้ว ไม่มีผลกับการเล่น จึงเป็นพื้นธรรมดา
# h = พื้นที่ถล่มหลังวิ่งผ่าน  t u = แท่นที่ค่อย ๆ ขึ้นลงเหนือหลุม ใช้แท่นนิ่งความสูงปกติแทน
FLOOR = str.maketrans('ijshtu', '1111~~')
SWAP = {'W': 'a', 'V': '3', 'O': 'M', **{c: f'A{n}' for n, c in enumerate('56789RSTU')}}   # A0-A8 = ตัวอักษร BONUSTIME ตามที่เกมวางไว้

def fastlz(b):
    o = bytearray(); c = b[0] & 31; i = 1
    while True:
        if c < 32: o += b[i:i + c + 1]; i += c + 1
        else:
            n = (c >> 5) + 2
            if n == 9: n += b[i]; i += 1
            d = ((c & 31) << 8) + b[i] + 1; i += 1
            for _ in range(n): o.append(o[-d])
        if i >= len(b): return bytes(o)
        c = b[i]; i += 1

def binary(name):
    d = Z.read(f'assets/kakao_BalanceData/{name}.dxb'); size, crc = struct.unpack_from('<II', d)
    p = bytes(x ^ (KEY[i % 17] + i & 255) for i, x in enumerate(d[8:])); out = fastlz(p)
    assert zlib.crc32(p) == crc and len(out) == size, name
    return out

def text(b, o): n, = struct.unpack_from('<H', b, o); return b[o + 2:o + 2 + n].decode('latin1'), o + 2 + n

Z = zipfile.ZipFile(os.path.join(HERE, '..', 'CookieRun484.apk'))
b = binary('PlatformData'); o = 0; tiles = {}
while o < len(b):
    i, = struct.unpack_from('<H', b, o); t, o = text(b, o + 3); _, o = text(b, o); n, = struct.unpack_from('<H', b, o)
    tiles[i] = t, struct.unpack_from(f'<{n}H', b, o + 2); o += 2 + 2 * n
b = binary('JellyData'); o = 0; cells = {}
while o < len(b): i, = struct.unpack_from('<H', b, o); cells[i], o = text(b, o + 2); _, o = text(b, o); _, o = text(b, o)

parts, used = [], {}
for scene, (speed, ids) in enumerate(STAGE):
    for i in ids:
        t, js = tiles[i]; c = cells[js[used.get(i, 0) % len(js)]]; used[i] = used.get(i, 0) + 1     # ท่อนที่มีหลายแบบ ใช้แบบถัดไปทุกครั้งที่วน
        # 24x16 ช่อง: ครึ่งแรกคือคอลัมน์คู่ ครึ่งหลังคือคอลัมน์คี่
        jelly = sorted([n % 24 * 2 + n // 384, n // 24 % 16, SWAP.get(k, k)] for n, k in enumerate(c) if k != 'x')
        t = t.translate(FLOOR)
        parts.append([speed, t, ' '.join(f'{x},{y},{k}' for x, y, k in jelly), scene])
# ฉาก 8 ขึ้นไป: จุดที่ลองทุกวิธีแล้วหลบไม่ได้จริง ลดลงจุดละชิ้น  (ของติดกันเกิน 3 ชิ้น, ของห้อยที่แทรกกลางของสูง, ของสูงที่ติดหลังของห้อยที่ค่อย ๆ ขึ้น)
new = [p for p in parts if p[3] > 6]; t = ''.join(p[1] for p in new)
t = re.sub(r'([23abxy@#]{3})[23abxy@#]+', lambda m: m[1] + '1' * (len(m[0]) - 3), t); t = re.sub(r'(?<=[3by#])[!4](?=[3by#])', '1', t); t = re.sub(r'(?<=p)[3by]', '1', t)
for n, p in enumerate(new): p[1] = t[n * 12:n * 12 + 12]
# ของที่มีเฉพาะระบบอื่นของเกมใช้เยลลี่หมีแทน  D E ไม่มีผลตอนบิน เป็นหมียักษ์
SKY = {**SWAP, **dict.fromkeys('ZY', 'I'), **dict.fromkeys(':J~^', '3'), 'D': 'a', 'E': 'a', **dict.fromkeys('56789RSTU', 'a')}
# โบนัสไทม์ (ตาราง Bt_9101 Bt_9202 Bt_10001): (ความเร็ว, ท่อนที่ใช้)
bonus = []
for speed, ids in ((1.2, (9991, 9992)), (1.2, (9994, 9995)), (1.3, (9997, 9998, 9999))):
    sets = []
    for q in dict.fromkeys(q for i in ids for q in tiles[i][1]):
        c = cells[q]; row = sorted([n % 24 * 2 + n // 384, n // 24 % 16, SKY.get(k, k)] for n, k in enumerate(c) if k != 'x')
        if len(row) > 20: sets.append(' '.join(f'{x},{y},{k}' for x, y, k in row))
    bonus.append([speed, sets])
with open(os.path.join(HERE, 'level.js'), 'w', encoding='utf8') as f:
    f.write('// สร้างจาก level.py อย่าแก้ด้วยมือ\n// [ความเร็ว, พื้นและสิ่งกีดขวาง 12 ช่อง, เยลลี่: คอลัมน์ (4 ต่อช่อง),แถว,ชนิด, ฉาก]\nconst PARTS = [\n')
    f.writelines('  ' + json.dumps(p) + ',\n' for p in parts); f.write("];\n// ท่าเยลลี่ของโบนัสไทม์สามฉาก: ท่อนแรกเปิดก่อนเสมอ ที่เหลือสุ่ม\nconst BONUS = " + json.dumps(bonus) + ";\nif (typeof module !== 'undefined') module.exports = { PARTS, BONUS };\n")
print(len(parts), 'ท่อน', len(parts) * 12, 'ช่อง')
