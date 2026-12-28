"""ภาพบอสของโหมดสู้บอส: ดึงจาก ../CookieRun484.apk เป็น assets/bosses.png กับ assets/bosses.js (ไม่แตะ assets.js)
  python bosses.py"""
import json, os, re, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract import frames, pick, OUT
BODY = '1-7 10 11 32-39 64-67 73-77 81 82'
WANT = {'07': BODY, '13': BODY, '16': BODY, '23': BODY + ' 88-95', '25': BODY + ' 83 84 87-96', '35': BODY + ' 91-98'}       # 23 = ปีศาจร่างยักษ์พ่นไฟ, 25 = ไม้เท้าสายฟ้า, 35 = แก้วค้างคาว

def main():
    pics = {}
    for who, spec in WANT.items():
        for n, *rest in frames(f'kakao_SD/ch{who}x2'):
            if re.search(pick(spec), n): pics[n.replace('x2', '', 1)[:-4]] = rest
    for n, *rest in frames('kakao_SD/effect_ch25'):
        if re.search(r'effect6_[1-8]\.', n): pics['boss_ring_' + n[-5]] = rest
    W, x, y, row, at = 2048, 1, 1, 0, {}
    for n in sorted(pics, key=lambda n: -pics[n][0].height):
        c, *more = pics[n]
        if x + c.width + 1 > W: x, y, row = 1, y + row + 2, 0
        at[n] = [x, y, c.width, c.height, *more]; x += c.width + 2; row = max(row, c.height)
    sheet = Image.new('RGBA', (W, y + row + 1)); assert sheet.height <= 4096, sheet.size
    for n, v in at.items(): sheet.paste(pics[n][0], tuple(v[:2]))
    sheet.save(os.path.join(OUT, 'bosses.png'), optimize=True)
    with open(os.path.join(OUT, 'bosses.js'), 'w', encoding='utf8', newline='') as f: f.write('// สร้างจาก bosses.py อย่าแก้ด้วยมือ\nconst BOSS_ART = ' + json.dumps(at) + ';\n')
    print(len(at), 'ภาพ', sheet.size, sorted({n.split('_')[0] for n in at}))

if __name__ == '__main__': sys.stdout.reconfigure(encoding='utf8'); main()
