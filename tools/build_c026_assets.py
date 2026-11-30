"""Generate the C-026 props and lift existing C-024 symbols into the small runtime sheet."""
import argparse
import sys
from copy import deepcopy
from pathlib import Path
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_c024_assets import symbol
from c024_recipes import Tile

ROOT = Path(__file__).resolve().parents[1]
POSTAL = ROOT / 'cards/assets/postal'
OUTPUT = POSTAL / 'c026/missions.svg'
REUSED = ('c024-flier-bell', 'c024-house-before', 'c024-watch-before')

INK, CREAM, AMBER, CORAL, JADE = '#233F3A', '#FFF0CA', '#EAB65C', '#CC6651', '#387D74'
WOOD, DARK_WOOD, TAN = '#98664B', '#6E4733', '#E8B78B'
BLUE, DARK_BLUE, LILAC, PURPLE = '#4F9AA8', '#2D3A6B', '#B4A0C8', '#6A5683'
GRASS, LEAF, MINT = '#86B682', '#5C976E', '#BDE4DD'


def cake():
    t = Tile()
    rose = '#9C315B'
    t.oval((4, 32, 43, 43), MINT)
    t.box((8, 21, 39, 36), rose, INK)
    t.box((9, 29, 38, 30), CREAM)
    t.oval((8, 14, 39, 25), AMBER)
    t.poly([(19, 17), (20, 10), (23, 7), (28, 8), (31, 12), (30, 18), (25, 21)], rose)
    t.line([(25, 8), (27, 4), (30, 4)], INK)
    t.box((22, 11, 24, 13), CREAM)
    return t


def towel():
    t = Tile()
    t.poly([(18, 4), (35, 4), (35, 35), (30, 41), (11, 41), (11, 11)], BLUE)
    t.poly([(11, 11), (18, 4), (34, 4), (29, 11)], MINT)
    t.line([(12, 29), (29, 29), (35, 25)], DARK_BLUE, 2)
    t.line([(12, 34), (29, 34), (35, 30)], CREAM, 2)
    t.line([(29, 12), (29, 40)], INK)
    for x in (14, 19, 24):
        t.line([(x, 39), (x, 45)], INK)
    return t


def pillow():
    t = Tile()
    t.poly([(6, 18), (14, 17), (19, 10), (21, 4), (30, 9), (35, 16), (42, 18),
            (47, 23), (42, 28), (36, 31), (29, 37), (26, 45), (19, 41), (16, 34),
            (8, 31), (1, 26), (5, 23)], LILAC)
    t.line([(9, 24), (17, 21), (23, 13), (27, 13), (32, 20), (38, 22)], CREAM)
    t.line([(13, 29), (20, 32), (26, 37), (32, 29), (38, 27)], PURPLE)
    return t


def box(opened):
    t = Tile()
    if opened:
        t.poly([(7, 25), (1, 19), (11, 11), (18, 20), (33, 20), (41, 11), (47, 20), (42, 28)], TAN)
        t.box((6, 23, 41, 43), WOOD, INK)
        t.box((10, 23, 37, 31), DARK_WOOD, INK)
        t.box((20, 35, 26, 40), CREAM, INK)
    else:
        t.poly([(4, 15), (13, 5), (35, 5), (44, 15), (44, 42), (4, 42)], WOOD)
        t.poly([(4, 15), (13, 5), (35, 5), (44, 15)], TAN)
        t.line([(6, 24), (41, 24)], INK)
        t.line([(6, 34), (41, 34)], INK)
        t.line([(14, 39), (34, 18)], DARK_WOOD, 3)
        t.box((20, 11, 27, 28), AMBER, INK)
    return t


def basket():
    t = Tile()
    t.oval((8, 3, 39, 43), AMBER)
    t.oval((13, 8, 34, 32), (0, 0, 0, 0))
    t.line([(12, 18), (12, 14), (15, 10), (19, 8), (28, 8), (33, 11), (35, 18)], INK)
    t.poly([(3, 23), (44, 23), (37, 41), (11, 41)], AMBER)
    for x in (12, 18, 24, 30, 36):
        t.line([(x, 28), (x-2 if x > 24 else x+2, 39)], TAN)
    t.line([(8, 31), (40, 31)], WOOD)
    t.line([(10, 36), (38, 36)], WOOD)
    return t


def bridge():
    t = Tile()
    t.poly([(0, 27), (9, 27), (14, 17), (20, 14), (29, 14), (36, 20), (41, 27), (47, 27),
            (47, 35), (35, 35), (29, 26), (18, 26), (13, 35), (0, 35)], WOOD)
    t.line([(1, 27), (9, 27), (14, 17), (20, 14), (29, 14), (36, 20), (41, 27), (46, 27)], TAN, 2)
    for x, y in ((3, 18), (11, 16), (21, 8), (29, 8), (38, 17), (44, 18)):
        t.box((x, y, x+2, y+10), DARK_WOOD, INK)
    t.line([(3, 19), (11, 17), (21, 9), (30, 9), (39, 18), (45, 20)], INK)
    return t


