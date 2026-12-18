"""Reads a project's package.json files and the machine, and prints what the design can be drawn with: the UI kit,
the icon pack and where its SVG files are, and the design tools installed for each backend. Usage: python3 detect.py <project root>"""
import json, os, sys

KITS = [('@mantine/core', 'mantine'), ('@radix-ui/', 'shadcn'), ('@mui/material', 'mui'), ('antd', 'antd')]
ICONS = [('@tabler/icons', 'tabler', '@tabler/icons/icons/outline', '@tabler/icons'),
         ('lucide', 'lucide', 'lucide-static/icons', 'lucide-static'),
         ('heroicons', 'heroicons', 'heroicons/24/outline', 'heroicons'),
         ('@phosphor-icons', 'phosphor', '@phosphor-icons/core/assets/regular', '@phosphor-icons/core'),
         ('@material-symbols', 'material-symbols', '@material-symbols/svg-400/outlined', '@material-symbols/svg-400'),
         ('@mui/icons-material', 'material-symbols', '@material-symbols/svg-400/outlined', '@material-symbols/svg-400'),
         ('feather', 'feather', 'feather-icons/dist/icons', 'feather-icons')]

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
found = []
for d, subs, files in os.walk(root):
    subs[:] = [s for s in subs if s not in ('node_modules', '.git', 'dist', 'build', '.ui-studio')]
    if 'package.json' in files:
        pj = json.load(open(os.path.join(d, 'package.json')))
        deps = {**pj.get('dependencies', {}), **pj.get('devDependencies', {})}
        found.append((d, deps))
out = {'packages': [os.path.relpath(d, root) for d, _ in found], 'kit': None, 'icons': None, 'shadcn_config': None}
for d, deps in found:
    for key, kit in KITS:
        if not out['kit'] and any(k.startswith(key) for k in deps):
            out['kit'] = {'kit': kit, 'package': os.path.relpath(d, root)}
    if os.path.exists(os.path.join(d, 'components.json')):
        out['shadcn_config'] = os.path.relpath(os.path.join(d, 'components.json'), root)
        out['kit'] = out['kit'] if out['kit'] and out['kit']['kit'] != 'shadcn' else {'kit': 'shadcn', 'package': os.path.relpath(d, root)}
    for key, pack, sub, static in ICONS:
        if not out['icons'] and any(key in k for k in deps):
            svg = os.path.join(d, 'node_modules', sub)
            out['icons'] = {'pack': pack, 'used_as': [k for k in deps if key in k],
                            'svg_dir': os.path.relpath(svg, root) if os.path.isdir(svg) else None,
                            'static_package': static}
import importlib, pkgutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
out['backends'] = {}
for m in pkgutil.iter_modules([os.path.join(os.path.dirname(os.path.abspath(__file__)), 'backends')]):
    b = importlib.import_module('backends.' + m.name)
    out['backends'][m.name] = {'tool': b.NAME, 'found': [{'path': p, 'how': h} for p, h in b.find()], 'install': b.INSTALL}
print(json.dumps(out, indent=2))
