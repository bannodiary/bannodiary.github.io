"""ดึงภาพและเสียงที่เกมเว็บใช้ออกจาก ../CookieRun484.apk ไปไว้ใน assets/ (ต้องมี Pillow)
รันใหม่เฉพาะเมื่อเพิ่มเฟรมหรือเสียงในรายการข้างล่าง:  python extract.py"""
import base64, io, json, os, plistlib, re, zipfile
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
Z = zipfile.ZipFile(os.path.join(HERE, '..', 'CookieRun484.apk'))
OUT = os.path.join(HERE, 'assets')
# ฉากเรียงตามด่าน: (ชื่อ, ความเร็วเลื่อนของฉากหลังแต่ละชั้น) ตามตาราง StageThemeData
THEMES = [('tm21', [.1, .3]), ('tm22', [.1, .3]), ('tm23', [.1, .2, .4]), ('tm24', [.1, .3]), ('tm25', [.1, .4, .8]), ('tm32', [.1, .4, .8]), ('tm26', [.1, .2, .5]),
          ('tm27', [.006, .05, .2, .15]), ('tm28', [.1, .3]), ('tm33', [.1, .2, .5]), ('tm29', [.03, .06, .1, 1]), ('tm30', [.3, .6]), ('tm31', [.1, .3])]
SKIES = [('tm81', [.1, .6]), ('tm82', [.1, .3, .5]), ('tm83', [.1, .3, .5])]          # ฉากโบนัสไทม์สามแบบ วนกันไป
field = lambda ts: [(f'kakao_HD/{t}', r'_(tb1|fh|jp[1-4]|jp[56]_0\d|jpnoti_0\d|sd[12])\.', '') for t, _ in ts]
def pick(spec):   # '1-7 10' -> ตัวกรองชื่อเฟรม _0001 ถึง _0007 และ _0010
    ns = [n for p in spec.split() for n in range(int(p.split('-')[0]), int(p.split('-')[-1]) + 1)]
    return r'_0*(%s)\.' % '|'.join(map(str, ns))
