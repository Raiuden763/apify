"""Offline readiness check. Never prints credentials or makes network calls."""
import csv
import os
import re
from pathlib import Path
import pipeline

root = Path(__file__).resolve().parent
with (root / 'template.example').open(encoding='utf-8') as f:
    assert next(csv.reader(f)) == pipeline.HEADER
assert ' '.join(pipeline.HEADER) in (root / 'Sylvie.gs').read_text()
for name, valid in {
    'APIFY': bool(os.getenv('APIFY', '').strip()),
    'SYLVIE_URL': re.fullmatch(r'https://script[.]google[.]com/macros/s/[A-Za-z0-9_-]+/exec', os.getenv('SYLVIE_URL', '')),
    'SYNC_SECRET': len(os.getenv('SYNC_SECRET', '')) >= 32,
}.items():
    if not valid:
        raise SystemExit('Missing or invalid setting: ' + name)
print('Offline check passed: headers and environment variables')
