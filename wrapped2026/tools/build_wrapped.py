#!/usr/bin/env python3
"""Banno Wrapped 2026 — build per-friend films from private CSVs.

  python tools/build_wrapped.py                       # private/ -> films/<access_token>.json
  python tools/build_wrapped.py --src tools/demo --prefix demo-   # demo films (fictional)
  python tools/sync_lifeline.py                        # first: Lifeline -> private/ (CSVs + own Dump cells)

Private CSVs live in wrapped2026/private/ (gitignored). Only the minimal per-person JSON
is written to films/, and only for rows with publish=yes. Memorial rows also need
publish=yes plus story_mode=memorial; the player then skips the ranking scenes.

Photos and anything about other people go into films/<token>.bin, sealed with a key. Since 2026-12-26 the key
is also written in the film's own JSON ("k"), as Banno decided: hundreds of friends cannot each be sent a personal link, so a
nickname opens everything. The sealing now only keeps the pictures from lying around as plain image files.
"""
import base64, csv, json, sys, secrets, argparse, hashlib, re, unicodedata, shutil, subprocess, tempfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
YEAR, PREV = 2026, 2025
CELLS_DEFAULT = 24
ACH_ORDER = ['reigning_champion', 'new_champion', 'rising_star', 'record_breaker', 'consistent', 'rookie',
             'comeback', 'the_og', 'anniversary', 'multiverse', 'rare_cameo', 'unexpected']


def read(src, name):
    p = src / name
    if not p.exists():
        return []
    with p.open(encoding='utf-8-sig', newline='') as fh:
        return [{k.strip(): (v or '').strip() for k, v in r.items() if k} for r in csv.DictReader(fh)]


def yes(v): return str(v).lower() in ('1', 'yes', 'y', 'true')
def toint(v):
    try: return int(float(v))
    except (TypeError, ValueError): return None
def tofloat(v):
    try: return float(v)
    except (TypeError, ValueError): return None


def rank_table(counts):
    """Competition ranking: ties share a rank, next rank skips (1,2,2,4)."""
    order = sorted(counts.items(), key=lambda kv: -kv[1])
    ranks, prev, r = {}, None, 0
    for i, (pid, n) in enumerate(order, 1):
        if n != prev: r, prev = i, n
        ranks[pid] = r
    return ranks


def dump_year(src, year):
    """slots per person (distinct cells), total cells, images per person."""
    mrows = [r for r in read(src, 'dump_months.csv') if r.get('month', '').startswith(str(year))]  # a month can have two Dumps
    months = {r['month']: r for r in mrows}
    cells = defaultdict(set); images = defaultdict(list); seen_months = set()
    for r in read(src, 'dump_appearances.csv'):
        m = r.get('month', '')
        if not m.startswith(str(year)) or not r.get('person_id'): continue
        seen_months.add(m)
        cells[r['person_id']].add((m, r.get('cell', '')))
        img = r.get('image') or months.get(m, {}).get('image')
        if img and img not in images[r['person_id']]: images[r['person_id']].append(img)
    total = sum(toint(r.get('cells')) or CELLS_DEFAULT for r in mrows) + CELLS_DEFAULT * len(seen_months - set(months))
    slots = {pid: len(c) for pid, c in cells.items()}
    dump_year.cells = cells  # (month, cell) per person, for who-appears-with-whom
    return slots, total, images


