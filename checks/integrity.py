"""Check references and packaged content, without needing Xcode."""
from pathlib import Path
import plistlib, re, json, xml.etree.ElementTree as ET, hashlib
root = Path(__file__).resolve().parents[1]
ios = root / 'ios'
web = root / 'site' / 'dist'
project = ios / 'RewindMatch3.xcodeproj'
pbx = (project / 'project.pbxproj').read_text()
objects = set(re.findall(r'^ (A[0-9A-F]{23}) = ',pbx,re.M))
assert objects == set(re.findall(r'\bA[0-9A-F]{23}\b',pbx))
for filename in re.findall(' path = ("?[^;]+);',pbx):
    if filename.endswith('.app'): continue
    assert (ios / filename.strip('"')).exists(),filename
for scheme in project.rglob('*.xcscheme'):
    for ref in ET.parse(scheme).iter('BuildableReference'):
        assert ref.get("BlueprintIdentifier") in objects
for name in ['Info.plist','PrivacyInfo.xcprivacy']:
    assert plistlib.loads((ios/name).read_bytes())
for content in ios.rglob('Contents.json'):
    for item in json.loads(content.read_text()).get('images',[]):
        assert content.with_name(item['filename']).exists()
for i in range(16):
    assert (web/'assets'/f'{i}.webp').read_bytes()[8:12] == b'WEBP'
for checksum in (root / 'checks' / 'web.sha256').read_text().splitlines():
    digest, name = checksum.split('  ',1)
    assert hashlib.sha256((web/name).read_bytes()).hexdigest()==digest, name
print('OK: project references, scheme, property lists, asset catalog and shared game files')
source = (web/'index.html').read_text()
for file, base in [('index.html','./site/dist/'),('ios-preview/index.html','../site/dist/')]:
    assert (root/file).read_text().replace('\n<base href="'+base+'">','') == source
assert 'path = ../site/dist' in pbx or 'path = "../site/dist"' in pbx
assert '../site/dist' in (ios/'project.yml').read_text()
for file in re.findall(r'(?:src|href)="([^"?]+)',source):
    if '://' in file: continue
    assert (web/file).is_file(),file
assert not any(web.glob('qa.*'))
assert '<noscript>' in source
print('OK: both public entry points and the iOS project share the same distribution')

# Versions, service worker, manifest and share metadata must all agree.
import struct
from urllib.parse import urlsplit
def image_size(raw):
    if raw[:8] == b'\x89PNG\r\n\x1a\n':
        return struct.unpack('>II', raw[16:24])
    if raw[:2] == b'\xff\xd8':
        i = 2
        while i < len(raw):
            assert raw[i] == 0xff
            marker = raw[i+1]
            length = struct.unpack('>H', raw[i+2:i+4])[0]
            if marker in (0xc0, 0xc1, 0xc2):
                h, w = struct.unpack('>HH', raw[i+5:i+9])
                return w, h
            i += 2 + length
    raise ValueError('unknown image format')
versions = set(re.findall(r'\?v=(\d+)', source))
assert len(versions) == 1, versions
version = versions.pop()
versioned = {'./' + name for name in re.findall(r'(?:src|href)="([^"?]+)\?v=\d+"', source)}
for ref in re.findall(r'(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"', source):
    assert ref.endswith('?v='+version), ref
assert versioned, 'no versioned references'
sha_lines = (root/'checks'/'web.sha256').read_text().splitlines()
sha_files = {}
for line in sha_lines:
    digest, name = line.split('  ', 1)
    sha_files[name] = digest
ondisk = sorted('./' + p.relative_to(web).as_posix() for p in web.rglob('*') if p.is_file())
assert sorted(sha_files) == ondisk, set(ondisk) ^ set(sha_files)
sw = (root/'sw.js').read_text()
assert f"const VERSION='{version}'" in sw and f"const CACHE='rewind-v'+VERSION" in sw
precache = re.findall(r"'([^']+)'", re.search(r'const PRECACHE=\[([\s\S]*?)\];', sw).group(1))
assert precache[:2] == ['./', './site/dist/']
for name in ondisk:
    expected = './site/dist/' + name[2:] + (f'?v={version}' if name in versioned else '')
    assert expected in precache, expected
for item in precache[2:]:
    assert item.startswith('./site/dist/'), item
    path = item.split('?')[0][len('./site/dist/'):]
    assert (web/path).is_file(), item
    if path.endswith(('.js', '.css')):
        assert item.endswith('?v='+version), item
manifest = json.loads((web/'manifest.json').read_text())
assert manifest['display'] == 'standalone' and manifest['theme_color'] == '#38b7f6'
assert manifest['start_url'] == '../' and manifest['scope'] == '../'
assert {'192x192', '512x512'} <= {icon['sizes'] for icon in manifest['icons']}
for icon in manifest['icons']:
    path = (web/icon['src']).resolve()
    assert path.is_file(), icon['src']
    assert '%dx%d' % tuple(image_size(path.read_bytes())) == icon['sizes'], icon['src']
head = source.split('</head>', 1)[0]
assert '<link rel="manifest" href="manifest.json">' in head
assert '<link rel="canonical" href="https://hanqi3.github.io/rewind-match3/">' in head
og = dict(re.findall(r'<meta property="(og:[^"]+)" content="([^"]*)">', head))
for key in ['og:title', 'og:description', 'og:image', 'og:url', 'og:type']:
    assert og.get(key), key
assert all(og[key].startswith('https://hanqi3.github.io/rewind-match3/') for key in ['og:image', 'og:url']), og
assert '<meta name="twitter:card" content="summary_large_image">' in head
og_path = root / urlsplit(og['og:image']).path.split('/rewind-match3/', 1)[1]
assert og_path.is_file(), og_path
assert image_size(og_path.read_bytes()) == (1200, 630), image_size(og_path.read_bytes())
assert (web/'assets'/'favicon-32.png').is_file()
print('OK: version, precache, manifest, icons and share card are consistent')
