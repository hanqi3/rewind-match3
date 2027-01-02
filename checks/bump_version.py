"""Bump the asset version in every entry point, rewrite the service worker precache
list and refresh checks/web.sha256. Run before publishing: python checks/bump_version.py"""
from pathlib import Path
import hashlib, json, re

root = Path(__file__).resolve().parents[1]
web = root / 'site' / 'dist'
entries = [web / 'index.html', root / 'index.html', root / 'ios-preview' / 'index.html']
page = entries[0].read_text(encoding='utf-8')

versions = set(re.findall(r'\?v=(\d+)', page))
assert len(versions) == 1, f'expected one ?v= version in {entries[0]}, found {sorted(versions)}'
old = versions.pop()
new = str(int(old) + 1)
versioned = {'./' + name for name in re.findall(r'(?:src|href)="([^"?]+)\?v=\d+"', page)}
assert versioned, 'no versioned references found'

for entry in entries:
    text = entry.read_text(encoding='utf-8')
    assert text.count(f'?v={old}') == len(versioned), f'{entry} does not match the shared entry'
    text = text.replace(f'?v={old}', f'?v={new}')
    assert set(re.findall(r'\?v=(\d+)', text)) == {new}, entry
    entry.write_text(text, encoding='utf-8', newline='')

files = sorted('./' + p.relative_to(web).as_posix() for p in web.rglob('*') if p.is_file())
assert not any(p.split('/')[-1].startswith('qa.') for p in files), 'remove qa.* files before publishing'
for name in files:
    assert (web / name[2:]).is_file(), name

precache = ['./', './site/dist/']
for name in files:
    suffix = f'?v={new}' if name in versioned else ''
    precache.append(f'./site/dist/{name[2:]}{suffix}')
sw_path = root / 'sw.js'
sw = sw_path.read_text(encoding='utf-8')
sw = re.sub(r"const VERSION='\d+'", f"const VERSION='{new}'", sw, count=1)
block = 'const PRECACHE=[\n' + ',\n'.join(f"  '{item}'" for item in precache) + '\n];'
sw, count = re.subn(r'const PRECACHE=\[[\s\S]*?\];', block, sw, count=1)
assert count == 1, 'PRECACHE block not found in sw.js'
sw_path.write_text(sw, encoding='utf-8', newline='')

lines = []
for name in files:
    digest = hashlib.sha256((web / name[2:]).read_bytes()).hexdigest()
    lines.append(f'{digest}  {name}')
(root / 'checks' / 'web.sha256').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='')

print(f'Bumped web assets v{old} -> v{new}: {len(versioned)} refs x {len(entries)} entries, {len(files)} files hashed, {len(precache)} precached')