def build(src, out, prefix):
    people = read(src, 'people.csv')
    slots, total, images = dump_year(src, YEAR)
    cells = dict(dump_year.cells)
    pslots, ptotal, _ = dump_year(src, PREV)
    prev_rows = {r['person_id']: r for r in read(src, 'prev_stats.csv')}  # manual 2025 numbers if no raw data
    for pid, r in prev_rows.items():
        if pid not in pslots and toint(r.get('slots')) is not None: pslots[pid] = toint(r['slots'])
    # family is there from 1 January: they are ranked among themselves, the others without them, and everyone together as well
    fam = {p['person_id'] for p in people if yes(p.get('family'))}
    def by_side(counts): return {k: r for side in (True, False) for k, r in rank_table({q: n for q, n in counts.items() if (q in fam) == side}).items()}
    ranks, pranks, all_ranks = by_side(slots), by_side(pslots), rank_table(slots)
    side_size = Counter(pid in fam for pid in slots)
    clan = None
    if side_size[True]:
        ours = defaultdict(set)                       # (month, cell) -> family members in that frame
        for q in fam:
            for c in cells.get(q, ()): ours[c].add(q)
        clan = {'frames': len(ours), 'people': side_size[True], 'most': max(map(len, ours.values())), 'm26': [sum(c[0] == f'{YEAR}-{m:02d}' for c in ours) for m in range(1, 13)]}
    for pid, r in prev_rows.items():
        if toint(r.get('rank')): pranks[pid] = toint(r['rank'])
    ptotal = ptotal or toint((next(iter(prev_rows.values()), {}) or {}).get('total_slots')) or 0

    mems = defaultdict(list)
    for r in read(src, 'memories.csv'):
        if r.get('date', '').startswith(str(YEAR)): mems[r['person_id']].append(r)
    # Designs are handed out at random, so nobody records who got which design: a row only says a person
    # received a card of an edition (gold / blue / ...). The design itself comes from the scan in the browser.
    cards = [r for r in read(src, 'collectibles.csv')]
    mine = defaultdict(list)
    for c in cards:
        if c.get('year') == str(YEAR): mine[c['person_id']].append(c)
    def editions(rows):
        return sorted({(c.get('edition') or edition_of(c.get('design_id'))) for c in rows} - {''}, key=EDITION_ORDER.index)
    order = sorted(mine, key=lambda pid: (min((c.get('received_date') or '9') for c in mine[pid]), pid))
    collector_no = {pid: i for i, pid in enumerate(order, 1)}
    history = defaultdict(set)
    for c in cards: history[c['person_id']].add(int(c['year']))
    manual_ach, past_ach = defaultdict(list), defaultdict(list)
    for r in read(src, 'achievements.csv'):
        if r.get('year', str(YEAR)) == str(YEAR): manual_ach[r['person_id']].append(r)
        elif toint(r.get('year')) and toint(r['year']) < YEAR and r.get('title'):
            past_ach[r['person_id']].append({'year': toint(r['year']), 'title': r['title'].replace('Banno Award: ', ''), 'desc': r.get('desc') or None})
    # award-day photos / videos (media files sit in <src>/media and are copied next to the films)
    award_media = defaultdict(list)
    for r in read(src, 'award_media.csv'):
        if r.get('src'): award_media[r['person_id']].append(r)
    media_out = out.parent / 'media'
    # people in this year's film, by group and by first-met date (for newcomers)
    published = [p for p in people if yes(p.get('publish')) and p.get('access_token')]
    by_id = {p['person_id']: p for p in people}
    group_size = Counter(p.get('origin') for p in published if p.get('origin'))
    newbies = sorted((p for p in published if p.get('story_type') == 'new'), key=lambda p: (p.get('first_met_date') or '9', p['person_id']))
    newbie_no = {p['person_id']: i for i, p in enumerate(newbies, 1)}
    designs_printed = {}
    for r in read(src, 'designs.csv'): designs_printed[r['design_id']] = toint(r.get('printed'))

    new_ids = [p['person_id'] for p in people if p.get('story_type') == 'new']
    rookie = max(new_ids, key=lambda i: slots.get(i, 0), default=None)
    if rookie and not slots.get(rookie): rookie = None

    out.mkdir(parents=True, exist_ok=True)
    keys = {r['access_token']: r['key'] for r in read(src, 'keys.csv')}
    seals, links, tmp = [], [], Path(tempfile.mkdtemp(prefix='bw26-'))
    written, skipped, by_name, entries = [], [], defaultdict(list), []
    for p in people:
        pid = p['person_id']
        if not yes(p.get('publish')):
            skipped.append(pid); continue
        rows = mine.get(pid) or []
        token = next((c.get('access_token') for c in rows if c.get('access_token')), None) or p.get('access_token')
        if not token:
            skipped.append(f'{pid} (no access_token)'); continue
        memorial = p.get('story_mode') == 'memorial' or p.get('status') == 'memorial'
        if memorial and not yes(p.get('memorial_ok')):  # memorial films only go out after an explicit yes
            skipped.append(f'{pid} (memorial: set memorial_ok=yes to publish)'); continue
        y0 = toint(p.get('first_met_year'))
        f = {'nickname': p.get('nickname') or pid, 'story_type': p.get('story_type') or None}
        priv = {}  # sealed: photos, the day we met, other people's names, group names, event titles
        if p.get('story_kind') and p['story_kind'] != p.get('story_type'): f['story_kind'] = p['story_kind']
        if yes(p.get('unexpected')): f['unexpected'] = True  # met by chance, on top of any route  # finer route from Lifeline, e.g. new_close / closer
        if memorial: f['mode'] = 'memorial'
        if y0: f['first_met_year'] = y0; f['friendship_years'] = YEAR - y0
        if y0 and p.get('met_by') == 'frame': f['met_by'] = 'frame'  # nobody wrote the year down, the oldest frame says it
        if toint(p.get('seen_year')): f['seen_year'] = toint(p['seen_year'])  # crossed paths before really knowing each other
        if p.get('seen_year') and p.get('seen_how'): priv['seen_how'] = p['seen_how']
        if p.get('origin'): f['origin'] = {'name': p['origin'], 'color': p.get('origin_color') or None}
        if pid in fam: f['family'] = True
        if any(c['person_id'] == p['person_id'] and (c.get('edition') == 'golden-glory' or c.get('edition') == 'gold' and c.get('year') == '2025') for c in cards): f['gold'] = True  # was given the all-gold Glory Awards character
        if p.get('camp'): f['camp'] = prune({'name': p['camp'], 'house': p.get('house')})  # a camp's junior: told as someone met through that camp
        elif not slots.get(pid) and not p.get('met_this_year') and not mems.get(pid): f['away'] = True  # nothing from this year: the film is told with older frames
        if p.get('first_photo'): f['first_photo'] = p['first_photo']
        if toint(p.get('reunion_gap_days')): f['reunion_gap_days'] = toint(p['reunion_gap_days'])
        if p.get('message'): f['message'] = p['message']
        if p.get('wish_next'): f['wish_next'] = p['wish_next']
        if p.get('origin') and group_size[p['origin']] >= 3: f['squad'] = {'name': p['origin'], 'size': group_size[p['origin']]}
        if p.get('camp', '')[-1:].isdigit(): f['squad'] = {'name': p['camp'], 'size': sum(p['camp'] in (q.get('universes') or '').split('|') for q in published)}
        univ = [u.strip() for u in (p.get('universes') or '').split('|') if u.strip()]
        if len(univ) >= 2: f['universes'] = len(univ); priv['universe_names'] = univ[:6]
        # who usually shows up in the same Dump frames; only friends whose own film is published
        # (publish=yes) are named, at most three
        mine_cells = cells.get(pid, set())
        if mine_cells:
            co = Counter({q['person_id']: len(mine_cells & cells.get(q['person_id'], set())) for q in published if q['person_id'] != pid
                         and q.get('story_mode') != 'memorial' and q.get('status') != 'memorial' and q.get('avoid') != 'yes'})
            top = [(q, n) for q, n in co.most_common(3) if n > 1]  # one shared frame is not a habit
            if top: priv['costars'] = [{'name': by_id[q].get('nickname') or q, 'n': n} for q, n in top]
        if p.get('met_this_year') and not memorial:
            priv['met'] = {'date': p['met_this_year'], 'no': toint(p.get('met_no')), 'of': toint(p.get('met_of'))}
        if pid in newbie_no:
            f['newbie'] = {'no': newbie_no[pid], 'of': len(newbies), 'met': (p.get('first_met_date') or '')[:10] or None}
        if past_ach.get(pid):
            f['hall'] = sorted(past_ach[pid], key=lambda a: a['year'])[-8:]
        am = []
        for i, r in enumerate(award_media.get(pid, [])[:3]):
            srcf = Path(src) / 'media' / r['src']
            if not srcf.exists(): print('  missing award media:', srcf); continue
            media_out.mkdir(exist_ok=True)
            name = f'{prefix}{token}-aw{i}{srcf.suffix.lower()}'
            shutil.copyfile(srcf, media_out / name)
            kind = 'video' if srcf.suffix.lower() in ('.mp4', '.mov', '.m4v', '.webm') else 'photo'
            am.append({'type': kind, 'src': f'media/{name}', 'tease': yes(r.get('tease')), 'caption': r.get('caption') or None, 'year': toint(r.get('year'))})
        if am: f['award_day'] = am

        s = slots.get(pid, 0)
        if total and (s or not memorial):
            f['dump'] = {'total_slots': total, 'slots': s, 'airtime': round(s / total * 100, 1),
                         'rank': ranks.get(pid), 'total_people': side_size[pid in fam], 'all_rank': all_ranks.get(pid), 'all_people': len(slots), 'images': images.get(pid, [])[:8]}
            ps = pslots.get(pid)
            pr = prev_rows.get(pid, {})
            if ps is not None or pid in prev_rows:
                pa = tofloat(pr.get('airtime')) if pr.get('airtime') else (round(ps / ptotal * 100, 1) if ps and ptotal else None)
                f['prev'] = {'slots': ps or 0, 'airtime': pa, 'rank': pranks.get(pid)}

        if clan and pid in fam and s and not memorial:  # the family's own summary; only people whose film is open are named
            top = sorted(((slots[q], by_id[q]['nickname'], q) for q in fam if slots.get(q) and yes(by_id[q].get('publish')) and by_id[q].get('avoid') != 'yes' and by_id[q].get('story_mode') != 'memorial'), key=lambda t: (-t[0], t[1]))[:5]
            priv['clan'] = {**clan, 'top': [{'name': n, 'n': k, 'rank': ranks[q], **({'me': True} if q == pid else {})} for k, n, q in top]}

        # achievements: manual (Banno Award) first, then computed
        ach = [({'title': a['title'], 'desc': a.get('desc', ''), 'kind': a.get('kind') or 'gold'} if a.get('title') else a.get('achievement_id'))
               for a in manual_ach.get(pid, [])]
        r, pr_ = ranks.get(pid), pranks.get(pid)
        auto = set()
        if not memorial and s:
            if r == 1 and pr_ == 1: auto.add('reigning_champion')
            elif r == 1: auto.add('new_champion')
            if pid not in fam and r and pr_ and pr_ - r >= 5: auto.add('rising_star')
            if pid not in fam and r and pr_ and r <= 10 and pr_ <= 10: auto.add('consistent')
            if pid in pslots and s > pslots[pid]: auto.add('record_breaker')
            if pid == rookie: auto.add('rookie')
            if s == 1: auto.add('rare_cameo')
        fy = f.get('friendship_years')
        if fy and fy >= 5: auto.add('the_og')
        if fy in (5, 10, 15, 20): auto.add('anniversary')
        if p.get('story_type') == 'reunion' and (toint(p.get('reunion_gap_days')) or 0) >= 365: auto.add('comeback')
        if p.get('story_type') == 'unexpected' or yes(p.get('unexpected')): auto.add('unexpected')
        if len([u for u in p.get('universes', '').split('|') if u]) >= 2: auto.add('multiverse')
        ach += [a for a in ACH_ORDER if a in auto and a not in ach]
        if ach: f['achievements'] = ach[:3]

        m = mems.get(pid, [])
        shots = [x for x in m if x.get('src')]
        if shots:
            months = Counter(x['date'][:7] for x in shots)
            f['memories'] = {'photo_count': len(shots), 'event_count': len({x.get('event') for x in shots if x.get('event')}) or None,
                             'top_month': months.most_common(1)[0][0],
                             'photos': [{'src': x.get('src'), 'caption': x.get('caption'), 'date': x['date']}
                                        for x in sorted(shots, key=lambda x: (x.get('highlight') != 'yes', x['date']))[:6]]}
            f['highlights'] = [{'src': x.get('src'), 'caption': x.get('caption')} for x in shots if x.get('highlight') == 'yes'][:6]
        told = [x for x in m if not x.get('src') and x.get('caption')]
        if told: priv['moments'] = [{'title': x['caption'], 'date': x['date']} for x in sorted(told, key=lambda x: x['date'])[:5]]
        if p.get('then_src') and p.get('now_src'):
            f['then_now'] = {'then': {'src': p['then_src'], 'label': p.get('then_label')}, 'now': {'src': p['now_src'], 'label': p.get('now_label')}}
        if rows:
            eds = editions(rows)
            f['card'] = {'editions': eds, 'serial': next((c.get('serial') for c in rows if c.get('serial')), None),
                         'received_date': min((c.get('received_date') or '9') for c in rows).strip('9') or None,
                         'collector_number': collector_no.get(pid), 'total_collectors': len(order),
                         'history': sorted(history[pid])}
            if designs_printed: f['card']['printed'] = designs_printed
        # the sealed part: 4 bytes length + JSON + the sheet of Dump cells
        cj = Path(src) / 'dump' / f'{pid}.json'
        sheet = b''
        if cj.exists(): priv['cells'] = json.loads(cj.read_text(encoding='utf-8')); sheet = cj.with_suffix('.webp').read_bytes(); priv['facts'] = priv['cells'].pop('facts', None)
        fr = Path(src) / 'frame' / f'{pid}.webp'
        if memorial and fr.exists(): priv['frame'] = {'img': 'data:image/webp;base64,' + base64.b64encode(fr.read_bytes()).decode(), 'title': fr.with_suffix('.txt').read_text(encoding='utf-8')}
        priv = prune(priv)
        if priv:
            key = keys.setdefault(token, secrets.token_urlsafe(32))
            meta = json.dumps(priv, ensure_ascii=False).encode('utf-8')
            (tmp / token).write_bytes(len(meta).to_bytes(4, 'big') + meta + sheet)
            seals.append({'in': str(tmp / token), 'out': str(out / f'{prefix}{token}.bin'), 'key': key})
            f['sealed'] = 2 if sheet else 1; f['k'] = key  # 2 = there are pictures
        links.append([f['nickname'], pid, f.get('story_type'), len((priv.get('cells') or {}).get('cells', [])),
                      f'https://bannodiary.github.io/wrapped2026/?c={prefix}{token}'])
        f = prune(f)
        (out / f'{prefix}{token}.json').write_text(json.dumps(f, ensure_ascii=False, indent=1), encoding='utf-8')
        written.append(f'{prefix}{token}.json ← {pid}')
        hint = [h for h in (p.get('hints') or '').split('|') if h]
        label = (hint[0] if hint else '') or ' '.join(filter(None, (p.get('camp'), p.get('house')))) or p.get('origin') or next((u for u in (p.get('universes') or '').split('|') if u), '') or             (f"รู้จักกันตั้งแต่ {p['first_met_year']}" if p.get('first_met_year') else '')
        if not label:                                  # two people with one nickname: the first year in the Dump tells them apart
            y1 = next((y for y, n in sorted(((priv.get('facts') or {}).get('years') or {}).items()) if n), None)
            label = 'ครอบครัว' if pid in fam else f'อยู่ใน Dump ตั้งแต่ปี {y1}' if y1 else ''
        # what else tells two people apart when even that is the same
        y1 = next((y for y, n in sorted(((priv.get('facts') or {}).get('years') or {}).items()) if n), None)
        more = [h for h in hint[1:] if h != label] + [x for x in (f"รู้จักกันตั้งแต่ {p['first_met_year']}" if p.get('first_met_year') else '', f'อยู่ใน Dump ตั้งแต่ปี {y1}' if y1 else '') if x and x != label]
        entry = {'t': f'{prefix}{token}', 'n': p.get('nickname') or '', 'o': label}; entries.append((pid, entry, more))
        for nm in {k for x in [p.get('nickname', '')] + re.split(r'[|,]', p.get('aliases') or '') for q in index_keys(x) for k in (q, '~' + re.sub('[็-์]', '', q))}:   # ~ = without tone marks, for ก๊อต / ก็อต
            by_name[nm].append(entry)
    # Banno's own year. Opened by its link only (private/me-link.txt): it is never in the name lookup
    mine_ = Path(src) / 'me.json'
    if not prefix and mine_.exists():
        M = json.loads(mine_.read_text(encoding='utf-8')); lf = Path(src) / 'me-link.txt'
        token = lf.read_text(encoding='utf-8').strip().split('?c=')[-1] if lf.exists() else ''.join(secrets.choice('abcdefghijklmnopqrstuvwxyz0123456789') for _ in range(12))
        lf.write_text(f'https://bannodiary.github.io/wrapped2026/?c={token}', encoding='utf-8')
        f = {'nickname': M['name'], 'mode': 'self', 'gold': True, 'dump': {'total_slots': total, 'slots': M['slots'], 'airtime': round(M['slots'] / total * 100, 1)},
             'achievements': [{'title': f"มอบ Banno Award ไปทั้งหมด {M['awards']} รางวัล", 'desc': '', 'kind': 'gold'}],
             'me': {'people': len(slots), 'fresh': sum(toint(p.get('first_met_year')) == YEAR for p in people), 'dumps': M['dumps'], 'awards': M['awards'], 'cards': M['cards'], 'films': len(written)}}
        cj = Path(src) / 'dump' / f"{M['id']}.json"; priv, sheet = {}, b''
        if cj.exists(): priv['cells'] = json.loads(cj.read_text(encoding='utf-8')); sheet = cj.with_suffix('.webp').read_bytes(); priv['facts'] = priv['cells'].pop('facts', None)
        meta = json.dumps(prune(priv), ensure_ascii=False).encode('utf-8'); key = keys.setdefault(token, secrets.token_urlsafe(32))
        (tmp / token).write_bytes(len(meta).to_bytes(4, 'big') + meta + sheet); seals.append({'in': str(tmp / token), 'out': str(out / f'{token}.bin'), 'key': key}); f['sealed'] = 2 if sheet else 1; f['k'] = key
        (out / f'{token}.json').write_text(json.dumps(f, ensure_ascii=False, indent=1), encoding='utf-8')
    for old in out.glob(f'{prefix}*.bin'):
        if prefix or not old.name.startswith('demo-'): old.unlink()
    try:
        if seals: subprocess.run(['node', str(ROOT / 'tools' / 'seal.mjs')], input=json.dumps(seals), text=True, check=True)
    finally: shutil.rmtree(tmp, ignore_errors=True)
    for name, head, data in (('keys.csv', ['access_token', 'key'], keys.items()), ('links.csv', ['nickname', 'person_id', 'story_type', 'dump_photos', 'link'], links)):
        with (Path(src) / name).open('w', encoding='utf-8-sig', newline='') as fh:
            w = csv.writer(fh); w.writerow(head); w.writerows(data)
    opener(Path(src) / 'links.html', links)
    print(f'{len(seals)} sealed part(s); links: {Path(src) / "links.csv"}')
    # name lookup: films/n/<hash>.json, so a friend can type a nickname without the site exposing a list of everyone
    nd = out / 'n'
    if not prefix:
        shutil.rmtree(nd, ignore_errors=True)
    nd.mkdir(exist_ok=True)
    # two people under one name who would still look the same: each gets the first thing the other does not have
    extra = {id(e): m for _, e, m in entries}; change = {}
    for hits in by_name.values():
        for e in hits:
            twins = [x for x in hits if x is not e and x['o'] == e['o']]
            if twins and id(e) not in change:
                x = next((h for h in extra[id(e)] if all(h not in extra[id(t)] for t in twins)), '')
                if x: change[id(e)] = (e, x)
    for e, x in change.values(): e['o'] = ', '.join(filter(None, (e['o'], x)))
    same = sorted({e['n'] + ' = ' + e['o'] for hits in by_name.values() for e in hits if sum(x['o'] == e['o'] for x in hits) > 1})
    if same: print('still the same label:', same)
    if not prefix:
        with (Path(src) / 'labels.csv').open('w', encoding='utf-8-sig', newline='') as fh: w = csv.writer(fh); w.writerow(['person_id', 'label']); w.writerows((pid, e['o']) for pid, e, _ in entries)
    for nm, hits in by_name.items():
        (nd / f'{name_hash(nm)}.json').write_text(json.dumps(hits, ensure_ascii=False), encoding='utf-8')
    dup = [h for h in by_name.values() if len(h) > 1]
    print(f'name lookup: {len(by_name)} names, {len(dup)} shared by several people')
    print(f'{len(written)} film(s) written to {out}')
    for w in written: print('  ', w)
    if skipped: print('skipped (publish≠yes or no token):', ', '.join(skipped))


