"""Check the 48-pixel mission sheet, inherited palette and visible silhouettes."""
import re
import sys
from collections import Counter
from itertools import combinations
from math import dist
from pathlib import Path
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_c026_assets import INK, OUTPUT, POSTAL, REUSED, recipes
from check_c024_assets import read_pixels
from check_item_tiers import mask_at_map_size, oklab, sprites

sheets = ('sprites.svg', *(f'{name}/sprites.svg' for name in
          ('motion', 'feedback', 'world-pixels', 'wardrobe', 'kids', 'atlas', 'item-tiers', 'carry', 'stamps')))
palette = {match.upper() for file in sheets
           for node in ET.parse(POSTAL / file).iter()
           for attr in ('fill', 'stroke', 'stop-color')
           for match in re.findall(r'#[0-9a-fA-F]{6}\b', node.get(attr, ''))}
shipped = sprites(OUTPUT)
expected = {f'c026-{key}' for key in recipes()} | set(REUSED)
assert shipped.keys() == expected
pixels = {key: read_pixels(node) for key, node in shipped.items()}
original = sprites(POSTAL / 'c024/sprites.svg')
for key in REUSED:
    assert pixels[key] == read_pixels(original[key]), key
for key, tile in recipes().items():
    drawn = pixels[f'c026-{key}']
    source = {(x, y): '#%02X%02X%02X' % color[:3] for x in range(48) for y in range(48)
              if (color := tile.image.getpixel((x, y)))[3]}
    assert drawn == source and INK in drawn.values(), key
used = {color for drawing in pixels.values() for color in drawing.values()}
assert used <= palette, used - palette
print(f'{len(pixels)}/{len(pixels)} symbols on the 48-pixel grid; {len(used)} colours from the existing palette; {len(REUSED)} reused symbols match')

pixels['c024-sealed-letter'] = read_pixels(original['c024-sealed-letter'])
castle = sprites(POSTAL / 'feedback/sprites.svg')['c011-castle-world']
castle_pixels = {}
for rect in castle:
    assert rect.tag.endswith('}rect')
    x, y, w, h = [int(rect.get(attr)) for attr in ('x', 'y', 'width', 'height')]
    for row in range(3*y, 3*(y+h)):
        for col in range(3*x, 3*(x+w)):
            castle_pixels[col, row] = rect.get('fill').upper()
pixels['c011-castle-world'] = castle_pixels

groups = {
    'cargo': ('c026-cake', 'c026-towel', 'c026-pillow', 'c026-box', 'c026-basket', 'c024-sealed-letter'),
    'places': ('c026-bridge', 'c024-flier-bell', 'c024-house-before', 'c024-watch-before',
               'c026-garden', 'c026-station', 'c026-post-office', 'c026-lighthouse', 'c011-castle-world'),
}
for label, keys in groups.items():
    results = []
    for a, b in combinations(keys, 2):
        p, q = [mask_at_map_size(pixels[k]) for k in (a, b)]
        difference = len(p ^ q) / len(p | q)
        colors = [oklab(Counter(color for color in pixels[k].values() if color != INK).most_common(1)[0][0])
                  for k in (a, b)]
        distance = dist(*colors)
        # Existing props can share a colour. In that case the silhouettes need more separation.
        assert difference >= .25 and (distance >= .12 or difference >= .40), (a, b, difference, distance)
        results.append((difference, distance))
    print(f'{label}: {len(results)}/{len(results)} pairs; silhouette >= {min(s for s, c in results):.2%}, '
          f'primary colour distance >= {min(c for s, c in results):.4f}')
