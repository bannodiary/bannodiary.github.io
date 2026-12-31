#!/usr/bin/env python3
"""Lifeline -> private/ : everything the films need, straight from Lifeline's own data (read only).

  python tools/sync_lifeline.py ["D:/Self System/Lifeline"]     then   python tools/build_wrapped.py

Writes the CSVs build_wrapped.py reads, plus private/dump/<person>.webp + .json: that person's own Dump
cells, picked with the same rule as Lifeline's Wrapped page (js/views/wrap-cells.js) and cut out of the
monthly pictures. Nothing here is public: private/ is gitignored. The old CSVs are kept in private/backup/.
"""
import csv, json, re, shutil, sys, datetime
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PRIV = ROOT / 'private'
YEAR = 2026
FULL, WEAK, KEEP = 24, .3, 8          # one Dump page = 24 cells; below WEAK a face is hard to see
CARD_EDITION = {'blue': 'blue', 'gold': 'gold'}


def rows(p):
    if not p.exists(): return []
    with p.open(encoding='utf-8-sig', newline='') as fh:
        return [{k: (v or '').strip() for k, v in r.items() if k} for r in csv.DictReader(fh)]
def lst(v): return [x.strip() for x in (v or '').split('|') if x.strip()]
def on(v): return str(v).lower() in ('1', 'true', 'yes', 'y', 'x')
def year(v): return int(v[:4]) if re.match(r'\d{4}', v or '') else None
def clamp(v, a, b): return max(a, min(b, v))


def story_box(im):
    """Where the 9:16 story sits inside a phone screenshot: (top, height) as parts of the picture.
    Same rule as story_box in lifeline_server/faces.py, so cells line up with the face tags."""
    W, H = im.size
    if W / H > .545: return 0., 1.
    w, h = 48, round(H * 48 / W)
    px = np.asarray(im.convert('RGB').resize((w, h), Image.BOX)).astype(int)
    def edge(start, step):
        ref, last, miss, r = px[start, 0], start - step, 0, start
        while 0 <= r < h:
            if (np.abs(px[r] - ref).sum(axis=1) < 30).mean() > .55: last, miss = r, 0
            else:
                miss += 1
                if miss >= 4: break
            r += step
        return last + step
    top, bot, win = edge(0, 1), edge(h - 1, -1), w * 16 / 9
    if win >= h: return 0., 1.
    y = (h - win) / 2 if bot - top < h * .3 else min(max((top + bot + 1) / 2 - win / 2, 0), h - win)
    return y / h, win / h


def cover(im, W, H, at):
    """Fill W x H without stretching, keeping the face at `at` in view. Returns the picture and where the face is now."""
    a, b = im.size; k = max(W / a, H / b); w, h = min(a, W / k), min(b, H / k)
    x, y = clamp(at[0] * a - w / 2, 0, a - w), clamp(at[1] * b - h / 2, 0, b - h)
    return im.resize((W, H), Image.LANCZOS, (x, y, x + w, y + h)), (round((at[0] * a - x) / w, 3), round((at[1] * b - y) / h, 3))


