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