# ชุดภาพของแต่ละแผ่น: (ไฟล์, เฟรมที่ใช้, คำที่ตัดออกจากชื่อ)  แผ่น atlas ใช้ร่วมกัน แผ่น chNN เป็นของคุกกี้แต่ละตัว
PAGES = dict(atlas=[
    *field(THEMES[:7]),
    ('kakao_HD/playing_jelly', r'^(jelly_(10|30|40|alphabet_\w|big_[12]|coin_[1-4]|coin2_[1-6])|coin_big_[1-4]|item(03_invincible|04_biggest|05_magnet|06_coin|07_sjelly|08_energy|09_bigenergy|12_full|01_shield)_[0-3])\.', ''),
    ('kakao_HD/tme', r'^tme_(mn|mnbk)_0\d\.', 'tme_'),
    ('kakao_HD/playing', r'^play_(btn_(jump|slide)(_p)?|btn_pause|bullet_(coin|jelly)|energy_(icon_[13]|gage_[01]|gage_back_[01]|gage_bar_[01]|warning_back)|gage_back|howfar_(bg|gb))\.', 'play_'), ('kakao_HD/playing', r'^fever_timer_(1|2|bg)\.', ''),
    ('kakao_HD/playing', r'^(fx_lifelack_circle|tutorial_item_arrow)\.', ''),
    ('kakao_SD/fever_light', r'.', ''), ('kakao_HD/effect', r'^effect01_shield_\d\.', ''),
    ('kakao_HD/effect', r'^(effect(03_invincible|05_magnet|06_coin|07_sjelly|11_obstacle|12_newblast1|14_bump|15_bigbottle1|16_bigbottle2|20_full)_\d|effect_double_jump_\d|jelly_big_effect_\d|ov_game_eff_(bl|ye|pi|or|wh)_\d|ov_game_eff_bonus(_all_)?\d)\.', ''),
    ('kakao_HD/effect_txt', r'^effect0[1-7]_\w+_text\.', ''),
    ('kakao_HD/effect_2_ch19', r'^ch19_effect3_gage[01]\.', 'ch19_effect3_'),
], ch33=[
    ('kakao_SD/ch33x2', pick('1-11 32-39 64-68 73-96'), 'x2'), ('kakao_HD/pet42', pick('1-14 27-35'), ''), ('kakao_HD/playing_jelly', r'^pet42_jelly\d\.', ''),
    ('kakao_HD/effect', r'^(ch33|pet42)_effect', ''), ('kakao_HD/effect_2_ch19', r'^ch33_effect', ''), ('kakao_HD/effect_2_ch18', r'^pet49_effect1_\d\.', ''),
], ch37=[
    ('kakao_SD/ch37x2', pick('1-7 10 11 32-39 64-68 73-77 81 82'), 'x2'),
    ('kakao_HD/effect_pet41', r'^ch37_effect\d_\d\.', ''), ('kakao_HD/playing_jelly', r'^(ch37|pet47)_jelly_\d\.', ''), ('kakao_HD/pet47', pick('1-12 27-33'), ''),
], ch28=[
    ('kakao_SD/ch28x2', pick('1-7 10 11 32-39 63-70 73-79 83-96'), 'x2'), ('kakao_HD/pet36', pick('1-8 27-35 39-46'), ''),
    ('kakao_HD/effect_ch25', r'^(ch28|pet36)_effect', ''), ('kakao_HD/effect_3_pet24', r'^pet36_effect', ''), ('kakao_HD/playing_jelly', r'^(ch28_jelly_\d|jellybean_25|pet26_jelly[1-7]_\d)\.', ''),
], ch529=[
    ('kakao_SD/ch529x2', pick('5-42 43-60 61-69 73-84 107-111 119-128 129-133 139'), 'x2'),
    ('kakao_HD/ch529_effect', pick('6-82'), ''), ('kakao_HD/playing_jelly', r'^ch529_jelly', ''), ('kakao_HD/pet38', pick('1-12'), ''),
], ch530=[
    ('kakao_SD/ch530x2', pick('5-17 18 19 20-52 75-80 88-120 121-126 133'), 'x2'), ('kakao_HD/playing_jelly', r'^(ch530_jelly|jellybean_ch30)', ''), ('kakao_HD/pet23', r'^pet23_00(0[1-8]|2[7-9]|3[0-5])\.', ''), ('kakao_HD/effect_2_ch18', r'^pet23_effect_\d\.', ''), ('kakao_HD/effect_2_ch19', r'^ch30_effect_5_\d\.', ''),
], ch530fx=[
    ('kakao_HD/ch530_effect01', pick('0-18 25-66'), ''), ('kakao_HD/ch530_effect02', pick('5-21'), ''),
], field=field(THEMES[7:]), menu=[
    ('kakao_SD/ch01x2', pick('1-7 10 11 32-39 64-67 73-77 81 82'), 'x2'),          # บอสคุกกี้ผู้กล้าหาญ
    ('kakao_HD/shop_item_ch', r'^ch(33|37|28|529|530)_shop\.', ''), ('kakao_HD/shop_item_ch2', r'^ch(33|37|28|529|530)_shop\.', ''), ('kakao_HD/main', r'^shop_product_bg_light\.', ''),   # หน้าเลือกคุกกี้
])
FONTS = dict(n='number_mid', y='number_mid_y')          # ตัวเลขขาวและเหลืองของเกม
SOUNDS = dict(**{c + a: c + a for c in ('ch01', 'ch33', 'ch28', 'ch37', 'ch530') for a in ('jump', 'slide')}, ch529slide='ch529slide', lamb='ch529jelly', throw='Cherry_Throwing_Normal', mad='Cherry_Throwing_Mad', cherry='Cherry_Bomb', jelly='g_jelly', bear='g_ijelly', coin='g_coin', hit='g_obs1',
              energy='i_small_energy', bigenergy='i_large_energy', big='g_BigBearJelly', bigcoin='g_BigCoinJelly',
              blast='i_invincible', giant='i_giant', magnet='i_magnet', item='i_jelly', fever='i_feverin', smash='g_obs2', start='g_start', end='g_end', win='ut_result_success')

nums = lambda s: [float(x) for x in re.findall(r'-?[\d.]+', s)]

def frames(sheet):
    im = Image.open(io.BytesIO(Z.read(f'assets/{sheet}.png'))).convert('RGBA')
    if f'assets/{sheet}.plist' not in Z.namelist(): yield sheet.split('/')[1] + '.png', im, 0, 0, *im.size; return
    for name, v in plistlib.loads(Z.read(f'assets/{sheet}.plist'))['frames'].items():
        if 'textureRect' in v:
            (x, y, _, _), (w, h) = nums(v['textureRect']), nums(v['spriteSize'])
            (ox, oy), (sw, sh), rot = nums(v['spriteOffset']), nums(v['spriteSourceSize']), v['textureRotated']
        else:
            (x, y, w, h), (ox, oy), (sw, sh), rot = nums(v['frame']), nums(v['offset']), nums(v['sourceSize']), v['rotated']
        c = im.crop((int(x), int(y), int(x + (h if rot else w)), int(y + (w if rot else h))))
        if rot: c = c.rotate(90, expand=True)
        yield name, c, round((sw - w) / 2 + ox), round((sh - h) / 2 - oy), int(sw), int(sh)