def prune(o):
    if isinstance(o, dict): return {k: prune(v) for k, v in o.items() if v not in (None, '', [], {})}
    if isinstance(o, list): return [prune(v) for v in o]
    return o


def opener(p, links):
    """private/links.html: every friend's personal link to open or copy. For Banno only: it lists everyone."""
    esc = lambda s: str(s).replace('&', '&amp;').replace('<', '&lt;').replace('"', '&quot;')
    li = ''.join(f'<li data-n="{esc(n).lower()} {esc(i).lower()}"><b>{esc(n)}</b><span>{str(k) + " รูป" if k else "ไม่มีรูป"}</span>'
                 f'<a href="{esc(u)}" target="_blank" rel="noopener">เปิดดู</a><button data-u="{esc(u)}">คัดลอกลิงก์</button></li>'
                 for n, i, _, k, u in sorted(links, key=lambda r: -r[3]))
    p.write_text(f"""<!DOCTYPE html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ลิงก์ส่วนตัว Wrapped 2026</title>
<style>body{{font:16px/1.5 "IBM Plex Sans Thai","Leelawadee UI",sans-serif;max-width:680px;margin:0 auto;padding:24px 16px;background:#14103c;color:#fff}}
input{{width:100%;box-sizing:border-box;padding:12px 16px;font:inherit;border-radius:12px;border:1px solid #6a5fb0;background:#201a55;color:#fff}}
ul{{list-style:none;padding:0}}li{{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid #2f2870}}li[hidden]{{display:none}}b{{flex:1;font-weight:600}}span{{color:#c9c0f0;font-size:14px}}
a,button{{font:inherit;font-size:14px;padding:7px 14px;border-radius:99px;border:1px solid #ffd873;color:#ffe08a;background:none;text-decoration:none;cursor:pointer;white-space:nowrap}}button{{background:#ffd873;color:#231a4e}}</style>
<h1>ลิงก์ส่วนตัวของทุกคน</h1><p>เพื่อนพิมพ์ชื่อเล่นที่หน้าเว็บก็เปิดได้เลย หน้านี้ไว้ให้ Banno เปิดดูของแต่ละคน</p><input id="q" placeholder="ค้นหาชื่อ" autofocus><ul>{li}</ul>
<script>q.oninput=()=>{{const t=q.value.trim().toLowerCase(),u=t.replace(/{TITLE.pattern}/,'');document.querySelectorAll('li').forEach(l=>l.hidden=!l.dataset.n.includes(t)&&!l.dataset.n.includes(u))}};
onclick=e=>{{const b=e.target.closest('button');if(!b)return;const t=document.createElement('textarea');t.value=b.dataset.u;document.body.append(t);t.select();document.execCommand('copy');t.remove();b.textContent='คัดลอกแล้ว';setTimeout(()=>b.textContent='คัดลอกลิงก์',1500)}}</script></html>""", encoding='utf-8')


