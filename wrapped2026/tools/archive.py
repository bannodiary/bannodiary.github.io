#!/usr/bin/env python3
"""Keep the finished Wrapped of a year inside Lifeline, so it can be opened and checked there after the web page is gone.

  python tools/archive.py ["D:/Self System/Lifeline"]           copy everything and list everyone
  python tools/archive.py ["D:/Self System/Lifeline"] --check   only compare the copy with what was written down

Makes system/wrapped/<year>/ in Lifeline:
  wrapped<year>/         the page, the films, the tools and private/ (without its old backups), just as they are here
  wrapped<year>-promo/   the promo page and its video
  list.json              one line for each person: what Lifeline's Wrapped page shows (js/views/wrapped-archive.js)
  manifest.json          size and SHA-1 of every file, for the check
Nothing in it is ever edited afterwards: what Banno corrects or notes in Lifeline is kept apart, in data/wrapped_<year>.json.
"""
import csv, hashlib, json, shutil, sys
from collections import defaultdict
from datetime import datetime
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
REPO, YEAR = SITE.parent, int(SITE.name[-4:])
PROMO = REPO / f'{SITE.name}-promo'
SKIP = {'__pycache__', 'backup', '.git'}


def rows(name):
    p = SITE / 'private' / name
    if not p.exists(): return []
    with p.open(encoding='utf-8-sig', newline='') as fh: return list(csv.DictReader(fh))


def files(folder): return sorted(p for p in folder.rglob('*') if p.is_file() and not SKIP & set(p.relative_to(folder).parts))


def sha(p): return hashlib.sha1(p.read_bytes()).hexdigest()


def people():
    """Everyone Wrapped knew of, with or without a film."""
    label = {r['person_id']: r['label'] for r in rows('labels.csv')}
    pics = {r['person_id']: int(r['dump_photos'] or 0) for r in rows('links.csv')}
    had, cards = defaultdict(list), defaultdict(set)
    for r in rows('achievements.csv'): had[r['person_id']].append([int(r['year']), r['title'].replace('Banno Award: ', '')])
    for r in rows('collectibles.csv'):
        if r['year'] == str(YEAR): cards[r['person_id']].add(r['edition'])
    photo = {r['person_id'] for r in rows('cards/cards.csv')}
    out = []
    for p in rows('people.csv'):
        pid, t = p['person_id'], p['access_token']
        f = SITE / 'films' / f'{t}.json'; film = json.loads(f.read_text(encoding='utf-8')) if t and p['publish'] == 'yes' and f.exists() else None
        d = (film or {}).get('dump', {})
        o = {'id': pid, 'name': p['nickname'], 'label': label.get(pid) or p['hints'].split('|')[0], 'aliases': p['aliases'].split('|') if p['aliases'] else [],
             'tags': [x for x in p['universes'].split('|') if x], 'kind': 'memorial' if p['status'] == 'memorial' else 'family' if p['family'] == 'yes' else 'camp' if p['camp'] else 'away' if (film or {}).get('away') else p['story_type'],
             'since': p['first_met_year'], 'by': p['met_by'], 'seen': p['seen_year'], 'met': p['met_this_year'],
             'film': t if film else '', 'open': p['publish'] == 'yes', 'avoid': p['avoid'] == 'yes', 'sealed': bool((film or {}).get('sealed')) , 'pics': pics.get(pid, 0),
             'slots': d.get('slots', 0), 'rank': d.get('rank'), 'of': d.get('total_people'), 'all': d.get('all_rank'), 'all_of': d.get('all_people'), 'prev': (film or {}).get('prev', {}).get('slots', 0),
             'awards': sorted(had[pid], key=lambda a: -a[0]), 'cards': sorted(cards[pid]), 'photo': pid in photo, 'wish': p['wish_next']}
        out.append({k: v for k, v in o.items() if v not in ('', None, [], False, 0)})
    return out


def check(home):
    want = json.loads((home / 'manifest.json').read_text(encoding='utf-8'))
    bad = [n for n, (size, h) in want.items() if not (home / n).is_file() or (home / n).stat().st_size != size or sha(home / n) != h]
    print(f'{len(want)} files, {len(bad)} missing or changed', *bad[:20], sep='\n  ')
    return not bad


def main(base):
    home = base / 'system' / 'wrapped' / str(YEAR)
    if '--check' in sys.argv: sys.exit(0 if check(home) else 1)
    if not (base / 'system' / 'server.py').exists(): sys.exit(f'not Lifeline: {base}')
    manifest = {}
    for src in (SITE, PROMO):
        keep = set()
        for p in files(src):
            to = home / src.name / p.relative_to(src); keep.add(to); to.parent.mkdir(parents=True, exist_ok=True)
            h = sha(p)
            if not to.exists() or to.stat().st_size != p.stat().st_size or sha(to) != h: shutil.copy2(p, to)
            manifest[to.relative_to(home).as_posix()] = [p.stat().st_size, h]
        for old in files(home / src.name):
            if old not in keep: old.unlink()          # a film that is no longer part of this year
    L = people(); me = (SITE / 'private' / 'me-link.txt'); total = next((json.loads((SITE / 'films' / f"{p['film']}.json").read_text(encoding='utf-8'))['dump']['total_slots'] for p in L if p.get('slots')), 0)
    info = {'year': YEAR, 'made': datetime.now().isoformat(timespec='minutes'), 'site': SITE.name, 'promo': PROMO.name, 'video': next((p.name for p in PROMO.glob('*.mp4')), ''),
            'web': f'https://bannodiary.github.io/{SITE.name}/', 'own': me.read_text(encoding='utf-8').strip().split('?c=')[-1] if me.exists() else '', 'slots': total, 'files': len(manifest), 'bytes': sum(s for s, _ in manifest.values()), 'people': L}
    for name, o in (('list.json', info), ('manifest.json', manifest)): (home / name).write_text(json.dumps(o, ensure_ascii=False), encoding='utf-8')
    print(f"{home}: {len(L)} people, {sum('film' in p for p in L)} films, {len(manifest)} files, {info['bytes'] / 1e6:.0f} MB")
    check(home)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(Path(next((a for a in sys.argv[1:] if not a.startswith('--')), r'D:\Self System\Lifeline')))
