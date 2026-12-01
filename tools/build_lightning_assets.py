"""Reuse the C-024 tower and draw the distant lightning on the postal 48-cell grid."""
import argparse
from xml.etree import ElementTree as ET

from build_c024_assets import ASSETS, symbol
from c024_recipes import INK, SLATE, Tile
from check_c024_assets import read_pixels

POSTAL = ASSETS.parent
OUT = POSTAL / 'lightning/sprites.svg'
NS = 'http://www.w3.org/2000/svg'


def render():
    root = ET.Element('svg', xmlns=NS, attrib={'shape-rendering': 'crispEdges'})
    tower = ET.parse(ASSETS / 'sprites.svg').find('*[@id="c024-watch-before"]')
    node = ET.SubElement(root, 'symbol', tower.attrib)
    for path in tower:
        ET.SubElement(node, 'path', path.attrib)

    bolt = Tile()
    bolt.poly([(32, 2), (43, 2), (28, 18), (38, 18), (12, 45), (18, 25), (8, 25)], '#EAB65C', INK)
    bolt.line([(32, 8), (19, 22), (26, 22), (18, 35)], SLATE)
    symbol(root, 'bolt', bolt)
    root[-1].set('id', 'lt-bolt')
    return ET.tostring(root, encoding='unicode') + '\n'


def check():
    actual = OUT.read_text()
    assert actual == render(), 'lightning sheet differs from recipe'
    root = ET.fromstring(actual)
    tower = ET.parse(ASSETS / 'sprites.svg').find('*[@id="c024-watch-before"]')
    assert read_pixels(root[0]) == read_pixels(tower)
    pixels = read_pixels(root[1])
    sheets = [POSTAL / 'sprites.svg', *POSTAL.glob('*/sprites.svg')]
    palette = {value.upper() for sheet in sheets if sheet != OUT for node in ET.parse(sheet).iter()
               for name, value in node.attrib.items() if name in ('fill', 'stroke', 'stop-color') and value.startswith('#')}
    assert set(pixels.values()) <= palette
    assert all(pixels[x, y] == INK for x, y in pixels
               if any((x + dx, y + dy) not in pixels for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))))
    print('Lightning art: copied tower matches, 48-cell bolt uses 3 postal colours and ink outline')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    if not parser.parse_args().check:
        OUT.parent.mkdir(exist_ok=True)
        OUT.write_text(render())
    check()