def letters(key, font):
    im = Image.open(io.BytesIO(Z.read(f'assets/kakao_HD/{font}.png'))).convert('RGBA')
    for line in Z.read(f'assets/kakao_HD/{font}.fnt').decode('utf8', 'replace').splitlines():
        if not line.startswith('char id='): continue
        v = {k: int(n) for k, n in re.findall(r'(\w+)=(-?\d+)', line)}
        if v['width'] and v['height']:
            yield f"{key}{chr(v['id'])}", im.crop((v['x'], v['y'], v['x'] + v['width'], v['y'] + v['height'])), v['xoffset'], v['yoffset'], v['xadvance'], 49

def main():
    os.makedirs(OUT, exist_ok=True)
    atlas = {}
    for i, (page, sheets) in enumerate(PAGES.items()):
        pics = [(n.replace(cut, '', 1)[:-4], *rest) for s, rx, cut in sheets for n, *rest in frames(s) if re.search(rx, n)]
        if not i: pics += [p for k, f in FONTS.items() for p in letters(k, f)]
        W, x, y, row = 4096 if page in ('ch529', 'ch530', 'ch530fx') else 2048, 1, 1, 0
        for p in sorted(pics, key=lambda p: -p[1].height):      # เรียงสูงไปเตี้ย วางเป็นแถว
            w, h = p[1].size
            if x + w + 1 > W: x, y, row = 1, y + row + 2, 0
            assert p[0] not in atlas, p[0]
            atlas[p[0]] = [x, y, w, h, *p[2:], i]; x += w + 2; row = max(row, h)
        sheet = Image.new('RGBA', (W, y + row + 1))
        for name, c, *_ in pics: sheet.paste(c, tuple(atlas[name][:2]))
        assert sheet.height <= 4096, sheet.size
        sheet.save(os.path.join(OUT, page + '.png'), optimize=True); print(page, len(pics), 'ภาพ', sheet.size)
    themes = []
    for t, rates in THEMES + SKIES:
        layers = {}; floor = '#000'
        for name, c, ox, oy, sw, sh in frames(f'kakao_SD/{t}_bg'):
            if name.endswith('_black.png'): floor = '#%02x%02x%02x' % c.getpixel((0, 0))[:3]; continue
            full = Image.new('RGBA', (sw, sh)); full.paste(c, (ox, oy)); full.save(os.path.join(OUT, name), optimize=True); layers[name[:-4]] = sw * 2
        themes.append(dict(key=t, floor=floor, layers=[dict(file=n, w=layers[n], rate=r) for n, r in zip(sorted(layers), rates, strict=True)]))
    snd = lambda n: Z.read(f'assets/SoundData_Android/{n}.ogg')
    for out, name in dict(bgm='bgm_main', fever0='bgm_fever', fever1='bgm_fever2', fever2='bgm_fever3').items():
        with open(os.path.join(OUT, out + '.ogg'), 'wb') as f: f.write(snd(name))
    # เก็บเป็น .js เพราะเปิดแบบดับเบิลคลิก (file://) แล้วเบราว์เซอร์ไม่ให้ fetch ไฟล์
    with open(os.path.join(OUT, 'assets.js'), 'w', encoding='utf8') as f:
        f.write('// สร้างจาก extract.py อย่าแก้ด้วยมือ\n// ชื่อ: [x, y, w, h, เยื้อง x, เยื้อง y, กว้างเดิม, สูงเดิม, แผ่นที่]\n')
        f.write(f'const PAGES = {json.dumps(list(PAGES))};\nconst ATLAS = {json.dumps(atlas)};\nconst THEMES = {json.dumps(themes[:len(THEMES)])};\nconst SKIES = {json.dumps(themes[len(THEMES):])};\nconst SOUNDS = {json.dumps({k: base64.b64encode(snd(v)).decode() for k, v in SOUNDS.items()})};\n')

if __name__ == '__main__': main()
