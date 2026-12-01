"""Check the shipped symbols, animation states, and optically distinct targets on the game grid."""
import json
import re
import sys
from collections import Counter
from itertools import combinations, product
from pathlib import Path
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parent))
from c024_recipes import groups
from check_item_tiers import INK, compare, mask_at_map_size, oklab

BASE=Path(__file__).resolve().parents[1]/'cards/assets/postal/c024'
RECT=re.compile(r'M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z')


def read_pixels(symbol):
    result={}
    assert symbol.get('viewBox')=='0 0 48 48'
    for path in symbol:
        assert path.tag.endswith('}path')
        d=path.attrib['d']
        pos=0
        for match in RECT.finditer(d):
            assert match.start()==pos
            pos=match.end()
            x,y,w,h,w2=map(int,match.groups())
            assert w==w2 and w>0 and h>0 and x+w<=48 and y+h<=48
            for col,row in product(range(x,x+w),range(y,y+h)):
                assert (col,row) not in result
                result[col,row]=path.attrib['fill']
        assert pos==len(d)>0
    return result


def check_front_layers():
    review=(BASE.parents[3]/'docs/reviews/c024-mission.html').read_text()
    fragments=re.findall(r'<symbol\b[^>]*>.*?</symbol>',review,flags=re.S)
    embedded={n.get('id'):n for n in map(ET.fromstring,fragments)}
    sources={'sprites.svg':['courier-teal-idle','courier-gold-idle'],
             'kids/sprites.svg':['c017-hair-son','c017-scarf-son','c017-hair-daughter','c017-heart-daughter']}
    for path,keys in sources.items():
        original=ET.parse(BASE.parent/path)
        for key in keys:
            source=original.find(f'.//*[@id="{key}"]')
            copy=embedded[key]
            assert source.attrib==copy.attrib,key
            assert [(r.tag,r.attrib) for r in source]==[(r.tag,r.attrib) for r in copy],key


def check_postal_palette(sprites, root):
    sheets=['sprites.svg'] + [f'{name}/sprites.svg' for name in
            ('motion','feedback','world-pixels','wardrobe','kids','atlas','item-tiers','carry','stamps')]
    allowed=set()
    for sheet in sheets:
        for node in ET.parse(BASE.parent/sheet).iter():
            for attr in ('fill','stroke','stop-color'):
                # Terrain fills include CSS variables with a literal fallback colour.
                allowed.update(c.upper() for c in re.findall(r'#[0-9a-fA-F]{6}\b',node.get(attr,'')))
    used={c for pixels in sprites.values() for c in pixels.values()}
    assert used <= allowed, sorted(used-allowed)
    badges=ET.parse(BASE/'badges.svg').getroot()
    assert [sym.get('id') for sym in badges]==[f'c024-combo-{n}' for n in (3,5,10)]
    for badge in badges:
        source=root.find(f'*[@id="{badge.get("id")}"]')
        assert ET.tostring(badge)==ET.tostring(source)
    print(f'Postal palette: {len(used)}/{len(used)} colours from the original sheets; 3 runtime badges match')


def check_thief_sheet(root):
    symbols=ET.parse(BASE/'thief.svg').getroot()
    expected=[node for node in root if node.get('id')=='c024-sealed-letter' or node.get('id').startswith('c024-reply-')]
    assert len(symbols)==len(expected)==10
    assert [ET.tostring(node) for node in symbols]==[ET.tostring(node) for node in expected]
    print('Thief sheet: the sealed letter and 9 replies match their originals')


def check_event_sheet(root):
    assets=ET.parse(BASE/'events.svg').getroot()
    expected={'c024-'+key for key in ('fever-sky','paper-shot','hit','chest-closed','chest-shake','chest-open',
                                     'loot-star','loot-shield','loot-flame','box-open','star-splash','roof-tile',
                                     'chimney-bell','chimney-stack','chimney-elbow','roof-fx-jump','roof-fx-land',
                                     'roof-fx-deliver','smoke')}
    assert len(assets)==len(expected) and {asset.get('id') for asset in assets}==expected
    for asset in assets:
        assert ET.tostring(asset)==ET.tostring(root.find(f'*[@id="{asset.get("id")}"]'))
    print(f'Event sheet: {len(expected)} runtime assets match their originals')