class Dumps:
    def __init__(s, base):
        s.dir = base / 'media' / 'MonthDump'
        s.shapes = {}
        s.rows = [r for r in rows(base / 'system/data/dumps.csv') if r['file'] and (s.dir / r['file']).exists()]
        s.cells = {}                                # row id -> {cell: [people]}
        for r in s.rows:
            c = s.cells[r['id']] = defaultdict(list)
            for x in lst(r['cells']):
                i, _, pid = x.partition(':')
                if not i.isdigit() or not pid: continue
                i = s.shape(r)[0].get(int(i), int(i))     # a cell inside a wider frame counts as that frame
                if pid not in c[i]: c[i].append(pid)
        s.faces = {}
        try:
            idx = json.loads((base / 'system/data/faces/index.json').read_text(encoding='utf-8'))
            name = json.loads((base / 'system/data/faces/decisions.json').read_text(encoding='utf-8'))['name']
            for rel, f in idx['files'].items():
                pic = idx['pics'].get(f['sha'])
                if pic and pic['kind'] == 'dump':
                    s.faces[rel.removeprefix('MonthDump/')] = [(f['x'], f['sy'], f['w'], name.get(f['id'], '')) for f in pic['faces']]
        except (OSError, KeyError, ValueError) as e: print('no face data, cells are taken in order:', e)
        s.story = {}

    def grid(s, r):
        m = re.match(r'(\d+)x(\d+)(?= |$)', r['grid'] or '4x6'); return (int(m[1]), int(m[2])) if m else (4, 6)

    def whole(s, r, i, o):
        """The picture a cell belongs to, and where the face is in the whole of it."""
        x, y, w, h = fr = s.frames(r)[i]; at = o.get('at')
        if at: o['at'] = (round((at[0] - x) / w, 3), round((at[1] - y) / h, 3))
        return {**o, 'r': r, 'i': i, 'fr': fr, 'ym': r['month']}

    def sticker(s, r, i):
        """Is a good part of this cell hidden by the 'add yours' card?"""
        a = np.asarray(s.cut(r, i).resize((54, 64), Image.BOX)).astype(int); full = (a.min(axis=2) > 247)
        wide = [m.max() - m.min() + 1 if len(m := np.flatnonzero(row)) and row.sum() > 14 and row[m.min():m.max() + 1].mean() > .55 else 0 for row in full]
        return sum(v > 14 for v in wide) >= 9

    def frames(s, r):
        """{frame: (x, y, w, h) in cells}."""
        return s.shape(r)[1]

    def shape(s, r):
        """(cell -> its frame, {frame: box in cells}, small pictures pasted on top). The same rules as dumpFrOf in Lifeline's js/views/dump.js:
        "4x6 2:2x1" = a picture that fills two cells, " 1000:237_165:80" = a pasted circle, " 1001:000_750:250_083" = a pasted box; both are frames of their own."""
        if r['id'] not in s.shapes:
            g = r['grid'] or '4x6'; c, n = s.grid(r); home = {i: i for i in range(c * n)}; box = {}; ins = []
            for i, w, h in re.findall(r' (\d+):(\d+)x(\d+)', g):
                i, w, h = int(i), int(w), int(h); home.update({i + y * c + x: i for y in range(h) for x in range(w)}); box[i] = (i % c, i // c, w, h)
            for i, x, y, w, h in re.findall(r' (\d{4,}):(\d+)_(\d+):(\d+)(?:_(\d+))?(?= |$)', g):
                ins.append((int(i), int(x) / 1e3, int(y) / 1e3, int(w) / 1e3, int(h) / 1e3 if h else 0))
            box = {i: box.get(i, (i % c, i // c, 1, 1)) for i in home if home[i] == i}
            for i, (x, y, w, h) in list(box.items()):     # a box that hides one whole side of a cell leaves the rest as its picture
                over = [b for b in ((a * c, t * n, (a + p) * c, (t + q) * n) for _, a, t, p, q in ins if q)
                        if b[0] < x + w - .03 and b[2] > x + .03 and b[1] < y + h - .03 and b[3] > y + .03]
                if not over: continue
                def cut(a, size, j):
                    v = sorted({a, a + size, *(b[k] for b in over for k in (j, j + 2) if a <= b[k] <= a + size)})
                    return [q for k, q in enumerate(v) if not k or q - v[k - 1] > .03]
                xs, ys = cut(x, w, 0), cut(y, h, 1)
                free = [(a, t, p, q) for a, p in zip(xs, xs[1:]) for t, q in zip(ys, ys[1:])
                        if not any(b[0] < (a + p) / 2 < b[2] and b[1] < (t + q) / 2 < b[3] for b in over)]
                if free:
                    a, t, p, q = min(f[0] for f in free), min(f[1] for f in free), max(f[2] for f in free), max(f[3] for f in free)
                    box[i] = (a, t, p - a, q - t)
            for i, x, y, w, h in ins:
                box[i] = (x * c, y * n, w * c, h * n) if h else ((x - w) * c, (y - w * 9 / 16) * n, 2 * w * c, 2 * w * 9 / 16 * n)
            s.shapes[r['id']] = home, box, ins
        return s.shapes[r['id']]

    def clean(s, r, i, pid):
        """The part of a frame to show: without the "add yours" card, with this person whole and as many of the others as can be.
        None = nothing in the way, or no such part. The same rule as dumpClean in Lifeline's js/views/dump.js."""
        cards = re.findall(r' 9\d\d:(\d+)_(\d+):(\d+)_(\d+)(?= |$)', r['grid'] or '')
        c, n = s.grid(r); F = v = s.frames(r)[i]; done = False
        if not cards: return None
        all_ = [(x * c, y * n, w * c, p) for x, y, w, p in s.faces.get(r['file'], []) if s.frame_at(r, x, y) == i]
        def keeps(b, a, m):                         # a side that was the frame's own edge does not count
            x, y, w, _ = a; e = 1e-6
            return ((b[0] <= F[0] + e or x - w * m >= b[0]) and (b[0] + b[2] >= F[0] + F[2] - e or x + w * m <= b[0] + b[2])
                    and (b[1] <= F[1] + e or y - w * m * 1.1 >= b[1]) and (b[1] + b[3] >= F[1] + F[3] - e or y + w * m * 1.1 <= b[1] + b[3])
                    and b[0] < x < b[0] + b[2] and b[1] < y < b[1] + b[3])
        for k in cards:
            a, t, p, q = (int(z) / 1e3 for z in k); x0, y0, x1, y1 = a * c - .02, t * n - .02, (a + p) * c + .02, (t + q) * n + .02
            x, y, w, h = v
            if x0 >= x + w - .03 or x1 <= x + .03 or y0 >= y + h - .03 or y1 <= y + .03: continue
            best, top = None, 0
            for b in ((x, y, x0 - x, h), (x1, y, x + w - x1, h), (x, y, w, y0 - y), (x, y1, w, y + h - y1)):
                m = min(b[2], b[3])
                if m < .28 or any(f[3] == pid for f in all_) and not any(f[3] == pid and keeps(b, f, .55) for f in all_): continue
                g = m * m * (1.3 if b[2] >= 1.5 * b[3] else 1) * (.4 + (sum(keeps(b, f, .4) for f in all_) / len(all_) if all_ else 1))
                if g > top: best, top = b, g
            if not best: return None
            v, done = best, True
        return v if done else None

    def covered(s, r, i):
        """How much a card over this frame costs it: 1 = nothing there."""
        c, n = s.grid(r); x, y, w, h = s.frames(r)[i]
        for k in re.findall(r' 9\d\d:(\d+)_(\d+):(\d+)_(\d+)(?= |$)', r['grid'] or ''):
            a, t, p, q = (int(z) / 1e3 for z in k)
            if a * c < x + w - .05 and (a + p) * c > x + .05 and t * n < y + h - .05 and (t + q) * n > y + .05: return True
        return False

    def frame_at(s, r, x, y):
        """The frame at a point (0..1) of the dump: a pasted circle, a pasted box, then the cell behind."""
        home, _, ins = s.shape(r); c, n = s.grid(r)
        near = [(d, k, p[0]) for k, p in enumerate(ins) if not p[4] and (d := ((x - p[1]) ** 2 + ((y - p[2]) * 16 / 9) ** 2) ** .5 / p[3]) <= 1]
        if near: near.sort(key=lambda v: (v[0], -v[1])); return near[0][2]
        flat = [(p[3] * p[4], k, p[0]) for k, p in enumerate(ins) if p[4] and p[1] <= x < p[1] + p[3] and p[2] <= y < p[2] + p[4]]
        if flat: return min(flat)[2]
        return home[clamp(int(y * n), 0, n - 1) * c + clamp(int(x * c), 0, c - 1)]

    def score(s, r, i, pid):
        """0..1: a clear face, whole inside the frame, among few others. Also where it is, in cells."""
        c, n = s.grid(r); X, Y, W, H = s.frames(r)[i]
        here = [f for f in s.faces.get(r['file'], []) if s.frame_at(r, f[0], f[1]) == i]
        best, at = 0, None
        for x, y, w0, who in here:
            if who != pid: continue
            w = w0 * c; h = w * 1.1; cx, cy = x * c - X, y * n - Y
            gap = min(cx - w / 2, W - cx - w / 2, cy - h / 2, H - cy - h / 2) / w
            v = clamp((w - .05) / .17, .1, 1) ** .7 * clamp(.65 + gap * .7, .15, 1)
            if v > best: best, at = v, (x * c, y * n)
        return (best * clamp(1.1 - len(here) * .05, .5, 1), at) if at else (.25, None)

    def pick(s, p, avoid):
        """The cells to show: 48+ -> 48 (two Dumps), 24+ -> the best 24, fewer -> what looks good."""
        mine = set(lst(p.get('wrap_cells')))
        L = []
        for r in s.rows:
            for i, who in s.cells[r['id']].items():
                k = f"{r['id']}:{i}"
                if p['id'] not in who or '-' + k in mine: continue
                pin = '+' + k in mine
                if not pin and avoid & set(who): continue
                sc, at = s.score(r, i, p['id'])
                hid = 1
                if s.covered(r, i): v, f = s.clean(r, i, p['id']), s.frames(r)[i]; hid = .5 + .5 * v[2] * v[3] / (f[2] * f[3]) if v else .5
                elif ' 9' not in (r['grid'] or '') and s.sticker(r, i): hid = .5     # a dump whose card is not written down yet
                L.append(s.whole(r, i, {'s': sc * hid, 'at': at, 'pin': pin}))
        best = {}                                   # a big picture can carry the same friend in two cells: once is enough
        for o in L:
            k = (o['r']['id'], o['fr'])
            if k not in best or (o['pin'], o['s']) > (best[k]['pin'], best[k]['s']): best[k] = o
        L = list(best.values())
        goal = 48 if len(L) >= 48 else 24
        fill = goal if len(L) >= FULL else KEEP     # a full page beats a page with holes
        out, used = [], Counter()
        def take(o): out.append(o); used[o['ym']] += 1
        for o in L:
            if o['pin'] and len(out) < goal: take(o)
        rest = [o for o in L if o not in out]
        yms = sorted(o['ym'] for o in rest if o['s'] >= WEAK)
        for o in rest:                              # how it began, and now
            if yms and o['s'] >= WEAK and o['ym'] in (yms[0], yms[-1]): o['s'] *= 1.2
        while rest and len(out) < goal:             # months already used count less, so the years spread out
            ok = [o for o in rest if o['s'] >= WEAK] or (rest if len(out) < fill else [])
            if not ok: break
            b = max(ok, key=lambda o: o['s'] * .82 ** used[o['ym']]); take(b); rest.remove(b)
        # this year's cells beyond the Dump page: the opening, airtime, finale and share picture use this year first
        now = sorted((o for o in L if o['ym'].startswith(str(YEAR)) and o not in out), key=lambda o: -o['s'])
        n = sum(o['ym'].startswith(str(YEAR)) for o in out)
        more = [o for i, o in enumerate(now) if (o['s'] >= WEAK and n + i < 14) or n + i < 3]
        for part in (out, more): part.sort(key=lambda o: (o['ym'], o['r']['file'], o['i']))
        for o in more: o['more'] = 1
        return out + more, len(L)

    def facts(s, p, picked, avoid, names, kin=()):
        """Small true stories from every Dump: who shares their frames, the busiest month, a streak, and so on.
        Only what is there is told. names = {id: nickname} of friends who may be named (their own film is published)."""
        L = [(r, i, who) for r in s.rows for i, who in s.cells[r['id']].items() if p['id'] in who and not avoid & set(who)]
        f, months = {}, Counter(r['month'] for r, _, _ in L)
        co = Counter(q for _, _, who in L for q in who if q in names and q != p['id'])
        def along(ids):                             # the three they share most frames with, each with their own picture of the two together
            who, used = [], set()
            for q, n in [(q, n) for q, n in co.most_common() if n > 1 and q in ids][:3]:
                both = [c for c in L if q in c[2]]
                r, i, _ = max([c for c in both if (c[0]['id'], s.frames(c[0])[c[1]]) not in used] or both, key=lambda c: min(s.score(c[0], c[1], p['id'])[0], s.score(c[0], c[1], q)[0]) - .03 * len(c[2]))
                used.add((r['id'], s.frames(r)[i]))
                o = next((o for o in picked if o['r'] is r and o['fr'] == s.frames(r)[i]), None)
                if not o: o = s.whole(r, i, {'at': s.score(r, i, p['id'])[1], 'more': 1}); picked.append(o)
                who.append({'name': names[q], 'n': n, 'photo': picked.index(o)})
            return who
        who = along(names)
        if who: f['partner'] = {'photo': who[0]['photo'], 'who': who}
        if p['id'] in kin:                          # the family's own page names only the family
            who = along(kin)
            if who: f['kin'] = who
        # for the charts: every tagged frame, by month of this year and by year
        every = [r['month'] for r in s.rows for who in s.cells[r['id']].values() if p['id'] in who]
        f['m26'] = [every.count(f'{YEAR}-{m:02d}') for m in range(1, 13)]
        f['years'] = {y: sum(m.startswith(str(y)) for m in every) for y in sorted({int(r['month'][:4]) for r in s.rows})}
        duo = sum(set(who) == {p['id'], 'me'} for _, _, who in L)
        if duo: f['duo'] = duo
        if len(months) > 1: f['first'] = min(months); f['months'] = len(months)
        (m, n), *rest = months.most_common(2) or [('', 0)]
        if n > 2 and (not rest or rest[0][1] < n): f['peak'] = [m, n]
        run = best = 0; last = None
        for k in sorted(int(m[:4]) * 12 + int(m[5:]) for m in months):
            run = run + 1 if k - 1 == last else 1; last = k; best = max(best, run)
        if best > 2: f['streak'] = best
        crew = max((len(who) for _, _, who in L), default=0)
        if crew > 4: f['crew'] = crew
        return f

    def page(s, r):
        if r['file'] not in s.story:
            im = Image.open(s.dir / r['file']).convert('RGB'); t, h = story_box(im)
            s.story[r['file']] = im.crop((0, round(t * im.height), im.width, round((t + h) * im.height)))
        return s.story[r['file']]

    def cut_whole(s, o):
        im = s.page(o['r']); c, n = s.grid(o['r']); W, H = im.width / c, im.height / n; x, y, w, h = o['fr']
        pic = im.crop((round(x * W) + 1, round(y * H) + 1, round((x + w) * W) - 1, round((y + h) * H) - 1))
        if not any(p[0] == o['i'] and not p[4] for p in s.shape(o['r'])[2]): return pic
        a, b = pic.size                             # a pasted circle: its corners belong to other pictures, so fill them from the circle itself
        back = pic.crop((round(a * .15), round(b * .15), round(a * .85), round(b * .85))).resize((a, b)).filter(ImageFilter.GaussianBlur(a / 14)).point(lambda v: v * .8)
        mask = Image.new('L', (a * 4, b * 4)); ImageDraw.Draw(mask).ellipse((4, 4, a * 4 - 5, b * 4 - 5), fill=255)
        back.paste(pic, (0, 0), mask.resize((a, b), Image.LANCZOS)); return back

    def cut(s, r, i):
        return s.cut_whole({'r': r, 'i': i, 'fr': s.frames(r)[i]})


def main(base):
    data = base / 'system' / 'data'
    T = {n: rows(data / f'{n}.csv') for n in ('people', 'events', 'awards', 'collectibles', 'design_prints', 'taglib')}
    people = [p for p in T['people'] if p['role'] not in ('self', 'entity')]
    ok = {p['id'] for p in people}
    # years Banno told me outside Lifeline (private/known.csv). A date written on the person in Lifeline always wins
    told = {r['person_id']: r['known'] for r in rows(PRIV / 'known.csv')} if (PRIV / 'known.csv').exists() else {}
    for p in people:
        if p['id'] in told and not p['known'] and not p['met']: p['known'] = told[p['id']]
    fam = {p['id'] for p in people if p['role'] == 'family'}   # they are there from 1 January, so they are counted on their own
    # a camp's juniors (role camper): known through that camp. Their houses, and the word for them, are parts of it, not worlds of their own
    camp = {p['id']: next((t for t in reversed(lst(p['tags'])) if re.fullmatch(r'[A-Z]+\d+', t)), '') for p in people if p['role'] == 'camper'}
    part = lambda p: [t for t in lst(p['tags']) if t != 'น้องค่าย' and t != camp[p['id']] and not camp[p['id']].startswith(t)]
    houses = {t for p in people if p['id'] in camp for t in part(p)}
    old = {r['person_id']: r for r in rows(PRIV / 'people.csv')}
    if (PRIV / 'people.csv').exists():
        b = PRIV / 'backup' / datetime.datetime.now().strftime('%Y%m%d-%H%M'); b.mkdir(parents=True, exist_ok=True)
        for f in PRIV.glob('*.csv'): shutil.copy2(f, b / f.name)
    D = Dumps(base)
    outside = {t['name'] for t in T['taglib'] if on(t['outside'])}   # groups I am not part of are not "ours"

    # ── the first day we met this year, in order, for everyone Banno wrote down
    met = {}
    for a in T['awards']:
        if a['year'] == str(YEAR) and a['kind'] == 'met' and a['date']:
            for pid in set(lst(a['people'])) - fam: met[pid] = min(a['date'], met.get(pid, '9'))
    order = {pid: i for i, (pid, _) in enumerate(sorted(met.items(), key=lambda kv: (kv[1], kv[0])), 1)}

    ev = defaultdict(list)
    for e in T['events']:
        for pid in {e['lane'], *lst(e['with'])} & ok: ev[pid].append(e)
    # friends from the YWC circle with nothing else written down yet (no frame, date or event) are told through YWC as well
    framed = {q for c in D.cells.values() for who in c.values() for q in who}
    camp.update({p['id']: 'YWC' for p in people if p['role'] == 'friend' and 'YWC' in lst(p['tags']) and p['id'] not in framed and not p['met'] and not ev[p['id']] and p['id'] not in met})
    # ── since when (Banno, 2026-12-31): a date written on the person is when we really got to know each other ("known" before "met"), and
    # anything found from before it (a frame, an event, "met") only counts as passing by. With nothing written: the oldest of the date on
    # their # and what was found. Family is left alone. by = 'frame' when only a picture says so: the films word it as that, never as "new".
    since_of = {t['name']: t['since'] for t in T['taglib'] if year(t.get('since'))}   # a half-typed date is not one
    frame1 = {}
    for r in D.rows:
        for who in D.cells[r['id']].values():
            for q in who: frame1[q] = min(r['month'], frame1.get(q, '9'))
    def began(p):                                   # -> (date, by, year of passing by)
        real = p['known'] or p['met']; e1 = min(('-'.join(x.zfill(2) for x in (e['year'], e['month'], e['day']) if x) for e in ev[p['id']] if e['year']), default='')
        found = [x for x in (frame1.get(p['id'], ''), e1) if x]
        if p['known'] and p['met'] and p['met'][:4] == p['known'][:4]: real = p['met']   # the same year: the fuller date
        if p['role'] == 'family': return p['met'], 'typed', ''
        if real:
            old_ = min([x[:4] for x in [p['met'], *found] if x], default='')
            return real, 'typed', old_ if old_ < real[:4] else ''
        tag = min((since_of[t] for t in lst(p['tags']) if t in since_of), default='')
        d = min([x for x in (tag, *found) if x], default='')
        return d, 'tag' if tag and (d == tag or tag[:4] == d[:4]) else 'frame' if d and d == frame1.get(p['id']) else 'event' if d else '', ''
    def seen_how(p, y):                             # how we first crossed paths: Banno's own words, or a # that began that very year (any other # may have come later)
        return p.get('seen_how', '')[:80] or next((t for t in lst(p['tags']) if y and t != 'น้องค่าย' and since_of.get(t, '')[:4] == y), '')
    def gap(p):                                     # days from drifting apart to the first time we met again this year
        d = lambda y, m, x: datetime.date(int(y), int(m or 1), int(x or 1))
        if not year(p['apart_since']): return ''
        a = d(*(p['apart_since'].split('-') + ['', ''])[:3])
        back = sorted(d(e['year'], e['month'], e['day']) for e in ev[p['id']] if e['year'] == str(YEAR))
        back = [x for x in back if x > a]
        return (back[0] - a).days if back else ''
    KINDS = {'new': 'new', 'new_close': 'new', 'closer': 'long_time', 'reunion': 'reunion', 'long_time': 'long_time', 'family': 'long_time', 'camp': 'camp'}
    def kind(p):
        if p['story_type'] in KINDS: return p['story_type']
        if camp.get(p['id']): return 'camp'
        d, by, passed = began(p)
        m = None if by == 'frame' and frame1.get(p['id'], '9')[:4] == d[:4] == str(YEAR) and not any(e['year'] for e in ev[p['id']]) else year(d)
        if p['role'] == 'family': return 'family'
        if passed and p['known'][:4] == str(YEAR): return 'closer'
        if m == YEAR: return 'new_close' if year(p['close_since']) == YEAR else 'new'
        if gap(p) != '': return 'reunion'
        return 'closer' if YEAR in (year(p['known']), year(p['close_since'])) else 'long_time'

    def hints(p, c, origin):                        # where they are from, the most exact first: YWC20 and not YWC, PSUIC DM5 and not PSU
        T_ = [t for t in lst(p['tags']) if t != 'น้องค่าย']
        if p['role'] == 'camper' and c: return [' '.join(filter(None, (c, next(iter(part(p)), ''))))]
        T_ = ([origin] if origin and origin not in T_ else []) + T_
        T_ = [t for t in T_ if not any(u != t and u.startswith(t) for u in T_)]                      # YWC goes when YWC20 is there
        first = sorted((t for t in T_ if origin and t.startswith(origin)), key=lambda t: not re.search(r'\d', t))
        return first + [t for t in T_ if t not in first]

    P = []
    for p in people:
        d0, by, passed = began(p); d0 = '' if by == 'frame' and d0.startswith(str(YEAR)) and kind(p) not in ('new', 'new_close') else d0
        k = kind(p); c = camp.get(p['id'], ''); tags = [c] if c else [t for t in lst(p['tags']) if t not in houses and t != 'น้องค่าย']; was = old.get(p['id'], {})
        P.append({'person_id': p['id'], 'nickname': p['name'], 'first_met_year': year(d0) or '', 'met_by': by if d0 else '', 'seen_year': passed, 'seen_how': seen_how(p, passed) if passed else '', 'origin': p['origin'] or (tags[0] if tags else ''),
                  'origin_color': p['origin_color'], 'story_type': KINDS[k], 'story_kind': k, 'reunion_gap_days': gap(p) if KINDS[k] == 'reunion' else '',
                  'status': 'memorial' if p['died'] else 'active', 'story_mode': 'memorial' if p['died'] else 'normal',
                  'publish': 'yes' if on(p['wrapped_publish']) else 'no', 'access_token': p['wrapped_token'],
                  'universes': '|'.join(t for t in tags if t not in outside), 'aliases': '|'.join(lst(p['aliases'])),
                  'unexpected': 'yes' if on(p['wrap_unexpected']) or p['story_type'] == 'unexpected' else 'no',
                  'first_met_date': met.get(p['id'], d0) if year(d0) == YEAR else d0,
                  'met_this_year': met.get(p['id'], ''), 'met_no': order.get(p['id'], ''), 'met_of': len(order), 'avoid': 'yes' if p['apart_reason'] == 'conflict' else 'no', 'family': 'yes' if p['id'] in fam else 'no', 'hints': '|'.join(hints(p, c, p['origin'] or (tags[0] if tags else ''))), 'camp': c, 'house': next(iter(part(p)), '') if p['role'] == 'camper' and c else '',
                  'memorial_ok': was.get('memorial_ok', ''), 'wish_next': was.get('wish_next', ''), 'message': p['message'] or was.get('message', '')})
    def put(name, head, data_):
        with (PRIV / name).open('w', encoding='utf-8-sig', newline='') as fh:
            w = csv.writer(fh); w.writerow(head); w.writerows(data_)
    PRIV.mkdir(exist_ok=True)
    put('people.csv', list(P[0]), [list(p.values()) for p in P])

    year_rows = lambda y: [r for r in D.rows if r['month'].startswith(str(y))]
    size = lambda r: D.grid(r)[0] * D.grid(r)[1]
    put('dump_months.csv', ['month', 'cells', 'image'], [[r['month'], size(r), ''] for r in year_rows(YEAR)])
    put('dump_appearances.csv', ['month', 'cell', 'person_id', 'image'],
        [[r['month'], f"{r['id']}:{i}", pid, ''] for r in year_rows(YEAR) for i, who in D.cells[r['id']].items() for pid in who if pid in ok])
    # last year: counted from the tags; a hand count typed in Lifeline (Dump Bingo) wins
    prev, total = Counter(), sum(map(size, year_rows(YEAR - 1)))
    for r in year_rows(YEAR - 1):
        for who in D.cells[r['id']].values(): prev.update(x for x in who if x in ok)
    for p in people:
        if p['prev_slots'].isdigit() and int(p['prev_slots']): prev[p['id']] = int(p['prev_slots'])
    put('prev_stats.csv', ['person_id', 'slots', 'airtime', 'rank', 'total_slots', 'all_rank'],   # rank: among family, or among everyone else
        [[pid, n, round(n / total * 100, 2) if total else '', 1 + sum(v > n for q, v in prev.items() if (q in fam) == (pid in fam)), total, 1 + sum(v > n for v in prev.values())] for pid, n in prev.most_common()])
    put('achievements.csv', ['person_id', 'year', 'achievement_id', 'title', 'desc', 'kind'],
        [[pid, a['year'], '', 'Banno Award: ' + a['category'], a['note'], a['tier'] or 'gold'] for a in T['awards'] if a['kind'] == 'special' and a['category'] for pid in lst(a['people']) if pid in ok])
    put('collectibles.csv', ['person_id', 'year', 'edition', 'serial', 'received_date', 'access_token'],
        [[c['person'], c['year'], CARD_EDITION.get(c['design_id'], ''), c['serial'], c['received_date'], '', c['design_id']][:6] for c in T['collectibles'] if c['person'] in ok and c['design_id'] in CARD_EDITION]
        + [[c['person'], c['year'], c['design_id'] if c['design_id'].startswith(('glory', 'golden')) else c['design_id'].split('-')[0], c['serial'], c['received_date'], ''] for c in T['collectibles'] if c['person'] in ok and c['design_id'] and c['design_id'] not in CARD_EDITION])
    put('designs.csv', ['design_id', 'printed'], [[d['id'], d['printed']] for d in T['design_prints']])
    put('memories.csv', ['person_id', 'date', 'event', 'src', 'caption', 'highlight'],
        [[pid, '-'.join(x.zfill(2) for x in (e['year'], e['month'], e['day']) if x), e['id'], '', e['title'], 'yes' if on(e['highlight']) else 'no']
         for e in T['events'] if e['year'] == str(YEAR) for pid in lst(e['with']) if pid in ok])

    # ── the framed picture given to a friend who has left (Lifeline's media/กรอบรูป, "name [id].jpg" and its words)
    fdir = PRIV / 'frame'; fdir.mkdir(exist_ok=True)
    for f in fdir.iterdir(): f.unlink()
    for p in people:
        got = [f for f in (base / 'media' / 'กรอบรูป').glob('*') if p['died'] and f"[{p['id']}]" in f.name and f.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp')]
        if not got: continue
        ImageOps.exif_transpose(Image.open(got[-1])).convert('RGB').resize((1000, 707), Image.LANCZOS).save(fdir / f"{p['id']}.webp", quality=84, method=6)
        words = got[-1].with_suffix('.txt'); L = words.read_text(encoding='utf-8-sig').splitlines() if words.exists() else []
        (fdir / f"{p['id']}.txt").write_text(next((t.strip() for t in L if t.strip() and not re.match(r'\s*(โอกาส|วันที่|มอบเมื่อ)\s*[:：]', t)), ''), encoding='utf-8')

    # ── each person's own Dump cells
    out = PRIV / 'dump'; shutil.rmtree(out, ignore_errors=True); out.mkdir(exist_ok=True)
    for f in out.iterdir(): f.unlink()              # Windows sometimes lets go of the folder a moment late
    avoid = {p['id'] for p in people if p['apart_reason'] == 'conflict'}
    hist = Counter()
    names = {p['id']: p['name'] for p in people if on(p['wrapped_publish']) and not p['died'] and p['id'] not in avoid}
    # the photo taken when this year's card was handed over: private/cards/cards.csv (person_id, file, date), written once by hand
    cdir = PRIV / 'cards'; given = {}
    if (cdir / 'cards.csv').exists():
        with (cdir / 'cards.csv').open(encoding='utf-8-sig', newline='') as fh: given = {c['person_id']: c for c in csv.DictReader(fh) if (cdir / c['file']).exists()}
    for p in people + [{**q, 'wrapped_publish': '1'} for q in T['people'] if q['role'] == 'self']:   # and Banno's own year
        if not on(p['wrapped_publish']): continue
        L, seen = D.pick(p, avoid - {p['id']})
        facts = D.facts(p, L, avoid - {p['id']}, names, fam) if L else {}
        n = sum('more' not in o for o in L)
        hist[f'{n} cells' if n in (24, 48) else '0' if not L else '1-5' if n < 6 else '6-23'] += 1
        if p['id'] in given: c = given[p['id']]; L.append({'pic': cdir / c['file'], 'ym': c['date'][:7], 'at': (.5, .4), 'more': 0 if p['died'] else 2})   # last, so the numbers in facts stay right; a friend who left has only the Dump page, so it stands there
        if not L: continue
        W, H, C = 216, 256, 6
        # every picture has one upright place; a wide one also has its whole self after them, on two places side by side
        put_, end = [], len(L)
        for k, o in enumerate(L):
            if 'pic' in o: put_.append((Image.open(o['pic']).convert('RGB').resize((W, H), Image.LANCZOS), k)); o['wide'] = 0; continue
            im, at, o['wide'] = D.cut_whole(o), o['at'] or (.5, .4), 0
            (x, y, w, h), v = o['fr'], D.clean(o['r'], o['i'], p['id'])
            if v:                                   # zoom past the "add yours" card
                W0, H0 = im.size; at = (clamp((at[0] * w + x - v[0]) / v[2], 0, 1), clamp((at[1] * h + y - v[1]) / v[3], 0, 1))
                im = im.crop((round((v[0] - x) / w * W0), round((v[1] - y) / h * H0), round((v[0] - x + v[2]) / w * W0), round((v[1] - y + v[3]) / h * H0))); w, h = v[2], v[3]
            if w > h * 1.5:
                im, at = cover(im, W * 2, H, at); o['at'] = at
                end += end % C == C - 1; o['wide'] = end; end += 2
                put_.append((im, o['wide']))
                left = clamp(at[0] * 2 - .5, 0, 1); o['at'] = (round(at[0] * 2 - left, 3), at[1])
                im = im.crop((round(left * W), 0, round(left * W) + W, H))
            else: im, o['at'] = cover(im, W, H, at)
            put_.append((im, k))
        sheet = Image.new('RGB', (W * C, H * -(-end // C)))
        for im, k in put_: sheet.paste(im, (k % C * W, k // C * H))
        sheet.save(out / f"{p['id']}.webp", quality=80, method=4)
        info = {'cols': C, 'w': W, 'h': H, 'seen': seen, 'facts': facts, 'cells': [[o['ym'], *(o['at'] or (.5, .4)), o.get('more', 0), o['wide']] for o in L]}
        (out / f"{p['id']}.json").write_text(json.dumps(info), encoding='utf-8')
    # ── Banno's own film: how much of the year, and what was given away
    me = next((p for p in T['people'] if p['role'] == 'self'), None)
    if me:
        gave = [a for a in T['awards'] if a['kind'] == 'special' and a['category'] and a['year'] == str(YEAR)]
        (PRIV / 'me.json').write_text(json.dumps({'id': me['id'], 'name': me['name'], 'slots': sum(me['id'] in who for r in year_rows(YEAR) for who in D.cells[r['id']].values()),
            'dumps': len(year_rows(YEAR)), 'awards': sum(len(set(lst(a['people'])) & ok) for a in gave), 'cards': len({c['person'] for c in T['collectibles'] if c['year'] == str(YEAR) and c['person'] in ok})}, ensure_ascii=False), encoding='utf-8')
    print(f'{len(P)} people, {len(year_rows(YEAR))} Dumps in {YEAR}; own Dump cells per film: {dict(hist)}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(Path(sys.argv[1] if len(sys.argv) > 1 else r'D:\Self System\Lifeline'))