NAME_SALT = 'bw26:'
# what people put in front of a name: titles and family words. Never cut where the rest would start with a vowel sign or be a single letter.
# Keep in step with nameKeys in js/main.js (and nameQs in Lifeline's js/core/base.js)
TITLE = re.compile(r"^(?:พี่|น้อง|คุณ|ครู|อาจารย์|อจ|ดร|หมอ|เฮีย|เจ๊|เจ้|ซ้อ|ลุง|ป้า|น้า|นางสาว|นาง|นาย|ช่าง|โค้ช|อี้|กู๋|เจ็ก|หยี|ผ่อผ่อ|p(?=[ก-๛]))(?=[^ะ-ฺ็-๎].)")
TITLE_DOT = re.compile(r"^\s*(?:(?:อ|p|n|aj|dr)[.'’]\s*|(?:p|phi|nong|kru|ajarn|khun|dr)\s+)")
def name_keys(s):
    """Every way to type this name: as written, then with each title taken off ("คุณครูไก่" -> คุณครูไก่, ครูไก่, ไก่)."""
    s = unicodedata.normalize('NFC', s or '').lower()
    clean = lambda x: re.sub(r"[\s.\-_'’]+", '', x)
    out = [clean(s)]; t = clean(TITLE_DOT.sub('', s))
    while t:
        if t not in out: out.append(t)
        u = TITLE.sub('', t)
        if u == t: break
        t = u
    return [x for x in out if x]
