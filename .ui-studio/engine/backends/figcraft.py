"""Backend for FigCraft (https://figcraft): writes a `figcraft cli run` script from the scene, runs it and exports
one PNG per frame into previews/<page slug>/<frame slug>.png.

The executable comes from FIGCRAFT, or `figcraft` on the PATH. Nothing about the machine is written to the project."""
import json, os, re, shutil, subprocess

EXT = '.figcraft'
STYLE = {400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold', 800: 'Extra Bold'}
ALIGN = {'min': 'min', 'center': 'center', 'max': 'max', 'between': 'spaceBetween'}


def _shadow(sh):
    return [{'type': 'dropShadow', 'color': s['color'], 'offset': [s.get('x', 0), s.get('y', 0)], 'radius': s.get('blur', 0),
             'spread': s.get('spread', 0)} for s in sh]


def _props(nd):
    p, t = nd['props'], nd['type']
    o = {}
    if t == 'text':
        o.update(fontFamily=p['font'], fontSize=p['size'], fontStyle=STYLE[p['weight']], fill=p['fill'], lineHeight=p['lineHeight'])
        if 'letterSpacing' in p: o['letterSpacing'] = p['letterSpacing']
        if 'textAlign' in p: o['textAlign'] = p['textAlign']
        if p.get('tabular'): o['features'] = {'tnum': True}
        if 'decoration' in p: o['textDecoration'] = p['decoration']
        if p.get('sizeH') == 'fill': o['sizingH'] = 'fill'
        if p.get('wrap'): o['textAutoResize'] = 'height'
        if p.get('maxLines'):
            o['maxLines'] = p['maxLines']
            o['textAutoResize'] = 'height' if p.get('wrap') else 'truncate'
        return o
    if t == 'vector':
        o['fill'] = p.get('fill')
        if p.get('stroke'):
            o.update(stroke=p['stroke'], strokeWeight=p['strokeWidth'], strokeCap=p.get('cap', 'round'), strokeJoin=p.get('join', 'round'))
        return o
    o['fill'] = p.get('fill')
    if 'layout' in p: o['layout'] = 'horizontal' if p['layout'] == 'row' else 'vertical'
    for a, b in (('gap', 'gap'), ('padding', 'padding'), ('radius', 'cornerRadius'), ('clip', 'clip'), ('opacity', 'opacity')):
        if a in p: o[b] = p[a]
    if p.get('stroke'):
        o.update(stroke=p['stroke'], strokeWeight=p['strokeWidth'], strokeAlign='inside')
        if 'strokeSides' in p: o['strokeSides'] = p['strokeSides']
        if 'dash' in p: o['strokeDashes'] = p['dash']
    if 'align' in p: o['mainAlign'] = ALIGN[p['align']]
    if 'cross' in p: o['crossAlign'] = p['cross']
    if p.get('shadow'): o['effects'] = _shadow(p['shadow'])
    if p.get('blur'): o['effects'] = o.get('effects', []) + [{'type': 'layerBlur', 'radius': p['blur']}]
    if p.get('wrap'): o['wrap'] = True
    if p.get('absolute'): o['absolute'] = True
    if p.get('sizeH'): o['sizingH'] = p['sizeH']
    if p.get('sizeV'): o['sizingV'] = p['sizeV']
    return o


def script(scene):
    cmds, ids, n = [], {}, 1
    for i, pg in enumerate(scene['pages']):
        if i == 0:
            cmds.append({'command': 'page.rename', 'params': {'name': pg['name']}})
        else:
            cmds.append({'command': 'page.add', 'params': {'name': pg['name']}}); n += 1
        cmds.append({'command': 'page.setBackground', 'params': {'color': pg['bg']}})
        for nd in pg['nodes']:
            p = {'type': nd['type'], 'select': False, 'props': _props(nd)}
            if nd['parent'] is not None: p['parent'] = str(ids[nd['parent']])
            if nd.get('name'): p['name'] = nd['name']
            for a, b in (('w', 'width'), ('h', 'height'), ('x', 'x'), ('y', 'y')):
                if nd.get(a) is not None: p[b] = nd[a]
            if nd['type'] == 'text': p['text'] = nd['text']
            if nd['type'] == 'vector': p['path'] = nd['path']
            cmds.append({'command': 'node.create', 'params': p})
            n += 1; ids[nd['id']] = n
    for l in scene['links']:
        if l['to'] == 'back':
            cmds.append({'command': 'proto.interaction.add', 'params': {'id': str(ids[l['from']]), 'trigger': {'type': 'onClick'}, 'action': {'type': 'back'}}})
        else:
            cmds.append({'command': 'proto.interaction.add', 'params': {'id': str(ids[l['from']]), 'dest': str(ids[scene['frames'][l['to']]['id']]),
                                                                         'transition': {'type': 'dissolve'}, 'durationMs': 150}})
    slugs = [p['slug'] for p in scene['pages']]
    for fl in scene['flows']:
        fr = scene['frames'][fl['start']]
        cmds.append({'command': 'page.select', 'params': {'index': slugs.index(fr['page'])}})
        cmds.append({'command': 'proto.flow.add', 'params': {'start': str(ids[fr['id']]), 'name': fl['name']}})
    return cmds


NAME = 'FigCraft'
INSTALL = 'Download FigCraft for your system and put `figcraft` on the PATH, or set FIGCRAFT to the executable.'
_GLOBS = ['~/Apps/**/figcraft*', '~/Applications/**/figcraft*', '~/.local/bin/figcraft*', '~/bin/figcraft*', '/opt/**/figcraft*',
          '/usr/local/bin/figcraft*', '/Applications/FigCraft.app/Contents/MacOS/*', '~/AppData/Local/Programs/**/figcraft*.exe']


def find():
    """Executables found on this machine, the configured one first: [(path, how it was found)]."""
    import glob
    out = []
    env = os.environ.get('FIGCRAFT')
    if env and (shutil.which(env) or os.path.isfile(env)):
        out.append((shutil.which(env) or env, 'FIGCRAFT'))
    if shutil.which('figcraft'):
        out.append((shutil.which('figcraft'), 'PATH'))
    for g in _GLOBS:
        for f in sorted(glob.glob(os.path.expanduser(g), recursive=True)):
            if os.path.isfile(f) and os.access(f, os.X_OK) and f not in [o[0] for o in out]:
                out.append((f, 'found on disk'))
    return out


def _exe():
    found = find()
    if not found or found[0][1] == 'found on disk':
        hint = f' Found {found[0][0]}: set FIGCRAFT to it.' if found else ' ' + INSTALL
        raise SystemExit('FigCraft is not configured.' + hint)
    return found[0][0]


def render(scene, project):
    exe = _exe()
    os.chdir(project)
    json.dump(script(scene), open('build/script.json', 'w'), ensure_ascii=False)
    out = scene['file'] + EXT
    if os.path.exists(out): os.remove(out)
    r = subprocess.run([exe, 'cli', 'run', 'build/script.json', '--out', out], capture_output=True, text=True)
    errors = [l for l in r.stdout.splitlines() if '"ok":false' in l] + ([r.stderr] if r.returncode else [])
    if errors:
        raise SystemExit('the design tool refused the script:\n' + '\n'.join(errors[:10]))
    shutil.rmtree('previews', ignore_errors=True); shutil.rmtree('build/export', ignore_errors=True)
    by_title = {}
    for slug, fr in scene['frames'].items():
        by_title[re.sub(r'[\\/:*?"<>|]', '_', fr['title'])] = (fr['page'], slug)
    for pg in scene['pages']:
        tmp = f'build/export/{pg["slug"]}/'
        subprocess.run([exe, 'cli', 'export', out, '-o', tmp, '--page', pg['name']], capture_output=True, check=True)
        os.makedirs(f'previews/{pg["slug"]}', exist_ok=True)
        for f in sorted(os.listdir(tmp)):
            name = f.rsplit('.', 1)[0]
            key = max((k for k in by_title if name == k or name.startswith(k + ' ')), key=len, default=None)
            if key is None:
                continue
            shutil.move(tmp + f, f'previews/{by_title[key][0]}/{by_title[key][1]}.png')
    shutil.rmtree('build/export', ignore_errors=True)
    print(f'ok: {out} and previews/')
