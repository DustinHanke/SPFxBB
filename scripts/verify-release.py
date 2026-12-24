#!/usr/bin/env python3
"""Verify a local SPFx release candidate and record checksums. No tenant access."""
import hashlib
import json
from pathlib import Path
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
version = json.loads((ROOT / 'package.json').read_text())['version']
lock = json.loads((ROOT / 'package-lock.json').read_text())
solution = json.loads((ROOT / 'config/package-solution.json').read_text())['solution']
assert lock['version'] == lock['packages']['']['version'] == version
assert solution['version'] == version + '.0'
assert solution['id'] == '726e59b8-e37c-42ad-a648-364efe1b87ec'
package = ROOT / 'sharepoint/solution/spfx-bb.sppkg'
demo = ROOT / 'release/SPFxBB-Demo.html'
with zipfile.ZipFile(package) as archive:
    assert archive.testzip() is None, 'SPFx package CRC failed'
    manifest = ET.fromstring(archive.read('AppManifest.xml'))
    assert manifest.get('Version') == solution['version']
    assert manifest.get('ProductID', '').lower() == solution['id']
    names = archive.namelist()
    assert any(n.startswith('ClientSideAssets/spfx-bb-web-part_') and n.endswith('.js') for n in names)
    assert any(n.startswith('ClientSideAssets/spfx-bb-highlights-web-part_') and n.endswith('.js') for n in names)
    assert not any(n.startswith('/') or '..' in Path(n).parts for n in names)
assert demo.stat().st_size > 10000 and 'Notification inbox' in demo.read_text(encoding='utf-8'), 'Offline demo absent or stale'
files = []
for artifact in [package, demo]:
    raw = artifact.read_bytes()
    files.append({'path': str(artifact.relative_to(ROOT)), 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
report = {'version': version, 'solutionVersion': solution['version'], 'solutionId': solution['id'], 'scope': 'local package structure and demo integrity only; tenant acceptance pending', 'artifacts': files}
(ROOT / 'release/release-manifest.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
