# Usage: python3 -I scripts/merge-messages.py <patch.json>  (patch = {"it": {...}, "en": {...}})
import json, sys

def merge(a, b):
    for k, v in b.items():
        if isinstance(v, dict) and isinstance(a.get(k), dict):
            merge(a[k], v)
        else:
            a[k] = v
    return a

patch = json.load(open(sys.argv[1]))
for loc in ('it', 'en'):
    p = f'src/messages/{loc}.json'
    data = json.load(open(p))
    merge(data, patch[loc])
    with open(p, 'w') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write('\n')