def main():
    root=ET.parse(BASE/'sprites.svg').getroot()
    keys=[node.attrib['id'] for node in root]
    assert len(set(keys))==len(keys)==65
    sprites={key.removeprefix('c024-'):read_pixels(node) for key,node in zip(keys,root)}
    check_postal_palette(sprites,root)
    check_thief_sheet(root)
    check_event_sheet(root)
    index=json.loads((BASE/'manifest.json').read_text())
    assert set(index['symbols'])==set(sprites)
    distinct=set()
    for section,items in groups():
        for key,label,tile in items:
            assert index['symbols'][key]==dict(symbol='c024-'+key,group=section,label=label)
            rendered={(x,y):'#%02X%02X%02X'%px[:3] for x,y in product(range(48),repeat=2)
                      if (px:=tile.image.getpixel((x,y)))[3]}
            assert sprites[key]==rendered and rendered,key
            distinct.add(tile.image.tobytes())
    assert len(distinct)==len(sprites)
    measured={}
    for key,art in sprites.items():
        primary=Counter(c for c in art.values() if c!=INK).most_common(1)[0][0]
        measured[key]=key,mask_at_map_size(art),oklab(primary)

    checks={
        'flying targets':[(f'bat-{a}-{i}',f'bat-{b}-{j}')
                          for a,b in combinations(range(3),2) for i,j in product(range(1,4),repeat=2)],
        'destinations':[(f'{a}-{i}',f'{b}-{j}') for a,b in combinations(('house','cargo','watch'),2)
                        for i,j in product(('before','after'),repeat=2)],
    }
    for prefix in ['chimney','flier','combo','mark','loot','reply']:
        checks[prefix]=list(combinations((k for k in sprites if k.startswith(prefix+'-')),2))
    all_pairs=[]
    for group,pairs in checks.items():
        results=[compare([measured[a],measured[b]],.12)[0] for a,b in pairs]
        all_pairs+=results
        print(f'{group}: {len(pairs)} pairs, silhouette >= {min(p[0] for p in results):.2%}, '
              f'OKLab >= {min(p[1] for p in results):.4f}')
    print('closest silhouette:',min(all_pairs))
    print('closest colour:',min(all_pairs,key=lambda p:p[1]))
    # State changes of a single object may share its colour and outline. Measure changed pixels.
    sequences=[[f'bat-{b}-{s}' for s in (1,2,3,1,'caught','escape')] for b in range(3)]
    sequences += [[f'{k}-before',f'{k}-after'] for k in ('house','cargo','watch')]
    sequences += [['box-closed','box-open','peek-1','peek-2','peek-3'],
                  ['roof-fx-jump','roof-fx-land','roof-fx-deliver'],
                  ['chest-closed','chest-shake','chest-open']]
    changes=[]
    for seq in sequences:
        for a,b in zip(seq,seq[1:]):
            pa,pb=sprites[a],sprites[b]
            changed=sum(pa.get(p)!=pb.get(p) for p in pa.keys()|pb.keys())
            assert changed>=24,(a,b,changed)
            changes.append((changed,a,b))
    # Full-bleed scenery deliberately shares the same alpha mask. Compare the colours at corresponding pixels.
    backgrounds=[k for k in sprites if k.startswith('road-') or k=='fever-sky']
    for a,b in combinations(backgrounds,2):
        assert len(sprites[a])==len(sprites[b])==48*48
        assert sum(sprites[a][p]!=sprites[b][p] for p in sprites[a])>=48*48*.75
    for name in ('road-village','road-freight','road-watch'):
        assert all(sprites[name][0,y]==sprites[name][47,y] for y in range(33,48))
    roof=sprites['roof-tile']
    assert all((0,y) in roof and (47,y) in roof for y in range(17,44))
    check_front_layers()
    for pose in ('jump','land','deliver'):
        assert not any(12<=x<=32 and 4<=y<=39 for x,y in sprites['roof-fx-'+pose])
    print('2 front-facing couriers: 6 original body/hair/identity layers match, 3 effects clear of the figure')
    print(f'{len(all_pairs)} distinct pairs, {len(changes)} transitions (min {min(changes)}), '
          f'6 backdrop pairs, 4 continuous ground/roof edges; {len(sprites)} sprites match recipes')


if __name__=='__main__':
    main()