def garden():
    t = Tile()
    t.poly([(2, 33), (12, 22), (33, 22), (45, 27), (44, 37), (33, 44), (8, 43)], GRASS)
    for x,y,color in ((13,29,CORAL),(22,22,CREAM),(33,29,AMBER)):
        t.line([(x, y+10), (x, y)], INK)
        t.line([(x, y+6), (x+5, y+3)], LEAF, 2)
        t.oval((x-4, y-5, x+4, y+2), color)
        t.box((x-1, y-2, x+1, y), AMBER)
    t.line([(6,37),(16,40),(31,40),(42,34)], INK)
    for x,y in ((7,34),(15,37),(25,37),(34,36),(42,31)):
        t.box((x,y,x+2,y+6), CREAM, INK)
    return t


def station():
    t = Tile()
    t.box((4, 23, 44, 37), DARK_BLUE, INK)
    t.poly([(1, 24), (9, 15), (39, 15), (46, 24)], CORAL)
    t.box((18, 8, 29, 24), DARK_BLUE, INK)
    t.oval((19, 9, 28, 18), CREAM)
    t.line([(24, 11), (24, 14), (26, 14)], INK)
    t.box((19, 27, 28, 37), AMBER, INK)
    t.box((7, 27, 14, 32), MINT, INK)
    t.box((34, 27, 40, 32), MINT, INK)
    for x in range(2, 47, 7):
        t.box((x,38,x+2,45), WOOD, INK)
    t.line([(0,40),(47,40)], INK)
    t.line([(0,43),(47,43)], INK)
    return t


def post_office():
    t=Tile()
    t.poly([(0, 29), (12, 29), (12, 14), (35, 14), (35, 23), (46, 23), (46, 42), (0, 42)], JADE)
    t.box((11, 21, 36, 25), MINT, INK)
    t.box((16, 29, 26, 41), CREAM, INK)
    t.box((34, 28, 44, 32), DARK_BLUE, INK)
    t.box((9, 3, 36, 16), CREAM, INK)
    t.line([(10,5),(23,12),(35,5)], INK)
    return t


def lighthouse():
    t=Tile()
    t.poly([(13, 43), (18, 16), (30, 16), (35, 43)], CREAM)
    t.poly([(17,22),(31,22),(32,27),(16,27)], CORAL)
    t.poly([(15,33),(33,33),(34,38),(14,38)], CORAL)
    t.box((17, 9, 31, 17), AMBER, INK)
    t.line([(21,10),(21,16)], INK)
    t.line([(27,10),(27,16)], INK)
    t.poly([(15,9),(24,2),(33,9)], DARK_BLUE)
    t.line([(5, 11), (13, 12)], AMBER)
    t.line([(34, 12), (42, 11)], AMBER)
    t.box((8,43,39,46), DARK_BLUE, INK)
    return t


def cart():
    t=Tile()
    t.poly([(2,19),(32,19),(39,14),(46,14),(46,18),(39,18),(34,31),(4,31)], WOOD)
    t.line([(4,21),(33,21)], TAN, 2)
    for x in (10, 27):
        t.oval((x-5,28,x+5,39), DARK_WOOD)
        t.box((x-1,32,x+1,34), AMBER)
    return t


def recipes():
    return {
        'cake': cake(), 'towel': towel(), 'pillow': pillow(), 'box': box(False), 'open-box': box(True),
        'basket': basket(), 'bridge': bridge(), 'garden': garden(), 'station': station(),
        'post-office': post_office(), 'lighthouse': lighthouse(), 'cart': cart(),
    }


def render():
    root = ET.Element('svg', xmlns='http://www.w3.org/2000/svg', attrib={'shape-rendering':'crispEdges'})
    staging = ET.Element('staging')
    for key, tile in recipes().items():
        symbol(staging, key, tile)
    for leaf in staging:
        leaf.set('id', leaf.get('id').replace('c024-', 'c026-', 1))
        root.append(leaf)
    source = ET.parse(POSTAL / 'c024/sprites.svg')
    for key in REUSED:
        leaf = deepcopy(source.find(f'*[@id="{key}"]'))
        for node in leaf.iter():
            node.tag = node.tag.rsplit('}', 1)[-1]
        root.append(leaf)
    ET.indent(root, space='  ')
    return ET.tostring(root, encoding='unicode') + '\n'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    result = render()
    if args.check:
        assert OUTPUT.read_text() == result, OUTPUT
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(result)
    print(f'C-026 sprites: {len(recipes())} new + {len(REUSED)} reused symbols')
