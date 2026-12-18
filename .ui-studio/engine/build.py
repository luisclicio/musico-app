"""Draws every page listed in config.json, resolves the clicks through links.py and hands the scene to the backend.

Run from the project's design folder: python3 engine/build.py [--no-render]"""
import importlib, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, PROJECT)
os.chdir(PROJECT)

import core  # noqa: E402

cfg = json.load(open('config.json'))
for pg in cfg['pages']:
    core.page(pg['name'], pg['slug'])
    importlib.import_module(pg['module']).draw()

S = core.S
links = importlib.import_module('links')
RULES = links.RULES


def _match(pattern, label):
    return pattern.endswith('*') and label.startswith(pattern[:-1]) or pattern == label


def resolve(frame, kind, label):
    for f, k, l, dest in RULES:
        if k != kind or not _match(l, label or ''):
            continue
        if f is None or f == frame or (isinstance(f, tuple) and frame in f) or (isinstance(f, str) and f.endswith('*') and frame.startswith(f[:-1])):
            return dest
    return None


# A piece registered twice (a button that also closes an overlay) keeps the more specific kind.
PRIORITY = getattr(links, 'PRIORITY', ('close',))
chosen = {}
for nid, kind, label, slug in S.regs:
    if nid not in chosen or kind in PRIORITY:
        chosen[nid] = (kind, label, slug)

out, unlinked = [], []
for nid, (kind, label, slug) in chosen.items():
    fr = S.frames[slug]
    dest = resolve(fr['base'], kind, label)
    if dest and dest not in ('back',) and fr['prefix']:
        twin = fr['prefix'] + dest
        dest = twin if twin in S.frames else (None if dest == fr['base'] else dest)
    if dest is None:
        if kind not in getattr(links, 'SILENT', ()) and (label or '') not in getattr(links, 'SILENT_LABELS', ()) and fr['base'] not in getattr(links, 'QUIET_FRAMES', ()):
            unlinked.append((slug, kind, label))
        continue
    if dest == slug:
        continue
    if dest != 'back' and dest not in S.frames:
        raise SystemExit(f'links.py sends {kind} "{label}" on {slug} to "{dest}", which is no frame')
    out.append({'from': nid, 'to': dest})
for nid, dest in S.direct:
    if dest != 'back' and dest not in S.frames:
        raise SystemExit(f'link() points at "{dest}", which is no frame')
    out.append({'from': nid, 'to': dest})
for fl in cfg.get('flows', []):
    if fl['start'] not in S.frames:
        raise SystemExit(f'flow "{fl["name"]}" starts at "{fl["start"]}", which is no frame')

os.makedirs('build', exist_ok=True)
scene = {'pages': S.pages, 'frames': S.frames, 'links': out, 'flows': cfg.get('flows', []), 'file': cfg.get('file', 'design')}
json.dump(scene, open('build/scene.json', 'w'), ensure_ascii=False)
with open('build/unlinked.txt', 'w') as fh:
    for u in unlinked:
        fh.write('\t'.join(map(str, u)) + '\n')
print(f'{len(S.frames)} frames on {len(S.pages)} pages, {len(out)} links, {len(unlinked)} clickable pieces without a destination (build/unlinked.txt)')

if '--no-render' not in sys.argv:
    backend = importlib.import_module('backends.' + cfg['backend'])
    backend.render(scene, PROJECT)
