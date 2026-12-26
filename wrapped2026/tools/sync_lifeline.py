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
from PIL import Image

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


class Dumps:
    def __init__(s, base):
        s.dir = base / 'media' / 'MonthDump'
        s.rows = [r for r in rows(base / 'system/data/dumps.csv') if r['file'] and (s.dir / r['file']).exists()]
        s.cells = {}                                # row id -> {cell: [people]}
        for r in s.rows:
            c = s.cells[r['id']] = defaultdict(list)
            for x in lst(r['cells']):
                i, _, pid = x.partition(':')
                if i.isdigit() and pid and pid not in c[int(i)]: c[int(i)].append(pid)
        s.faces = {}
        try:
            idx = json.loads((base / 'system/data/faces/index.json').read_text(encoding='utf-8'))
            name = json.loads((base / 'system/data/faces/decisions.json').read_text(encoding='utf-8'))['name']
            for rel, f in idx['files'].items():
                pic = idx['pics'].get(f['sha'])
                if pic and pic['kind'] == 'dump':
                    s.faces[rel.removeprefix('MonthDump/')] = [(f['x'], f['sy'], f['w'], name.get(f['id'], '')) for f in pic['faces']]
        except (OSError, KeyError, ValueError) as e: print('no face data, cells are taken in order:', e)
        s.story, s.frame = {}, {}

    def grid(s, r):
        m = re.match(r'(\d+)x(\d+)(?= |$)', r['grid'] or '4x6'); return (int(m[1]), int(m[2])) if m else (4, 6)

    def whole(s, r, i, o):
        """The picture a cell belongs to, and where the face is in the whole of it."""
        x, y, w, h = fr = s.frames(r)[i]; c = s.grid(r)[0]; at = o.get('at')
        if at: o['at'] = (round((i % c - x + at[0]) / w, 3), round((i // c - y + at[1]) / h, 3))
        return {**o, 'r': r, 'i': i, 'fr': fr, 'ym': r['month']}

    def sticker(s, r, i):
        """Is a good part of this cell hidden by the 'add yours' card?"""
        a = np.asarray(s.cut(r, i).resize((54, 64), Image.BOX)).astype(int); full = (a.min(axis=2) > 247)
        wide = [m.max() - m.min() + 1 if len(m := np.flatnonzero(row)) and row.sum() > 14 and row[m.min():m.max() + 1].mean() > .55 else 0 for row in full]
        return sum(v > 14 for v in wide) >= 9

    def frames(s, r):
        """{cell: (x, y, w, h) in cells}: a picture can fill several cells. Written in Lifeline as "4x6 2:2x1 8:2x2"."""
        if r['id'] not in s.frame:
            c, n = s.grid(r); out = {i: (i % c, i // c, 1, 1) for i in range(c * n)}
            for i, w, h in re.findall(r' (\d+):(\d+)x(\d+)', r['grid'] or ''):
                i, w, h = int(i), int(w), int(h); out.update({i + y * c + x: (i % c, i // c, w, h) for y in range(h) for x in range(w)})
            s.frame[r['id']] = out
        return s.frame[r['id']]

    def score(s, r, i, pid):
        """0..1: a clear face, whole inside the cell, among few others. Also where it is in the cell."""
        c, n = s.grid(r)
        here = [f for f in s.faces.get(r['file'], []) if clamp(int(f[1] * n), 0, n - 1) * c + clamp(int(f[0] * c), 0, c - 1) == i]
        best, at = 0, None
        for x, y, w0, who in here:
            if who != pid: continue
            w = w0 * c; h = w * 1.1; cx, cy = x * c - i % c, y * n - i // c
            gap = min(cx - w / 2, 1 - cx - w / 2, cy - h / 2, 1 - cy - h / 2) / w
            v = clamp((w - .05) / .17, .1, 1) ** .7 * clamp(.65 + gap * .7, .15, 1)
            if v > best: best, at = v, (round(cx, 3), round(cy, 3))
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
                L.append(s.whole(r, i, {'s': sc * (.5 if s.sticker(r, i) else 1), 'at': at, 'pin': pin}))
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

    def facts(s, p, picked, avoid, names):
        """Small true stories from every Dump: who shares their frames, the busiest month, a streak, and so on.
        Only what is there is told. names = {id: nickname} of friends who may be named (their own film is published)."""
        L = [(r, i, who) for r in s.rows for i, who in s.cells[r['id']].items() if p['id'] in who and not avoid & set(who)]
        f, months = {}, Counter(r['month'] for r, _, _ in L)
        co = Counter(q for _, _, who in L for q in who if q in names and q != p['id'])
        top = [(q, n) for q, n in co.most_common(3) if n > 1]
        if top:
            who, used = [], set()
            for q, n in top:                        # each of them with their own picture of the two together
                both = [c for c in L if q in c[2]]
                r, i, _ = max([c for c in both if (c[0]['id'], s.frames(c[0])[c[1]]) not in used] or both, key=lambda c: min(s.score(c[0], c[1], p['id'])[0], s.score(c[0], c[1], q)[0]) - .03 * len(c[2]))
                used.add((r['id'], s.frames(r)[i]))
                o = next((o for o in picked if o['r'] is r and o['fr'] == s.frames(r)[i]), None)
                if not o: o = s.whole(r, i, {'at': s.score(r, i, p['id'])[1], 'more': 1}); picked.append(o)
                who.append({'name': names[q], 'n': n, 'photo': picked.index(o)})
            f['partner'] = {'photo': who[0]['photo'], 'who': who}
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
        return im.crop((round(x * W) + 1, round(y * H) + 1, round((x + w) * W) - 1, round((y + h) * H) - 1))

    def cut(s, r, i):
        im = s.page(r); c, n = s.grid(r); w, h = im.width / c, im.height / n; x, y = i % c, i // c
        return im.crop((round(x * w) + 1, round(y * h) + 1, round((x + 1) * w) - 1, round((y + 1) * h) - 1))


def main(base):
    data = base / 'system' / 'data'
    T = {n: rows(data / f'{n}.csv') for n in ('people', 'events', 'awards', 'collectibles', 'design_prints', 'taglib')}
    people = [p for p in T['people'] if p['role'] != 'self']
    ok = {p['id'] for p in people}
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
            for pid in lst(a['people']): met[pid] = min(a['date'], met.get(pid, '9'))
    order = {pid: i for i, (pid, _) in enumerate(sorted(met.items(), key=lambda kv: (kv[1], kv[0])), 1)}

    ev = defaultdict(list)
    for e in T['events']:
        for pid in {e['lane'], *lst(e['with'])} & ok: ev[pid].append(e)
    def gap(p):                                     # days from drifting apart to the first time we met again this year
        d = lambda y, m, x: datetime.date(int(y), int(m or 1), int(x or 1))
        if not year(p['apart_since']): return ''
        a = d(*(p['apart_since'].split('-') + ['', ''])[:3])
        back = sorted(d(e['year'], e['month'], e['day']) for e in ev[p['id']] if e['year'] == str(YEAR))
        back = [x for x in back if x > a]
        return (back[0] - a).days if back else ''
    KINDS = {'new': 'new', 'new_close': 'new', 'closer': 'long_time', 'reunion': 'reunion', 'long_time': 'long_time', 'family': 'long_time'}
    def kind(p):
        if p['story_type'] in KINDS: return p['story_type']
        m = year(p['met']) or min((int(e['year']) for e in ev[p['id']] if e['year']), default=None)
        if p['role'] == 'family': return 'family'
        if m == YEAR: return 'new_close' if year(p['close_since']) == YEAR else 'new'
        if gap(p) != '': return 'reunion'
        return 'closer' if YEAR in (year(p['known']), year(p['close_since'])) else 'long_time'

    P = []
    for p in people:
        k = kind(p); tags = lst(p['tags']); was = old.get(p['id'], {})
        P.append({'person_id': p['id'], 'nickname': p['name'], 'first_met_year': year(p['met']) or '', 'origin': p['origin'] or (tags[0] if tags else ''),
                  'origin_color': p['origin_color'], 'story_type': KINDS[k], 'story_kind': k, 'reunion_gap_days': gap(p) if KINDS[k] == 'reunion' else '',
                  'status': 'memorial' if p['died'] else 'active', 'story_mode': 'memorial' if p['died'] else 'normal',
                  'publish': 'yes' if on(p['wrapped_publish']) else 'no', 'access_token': p['wrapped_token'],
                  'universes': '|'.join(t for t in tags if t not in outside), 'aliases': '|'.join(lst(p['aliases'])),
                  'unexpected': 'yes' if on(p['wrap_unexpected']) or p['story_type'] == 'unexpected' else 'no',
                  'first_met_date': met.get(p['id'], p['met']) if year(p['met']) == YEAR else p['met'],
                  'met_this_year': met.get(p['id'], ''), 'met_no': order.get(p['id'], ''), 'met_of': len(order), 'avoid': 'yes' if p['apart_reason'] == 'conflict' else 'no',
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
    put('prev_stats.csv', ['person_id', 'slots', 'airtime', 'rank', 'total_slots'],
        [[pid, n, round(n / total * 100, 2) if total else '', 1 + sum(v > n for v in prev.values()), total] for pid, n in prev.most_common()])
    put('achievements.csv', ['person_id', 'year', 'achievement_id', 'title', 'desc', 'kind'],
        [[pid, a['year'], '', 'Banno Award: ' + a['category'], a['note'], a['tier'] or 'gold'] for a in T['awards'] if a['kind'] == 'special' and a['category'] for pid in lst(a['people']) if pid in ok])
    put('collectibles.csv', ['person_id', 'year', 'edition', 'serial', 'received_date', 'access_token'],
        [[c['person'], c['year'], CARD_EDITION.get(c['design_id'], ''), c['serial'], c['received_date'], '', c['design_id']][:6] for c in T['collectibles'] if c['person'] in ok and c['design_id'] in CARD_EDITION]
        + [[c['person'], c['year'], c['design_id'] if c['design_id'].startswith(('glory', 'golden')) else c['design_id'].split('-')[0], c['serial'], c['received_date'], ''] for c in T['collectibles'] if c['person'] in ok and c['design_id'] and c['design_id'] not in CARD_EDITION])
    put('designs.csv', ['design_id', 'printed'], [[d['id'], d['printed']] for d in T['design_prints']])
    put('memories.csv', ['person_id', 'date', 'event', 'src', 'caption', 'highlight'],
        [[pid, '-'.join(x.zfill(2) for x in (e['year'], e['month'], e['day']) if x), e['id'], '', e['title'], 'yes' if on(e['highlight']) else 'no']
         for e in T['events'] if e['year'] == str(YEAR) for pid in lst(e['with']) if pid in ok])

    # ── each person's own Dump cells
    out = PRIV / 'dump'; shutil.rmtree(out, ignore_errors=True); out.mkdir()
    avoid = {p['id'] for p in people if p['apart_reason'] == 'conflict'}
    hist = Counter()
    names = {p['id']: p['name'] for p in people if on(p['wrapped_publish']) and not p['died'] and p['id'] not in avoid}
    for p in people:
        if not on(p['wrapped_publish']): continue
        L, seen = D.pick(p, avoid - {p['id']})
        facts = D.facts(p, L, avoid - {p['id']}, names) if L else {}
        n = sum('more' not in o for o in L)
        hist[f'{n} cells' if n in (24, 48) else '0' if not L else '1-5' if n < 6 else '6-23'] += 1
        if not L: continue
        W, H, C = 216, 256, 6
        # every picture has one upright place; a wide one also has its whole self after them, on two places side by side
        put_, end = [], len(L)
        for k, o in enumerate(L):
            im, at, o['wide'] = D.cut_whole(o), o['at'] or (.5, .4), 0
            if o['fr'][2] > o['fr'][3]:
                end += end % C == C - 1; o['wide'] = end; end += 2
                put_.append((im.resize((W * 2, H), Image.LANCZOS), o['wide']))
                left = clamp(at[0] * 2 - .5, 0, 1); o['at'] = (round(at[0] * 2 - left, 3), at[1])
                im = im.resize((W * 2, H), Image.LANCZOS).crop((round(left * W), 0, round(left * W) + W, H))
            put_.append((im.resize((W, H), Image.LANCZOS), k))
        sheet = Image.new('RGB', (W * C, H * -(-end // C)))
        for im, k in put_: sheet.paste(im, (k % C * W, k // C * H))
        sheet.save(out / f"{p['id']}.webp", quality=80, method=4)
        info = {'cols': C, 'w': W, 'h': H, 'seen': seen, 'facts': facts, 'cells': [[o['ym'], *(o['at'] or (.5, .4)), o.get('more', 0), o['wide']] for o in L]}
        (out / f"{p['id']}.json").write_text(json.dumps(info), encoding='utf-8')
    print(f'{len(P)} people, {len(year_rows(YEAR))} Dumps in {YEAR}; own Dump cells per film: {dict(hist)}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(Path(sys.argv[1] if len(sys.argv) > 1 else r'D:\Self System\Lifeline'))