def index_keys(name):
    """name_keys, plus each word of a name written as two ("พี่ป๋อม สุธัม" is also found as ป๋อม). Words with a number in them are groups, not names."""
    words = [w for w in re.split(r'[\s()·/,]+', name or '') if len(w) > 1 and not re.search(r'\d', w)]
    return {k for x in [name, *(words if len(words) > 1 else [])] for k in name_keys(x)} - {re.sub(r"[\s.]", '', x) for x in 'พี่|น้อง|คุณ|ครู|อาจารย์|อจ|ดร|หมอ|เฮีย|เจ๊|เจ้|ซ้อ|ลุง|ป้า|น้า|นางสาว|นาง|นาย|ช่าง|โค้ช|อี้|กู๋|เจ็ก|หยี|ผ่อผ่อ'.split('|')}
def name_hash(k):
    return hashlib.sha256((NAME_SALT + k).encode('utf-8')).hexdigest()[:20]

EDITION_ORDER = ['golden-glory', 'glory-awards', 'gold', 'ywc', 'blue']
def edition_of(design_id):
    d = design_id or ''
    return d if d in ('golden-glory', 'glory-awards') else d.split('-')[0] if d else ''

HEADERS = {
    'people.csv': ['person_id', 'nickname', 'first_met_year', 'origin', 'origin_color', 'story_type', 'reunion_gap_days', 'message',
                   'first_photo', 'status', 'story_mode', 'publish', 'access_token', 'universes', 'then_src', 'then_label', 'now_src', 'now_label', 'note_private',
                   'first_met_date', 'wish_next', 'aliases', 'memorial_ok', 'story_kind', 'unexpected',
                   'met_this_year', 'met_no', 'met_of'],
    'dump_months.csv': ['month', 'cells', 'image'],
    'dump_appearances.csv': ['month', 'cell', 'person_id', 'image'],
    'prev_stats.csv': ['person_id', 'slots', 'airtime', 'rank', 'total_slots'],
    'memories.csv': ['person_id', 'date', 'event', 'src', 'caption', 'highlight'],
    'collectibles.csv': ['person_id', 'year', 'edition', 'serial', 'received_date', 'access_token'],
    'achievements.csv': ['person_id', 'year', 'achievement_id', 'title', 'desc', 'kind'],
    'designs.csv': ['design_id', 'printed'],
    'award_media.csv': ['person_id', 'year', 'src', 'tease', 'caption'],
}

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    if len(sys.argv) > 1 and sys.argv[1] == 'templates':
        t = ROOT / 'tools' / 'templates'; t.mkdir(parents=True, exist_ok=True)
        for n, h in HEADERS.items():
            with (t / n).open('w', encoding='utf-8-sig', newline='') as fh: csv.writer(fh).writerow(h)
        print('templates →', t); sys.exit()
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default=str(ROOT / 'private'))
    ap.add_argument('--out', default=str(ROOT / 'films'))
    ap.add_argument('--prefix', default='')
    a = ap.parse_args()
    build(Path(a.src), Path(a.out), a.prefix)
