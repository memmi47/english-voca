"""Original 48-cell postal stage artwork. Coordinates are pixel centres, bounds inclusive."""
from PIL import Image, ImageDraw

INK = "#233F3A"
CREAM = "#FFF0CA"
GOLD = "#F7BF55"
RUST = "#C84F52"
RED = "#E9834B"
JADE = "#387D74"
FOAM = "#A3DABA"
SLATE = "#435D88"
VIOLET = "#8E5FB0"
LILAC = "#C1AFD7"
WOOD = "#98664B"
SAND = "#D9AE69"


class Tile:
    def __init__(self, background=None):
        self.image = Image.new("RGBA", (48, 48), background or (0, 0, 0, 0))
        self.draw = ImageDraw.Draw(self.image)

    def box(self, xy, color, edge=None):
        self.draw.rectangle(xy, fill=color, outline=edge)

    def poly(self, xy, color, edge=INK):
        self.draw.polygon(xy, fill=color, outline=edge)

    def line(self, xy, color=INK, width=1):
        self.draw.line(xy, fill=color, width=width)

    def oval(self, xy, color, edge=INK):
        self.draw.ellipse(xy, fill=color, outline=edge)

    def place(self, other, x, y, width=48, height=None):
        image = other.image.resize((width, height or width), Image.Resampling.NEAREST)
        self.image.alpha_composite(image, (x, y))


def spark(t, x, y, r, color=GOLD):
    t.poly([(x,y-r),(x+1,y-1),(x+r,y),(x+1,y+1),(x,y+r),(x-1,y+1),(x-r,y),(x-1,y-1)],color,None)


def envelope(t, x, y, w, h, sealed=False):
    t.box((x,y,x+w-1,y+h-1), CREAM, INK)
    t.line([(x+1,y+1),(x+w//2,y+h//2+1),(x+w-2,y+1)], WOOD)
    t.line([(x+1,y+h-2),(x+w//3,y+h//2+1)], SAND)
    if sealed:
        t.oval((x+w//2-2,y+h//2-1,x+w//2+3,y+h//2+4),RED,RUST)


def road(kind):
    sky, far, near, path = {
        'village': ('#BDE4DD','#83B89C','#4A9983','#EBC27A'),
        'freight': ('#E4CC9D','#C49859','#98664B','#D9AE69'),
        'watch': ('#344973','#6A5683','#6A5683','#A995BC'),
    }[kind]
    t=Tile(sky)
    if kind=='village':
        t.oval((30,6,38,14),'#F6DE9A',None)
        t.line([(6,12),(15,12)],CREAM,2)
        t.line([(9,10),(13,10)],CREAM,2)
        t.poly([(0,26),(10,17),(21,23),(33,15),(47,26),(47,36),(0,36)],far,None)
        for x,y in [(5,27),(20,29),(35,25)]:
            t.box((x,y-3,x+1,y+6),WOOD)
            t.poly([(x-4,y+1),(x-2,y-4),(x,y-9),(x+2,y-9),(x+5,y+1)],near,None)
    elif kind=='freight':
        t.poly([(0,21),(9,21),(9,16),(17,16),(17,24),(23,24),(23,13),(32,13),(32,19),(40,19),(40,22),(47,22),(47,34),(0,34)],far,None)
        t.line([(3,18),(15,12),(36,12)],near,2)
        t.line([(8,19),(8,29),(13,29),(13,14)],near)
        t.line([(27,13),(27,22),(30,24),(32,22)],near)
        for x in [17,35]:
            t.box((x,26,x+8,32),near)
            t.line([(x+1,27),(x+6,31)],SAND)
    else:
        t.oval((31,5,41,15),'#F7D58D',None)
        t.oval((28,3,37,12),sky,None)
        for x,y in [(7,10),(19,6),(28,17),(44,21)]:
            spark(t,x,y,1,CREAM)
        t.poly([(0,28),(9,18),(15,22),(23,12),(31,20),(36,16),(47,28),(47,36),(0,36)],far,None)
        for x in [5,20,34]:
            t.poly([(x,33),(x+3,24),(x+6,33)],near,None)
    t.box((0,33,47,36),near)
    t.box((0,37,47,43),path)
    t.box((0,44,47,47),near)
    for x,y in [(4,40),(19,38),(29,42),(40,39)]:
        t.line([(x,y),(x+3,y)],far)
    return t


def destination(kind, after):
    t=Tile()
    if kind=='house':
        t.box((31,6,35,17),RUST,INK)
        t.box((8,21,39,42),'#D9AE69',INK)
        t.box((12,23,36,40),'#F6D28A')
        t.poly([(3,22),(19,6),(24,6),(42,22),(42,25),(3,25)],RUST)
        t.line([(6,22),(20,9),(24,9),(38,22)],RED,2)
        for x in [12,19,26]:
            t.line([(x,20),(x+4,20)],WOOD)
        t.box((25,29,33,42),WOOD,INK)
        t.box((27,31,31,38),JADE)
        t.box((12,27,22,36),GOLD if after else SLATE,INK)
        t.line([(17,28),(17,35)],INK)
        t.line([(13,32),(21,32)],INK)
        t.box((10,36,23,38),RUST,INK)
        if after:
            t.poly([(8,24),(5,23),(3,30),(5,32),(9,30)],GOLD)
            spark(t,41,32,3,GOLD)
            t.line([(33,4),(36,4),(37,2)],SLATE,2)
        t.box((5,42,40,44),WOOD,INK)
    elif kind=='cargo':
        def crate(x,y,w,h):
            t.box((x,y,x+w,y+h),JADE,INK)
            t.box((x+2,y+2,x+w-2,y+h-2),'#4A9983',INK)
            t.line([(x+2,y+h-2),(x+w-2,y+2)],FOAM,2)
            t.box((x+w//2,y,x+w//2+2,y+h),SAND,INK)
        t.box((2,40,45,43),SAND,INK)
        if after:
            crate(2,30,12,10)
            crate(33,26,11,14)
            t.poly([(18,42),(24,30),(29,30),(26,42)],CREAM,None)
            t.line([(18,37),(23,32)],JADE,2)
        else:
            crate(3,26,22,13)
            crate(20,23,23,16)
            crate(12,11,20,14)
            t.line([(18,15),(23,15)],CREAM,2)
    else:
        t.poly([(10,43),(10,22),(13,20),(13,11),(18,11),(23,3),(27,3),(32,11),(35,11),(35,20),(38,23),(38,43)],VIOLET)
        t.box((10,19,37,22),SLATE,INK)
        t.box((18,12,30,17),GOLD if after else SLATE,INK)
        t.box((17,27,31,42),INK)
        if after:
            t.poly([(15,28),(11,29),(11,39),(15,41)],LILAC)
            t.poly([(32,28),(36,25),(36,38),(32,41)],LILAC)
            t.box((21,33,27,41),GOLD)
            t.line([(24,29),(24,40)],CREAM)
        else:
            t.box((18,28,30,42),LILAC,INK)
            for y in [31,35,39]:
                t.line([(19,y),(29,y)],SLATE)
        t.box((8,42,39,44),SLATE,INK)
        # The watch post is a slender signal tower with a long pennant.
        tower=Tile()
        tower.place(t,7,-1,34,48)
        tower.line([(25,2),(25,12)],INK,2)
        tower.poly([(26,1),(39,1),(35,4),(40,6),(26,6)],RED)
        return tower
    return t


def marker(second):
    t=Tile()
    if second:
        t.poly([(9,43),(9,12),(13,6),(18,6),(18,12),(37,12),(31,18),(38,24),(18,24),(18,43)],RED)
        t.poly([(22,26),(37,26),(32,32),(36,36),(22,36)],GOLD)
        t.line([(12,11),(12,39)],SAND,2)
    else:
        t.poly([(11,38),(9,34),(9,18),(14,12),(29,12),(36,23),(32,33),(25,38)],JADE)
        t.poly([(15,33),(14,20),(19,16),(27,16),(31,23),(28,30),(23,34)],'#4A9983')
        t.line([(21,21),(24,19),(24,28)],CREAM,2)
        t.box((9,38,32,41),WOOD,INK)
    return t


# The three carriers keep their own silhouettes through the wing cycle.
BAT_PALETTES = [(VIOLET,LILAC),('#CC6651','#F7BB75'),('#4F9AA8','#A3DABA')]
WINGS = [
    [[(18,23),(12,12),(4,6),(4,18),(1,21),(6,32),(9,27),(15,31),(20,29)],
     [(18,23),(10,18),(1,17),(2,28),(6,25),(9,33),(13,28),(20,30)],
     [(18,22),(9,25),(4,31),(6,38),(11,34),(14,39),(21,29)]],
    [[(19,24),(15,13),(9,10),(7,17),(3,13),(2,21),(9,28),(15,29),(20,32)],
     [(19,25),(9,19),(2,20),(2,24),(7,26),(3,29),(10,31),(18,30)],
     [(19,24),(13,28),(9,31),(10,39),(13,36),(15,39),(20,31)]],
    [[(19,21),(15,11),(10,3),(10,12),(7,9),(8,22),(14,28),(19,30)],
     [(19,21),(11,15),(3,11),(5,19),(1,17),(4,24),(14,29),(19,30)],
     [(19,22),(13,24),(7,30),(4,39),(11,34),(12,38),(20,28)]],
]


def bat(breed=0, phase=0, letter=True, blink=False, palette=None):
    t=Tile()
    base,light=palette or BAT_PALETTES[breed]
    wing=WINGS[breed][phase]
    for flip in (False,True):
        points=[(47-x if flip else x,y) for x,y in wing]
        t.poly(points,base)
        t.line([points[0],points[1],points[2]],light)
    if breed==0:
        t.poly([(15,17),(15,8),(21,13),(26,13),(32,8),(32,21),(33,24),(29,32),(20,33),(15,28)],base)
    elif breed==1:
        t.poly([(10,20),(13,14),(16,14),(17,10),(21,14),(28,14),(32,11),(33,15),(37,20),(38,26),(33,32),(16,32),(10,27)],base)
    else:
        t.poly([(18,20),(18,8),(20,3),(23,14),(26,15),(28,4),(30,6),(29,22),(31,28),(26,37),(21,37),(17,28)],base)
    t.line([(18,20),(21,18),(26,18)],light)
    for x in [19,26]:
        t.box((x,22,x+2,22 if blink else 24),CREAM)
        if not blink:
            t.box((x+1,23,x+2,25),INK)
    t.poly([(22,26),(25,26),(24,29)],RED)
    if letter:
        envelope(t,17,29,16,11)
        t.line([(23,29),(24,31),(25,29)],CREAM)
    if breed==1:
        # Barrel-shaped bat with sideways ears, a short broad wingbeat and round cheeks.
        broad=Tile()
        broad.place(t,0,3,48,39)
        for x in (7,32):
            broad.oval((x,20,x+9,28),base)
            broad.line([(x+2,25),(x+5,25)],light)
        return broad
    return t


def thief_end(breed, escaping):
    t=Tile()
    if escaping:
        t.place(bat(breed,2),10,-3,39)
        for x,y,w in [(2,22,10),(5,26,9),(7,31,5)]:
            t.line([(x,y),(x+w,y-2)],SLATE,2)
    else:
        t.place(bat(breed,1,False,True),1,8,43)
        envelope(t,20,34,19,12,True)
        spark(t,12,14,4)
        spark(t,36,8,3)
    return t


def sealed_letter():
    t=Tile()
    envelope(t,4,12,39,26,True)
    t.line([(7,34),(13,29)],SAND,2)
    t.box((33,15,38,21),FOAM,JADE)
    spark(t,40,8,4)
    return t


def mailbox(opened, peek=0):
    t=Tile()
    t.box((20,29,26,46),WOOD,INK)
    t.line([(22,34),(22,43)],SAND)
    t.poly([(6,31),(6,20),(10,15),(34,15),(40,19),(41,31),(38,35),(10,35)],RUST)
    t.box((9,20,37,31),RED,INK)
    if opened:
        t.poly([(7,18),(5,12),(8,9),(36,9),(39,12),(37,18)],RUST)
        t.line([(10,11),(33,11)],RED)
        t.box((9,19,37,25),INK)
        if peek:
            # Reveal the actor behind a fixed front lip. Even the ear tips stay inside the grid.
            head=bat(1,1,False).image.crop((9,10,39,34))
            height=(6,14,24)[peek-1]
            t.image.alpha_composite(head.crop((0,0,30,height)),(9,24-height))
        t.box((10,25,37,31),RED,INK)
    else:
        t.line([(12,22),(33,22)],INK,2)
        t.box((36,7,38,19),WOOD,INK)
        t.box((37,7,44,11),GOLD,INK)
    envelope(t,19,26,10,6)
    return t


def burst(variant):
    t=Tile()
    if variant=='hit':
        t.poly([(5,23),(13,19),(9,9),(21,15),(26,3),(29,16),(40,11),(35,21),(45,25),(33,28),(36,39),(26,32),(19,44),(17,32),(6,35),(13,27)],RED)
        spark(t,24,24,11,CREAM)
    else:
        for x,y,r in [(12,18,6),(31,10,4),(28,29,9),(8,35,3),(40,22,3)]:
            spark(t,x,y,r)
            t.line([(x-1,y),(x+1,y)],CREAM)
    return t


def roof():
    t=Tile()
    t.box((0,17,47,38),SLATE)
    for row in range(3):
        y=17+row*6
        for x in range(-16+8*(row%2),49,16):
            t.poly([(x,y),(x+15,y),(x+12,y+6),(x-3,y+6)],('#397E8B','#927BAB','#435D88')[row],INK)
            t.line([(x+1,y+1),(x+13,y+1)],'#A7B7AC')
    t.box((0,37,47,40),INK)
    t.box((0,41,47,43),WOOD)
    for x in (4,20,36):
        t.line([(x,43),(x+5,43)],SAND)
    return t


def chimney(kind):
    t=Tile()
    if kind=='bell':
        t.poly([(6,42),(7,34),(12,33),(13,28),(12,24),(7,23),(5,17),(9,14),(33,14),(40,18),(38,24),(32,25),(31,33),(38,34),(41,42)],JADE)
        t.oval((7,13,38,21),FOAM)
        t.oval((11,15,34,19),INK,None)
        t.line([(16,24),(16,30)],FOAM,2)
        t.box((8,39,38,42),JADE,INK)
    elif kind=='stack':
        t.box((16,5,28,43),RED,INK)
        t.box((14,4,30,10),RUST,INK)
        t.box((16,5,28,6),INK)
        for y in (13,19,25,31,37):
            t.line([(17,y),(27,y)],RUST)
            t.line([(21+(y%4),y),(21+(y%4),y+3)],RUST)
        t.box((13,40,31,43),RUST,INK)
    else:
        t.poly([(7,43),(7,33),(16,33),(17,25),(23,19),(33,16),(33,7),(40,7),(43,11),(41,24),(35,28),(28,29),(26,33),(26,43)],VIOLET)
        t.poly([(28,7),(39,4),(44,7),(43,12),(31,15)],LILAC)
        t.line([(32,8),(39,6),(41,7)],INK,2)
        t.line([(17,36),(20,26),(26,22)],LILAC,2)
        t.box((6,41,28,44),VIOLET,INK)
    return t


def roof_effect(pose):
    """Overlay around the existing front-facing courier. No part of the body is drawn here."""
    t=Tile()
    if pose=='jump':
        t.line([(3,33),(6,31),(9,28)],FOAM,2)
        t.line([(5,39),(9,36)],SAND,2)
        t.line([(39,31),(42,34),(44,34)],CREAM,2)
    elif pose=='land':
        t.poly([(1,42),(4,38),(8,39),(10,43)],SAND,WOOD)
        t.poly([(38,41),(41,37),(46,39),(47,42)],SAND,WOOD)
        t.line([(6,44),(12,44)],CREAM,2)
        t.line([(36,44),(43,44)],CREAM,2)
    else:
        envelope(t,34,29,13,9,True)
        t.line([(39,40),(41,43)],SAND,2)
        t.line([(44,39),(45,41)],CREAM,2)
    return t


def smoke():
    t=Tile()
    for x,y,r in [(20,37,4),(23,29,6),(28,20,7),(22,10,5),(13,5,2)]:
        t.oval((x-r,y-r,x+r,y+r),'#D8E0D1','#659BA2')
        t.line([(x-r+2,y),(x-1,y-r+2)],CREAM)
    return t


def fever_sky():
    # Distant mail routes and constellations stay at the perimeter, leaving the centre quiet.
    t=Tile('#193945')
    t.poly([(0,15),(8,9),(19,8),(23,5),(35,5),(41,1),(47,0),(47,6),(36,10),(23,9),(17,12),(8,12),(0,20)],'#344973',None)
    t.line([(1,40),(9,35),(14,36),(20,32)],'#415967')
    t.line([(32,45),(36,42),(40,43),(46,39)],'#415967')
    for x,y in [(3,6),(11,7),(18,3),(42,12),(5,31),(37,34),(30,41),(44,29)]:
        spark(t,x,y,1,'#397E8B')
    t.oval((35,3,42,10),'#435D88',None)
    t.line([(32,10),(46,4)],'#927BAB',2)
    return t


def flier(kind):
    t=Tile()
    if kind=='spool':
        # A bobbin winds its propeller with a loose end of blue twine.
        t.line([(14,31),(10,38),(14,41),(18,39)],JADE,2)
        t.box((15,13,33,35),JADE,INK)
        for y in (18,22,26,30):
            t.line([(16,y+1),(32,y-1)],FOAM)
        t.oval((10,8,37,16),FOAM)
        t.box((11,33,37,37),JADE,INK)
        t.line([(24,11),(24,5)],INK,2)
        t.poly([(5,5),(18,3),(24,5),(38,2),(44,4),(30,7),(18,7)],JADE)
        t.box((19,19,31,25),INK)
        t.box((21,20,23,22),CREAM)
        t.box((27,20,29,22),CREAM)
    elif kind=='kite':
        # A flying folded parcel, crossed straps continue into its forked tail.
        t.poly([(1,18),(14,13),(24,4),(46,19),(32,24),(24,34),(17,25)],RED)
        t.line([(3,18),(24,18),(24,6)],CREAM)
        t.line([(24,18),(44,19)],RUST)
        t.line([(24,20),(24,32)],RUST)
        t.poly([(14,17),(19,18),(18,21),(15,20)],INK)
        t.poly([(28,18),(34,16),(32,20),(29,21)],INK)
        t.line([(24,34),(31,38),(26,43),(34,45)],INK)
        t.poly([(26,37),(30,39),(34,36),(33,41),(26,41)],RED)
    else:
        # A sorting bell on hovering letter trays.
        t.poly([(4,33),(10,30),(12,23),(14,18),(21,14),(21,10),(27,10),(27,14),(33,18),(36,27),(39,30),(44,32),(44,36),(4,36)],GOLD)
        t.line([(13,28),(16,21),(21,18)],CREAM,2)
        t.box((18,23,31,27),WOOD,INK)
        t.box((20,24,22,25),CREAM)
        t.box((27,24,29,25),CREAM)
        t.oval((19,35,29,41),RUST)
        t.line([(6,33),(41,33)],SAND,2)
        for x in (5,34):
            t.line([(x,40),(x+6,40)],SAND)
    return t


def projectile():
    t=Tile()
    t.poly([(14,25),(24,4),(34,25),(25,32),(25,17),(21,31)],CREAM)
    t.line([(24,6),(24,22)],SAND)
    t.poly([(18,31),(21,33),(16,42)],GOLD,None)
    t.poly([(25,34),(28,32),(24,45)],RED,None)
    return t


def chest(pose):
    t=Tile()
    t.box((6,24,41,39),WOOD,INK)
    t.box((9,27,38,36),RUST)
    t.line([(10,33),(37,33)],WOOD)
    for x in (10,33):
        t.box((x,25,x+3,40),SAND,INK)
    t.box((6,38,41,40),WOOD,INK)
    if pose=='open':
        t.poly([(6,22),(4,8),(7,5),(36,5),(40,9),(40,21)],RUST)
        t.box((9,9,35,17),WOOD,INK)
        t.poly([(6,24),(11,19),(37,19),(42,23),(39,26),(8,26)],INK)
        spark(t,17,19,3,GOLD)
        spark(t,29,16,4,CREAM)
    else:
        t.poly([(5,24),(5,16),(10,10),(36,10),(42,16),(42,24)],RED)
        for x in (10,33):
            t.box((x,12,x+3,23),GOLD,INK)
        t.box((5,22,42,25),WOOD,INK)
        t.box((21,22,27,29),GOLD,INK)
        t.box((24,24,25,26),INK)
    if pose=='shake':
        # Pixel nearest-neighbour rotation with room for the motion ticks.
        t.image=t.image.rotate(8,Image.Resampling.NEAREST)
        t.draw=ImageDraw.Draw(t.image)
        t.line([(2,15),(1,18),(2,21)],RUST)
        t.line([(44,11),(46,14),(45,18)],RUST)
    return t


def treasure(kind):
    t=Tile()
    if kind=='star':
        t.poly([(24,3),(29,15),(44,18),(34,28),(35,43),(23,36),(10,42),(13,28),(3,18),(18,15)],GOLD)
        t.line([(9,19),(20,18),(24,9)],CREAM,2)
        t.line([(26,32),(32,36),(32,29)],WOOD)
    elif kind=='shield':
        t.poly([(14,27),(18,21),(30,23),(33,39),(29,43),(18,43)],CREAM)
        t.poly([(4,24),(8,15),(16,7),(26,5),(36,10),(42,18),(43,24),(37,28),(10,28)],JADE)
        t.poly([(15,13),(20,10),(21,15),(17,18),(13,17)],FOAM)
        t.box((31,17,35,21),FOAM)
        t.poly([(19,28),(28,28),(27,34),(23,38),(19,34)],JADE)
    else:
        t.line([(25,41),(24,27),(25,17)],JADE,3)
        t.poly([(24,36),(16,35),(9,28),(15,26),(22,30)],FOAM)
        t.poly([(24,31),(28,25),(36,22),(34,30),(26,34)],JADE)
        t.poly([(14,22),(12,14),(18,17),(19,9),(24,3),(26,11),(30,8),(34,15),(32,21),(26,26),(19,26)],RED)
        t.poly([(20,21),(21,15),(24,18),(27,12),(29,20),(25,24)],GOLD,None)
    return t


DIGITS={'3':('111','001','111','001','111'),'5':('111','100','111','001','111'),
        '1':('010','110','010','010','111'),'0':('111','101','101','101','111')}


def badge(value):
    t=Tile()
    if value==3:
        t.oval((8,6,39,37),JADE)
        t.oval((11,9,36,34),'#367B70')
        t.poly([(14,35),(21,36),(16,42),(12,41)],JADE)
    elif value==5:
        t.poly([(2,23),(11,16),(8,13),(16,11),(24,4),(32,11),(40,13),(37,16),(46,23),(35,28),(24,37),(13,28)],RED)
        t.poly([(9,23),(24,9),(39,23),(24,32)],RUST)
    else:
        t.poly([(2,13),(9,15),(13,11),(34,11),(38,15),(45,13),(42,24),(38,28),(36,38),(12,38),(10,28),(5,25)],GOLD)
        t.box((11,16,36,33),WOOD,INK)
        t.line([(15,36),(33,36)],CREAM)
    chars=str(value)
    start=24-(len(chars)*8-2)//2
    y0=20 if value==10 else 17
    for i,c in enumerate(chars):
        for y,row in enumerate(DIGITS[c]):
            for x,v in enumerate(row):
                if v=='1':
                    left=start+8*i+2*x
                    t.box((left,y0+2*y,left+1,y0+2*y+1),CREAM)
    return t


def reply(kind):
    """Nine postcard vignettes. Transparent margins let each silhouette read at HUD size."""
    t=Tile()
    if kind=='fish':
        t.oval((1,6,13,17),'#ACD6CE',JADE)
        envelope(t,3,10,8,5)
        t.poly([(7,26),(12,19),(22,17),(31,21),(35,24),(45,18),(44,35),(35,30),(26,35),(15,34),(10,30)],RED)
        t.poly([(20,19),(24,12),(31,14),(28,20)],RUST)
        t.oval((12,22,17,27),CREAM)
        t.box((13,23,14,25),INK)
        for x in (21,25,29):
            t.line([(x,24),(x+1,26),(x,28)],RUST)
        t.line([(9,39),(15,40),(21,38),(28,39)],JADE,2)
    elif kind=='teapot':
        t.oval((27,19,44,34),JADE)
        t.oval((31,23,40,29),CREAM)
        t.poly([(3,18),(10,17),(13,23),(17,18),(29,18),(34,24),(34,34),(29,39),(16,39),(11,34),(10,28),(5,25)],JADE)
        t.oval((14,15,32,21),FOAM)
        t.box((21,12,25,16),WOOD,INK)
        envelope(t,17,25,12,8,True)
        for x,y in [(6,12),(11,7),(19,5)]:
            t.line([(x,y+3),(x+2,y+1),(x,y-1)],SLATE)
    elif kind=='laundry':
        t.box((5,7,7,42),WOOD,INK)
        t.box((40,5,42,41),WOOD,INK)
        t.line([(7,10),(15,15),(26,17),(40,10)],INK)
        for x,y,w in [(9,14,9),(19,17,11),(32,13,7)]:
            envelope(t,x,y,w,9)
            t.box((x+2,y-2,x+3,y+1),GOLD)
        t.poly([(10,40),(14,33),(18,32),(24,36),(29,34),(25,40)],GOLD)
        t.box((16,34,17,35),INK)
    elif kind=='paper-hat':
        t.oval((9,18,36,41),VIOLET)
        t.poly([(8,18),(25,3),(40,18),(36,22),(12,22)],CREAM)
        t.line([(25,5),(28,17),(11,18)],WOOD)
        t.box((15,25,18,28),INK)
        t.box((27,25,30,28),INK)
        t.line([(20,32),(24,34),(27,31)],CREAM)
        t.poly([(9,27),(4,23),(3,19),(1,23),(5,31),(12,33)],VIOLET)
        t.line([(14,41),(8,43)],INK,2)
    elif kind=='accordion':
        t.poly([(3,27),(6,16),(12,15),(16,20),(33,13),(40,15),(44,24),(42,32),(37,34),(32,30),(15,37),(7,35)],'#9C315B')
        for x in (14,18,22,26,30):
            y=21-(x-14)//3
            t.poly([(x,y),(x+3,y-3),(x+4,y+10),(x+1,y+13)],SAND)
        t.box((7,19,11,31),CREAM,INK)
        t.line([(8,23),(10,23)],INK)
        t.line([(8,27),(10,27)],INK)
        for x,y in [(26,5),(37,3)]:
            t.line([(x,y+7),(x,y),(x+4,y+1)],JADE,2)
            t.oval((x-3,y+6,x,y+8),JADE)
    elif kind=='snail':
        t.oval((8,12,28,33),GOLD)
        t.line([(13,27),(12,20),(17,16),(23,18),(24,24),(20,27),(17,24),(19,22)],WOOD,2)
        t.poly([(2,37),(7,32),(20,33),(26,30),(29,22),(35,20),(38,26),(39,30),(45,32),(42,37),(32,39),(11,39)],'#86B682')
        t.line([(31,23),(29,15),(27,14)],INK,2)
        t.line([(35,23),(38,15),(40,14)],INK,2)
        envelope(t,10,5,17,10,True)
    elif kind=='upside-stamp':
        t.line([(8,4),(36,4)],WOOD,3)
        t.line([(22,4),(22,11),(27,12),(27,4)],INK)
        inverted=Tile()
        inverted.image=bat(0,2,False,palette=("#2E5FA8",LILAC)).image.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        t.place(inverted,4,1,39)
        t.box((20,29,27,34),WOOD,INK)
        t.box((16,34,31,37),RED,INK)
        envelope(t,8,39,30,8,True)
    elif kind=='moon':
        t.poly([(34,3),(24,7),(18,16),(20,27),(29,32),(40,28),(35,37),(25,41),(14,38),(7,31),(5,21),(9,12),(18,5),(27,3)],GOLD)
        t.line([(10,21),(11,29),(17,33)],CREAM,2)
        envelope(t,24,16,16,10)
        spark(t,40,9,4)
        spark(t,21,44,2,SLATE)
    else:  # a bat reels a wet reply out of the well
        t.box((5,12,8,40),WOOD,INK)
        t.box((7,11,32,14),WOOD,INK)
        t.oval((24,8,33,17),SAND)
        t.line([(30,17),(30,27)],INK)
        envelope(t,23,25,16,10,True)
        t.poly([(12,36),(17,32),(37,32),(42,36),(40,44),(14,44)],'#49352F')
        t.line([(16,38),(37,38)],FOAM,2)
        t.place(bat(2,1,False),-1,-2,27)
    return t


# Stable integration IDs and captions. Each entry is exactly one SVG symbol/frame.
def groups():
    paths=[(f'road-{k}',label,road(k)) for k,label in
           [('village','들꽃 마을길'),('freight','짐 부두길'),('watch','달빛 초소길')]]
    for k,labels in [('house',('잠든 집','불 켜진 집')),('cargo',('쌓인 짐','치운 길')),('watch',('닫힌 초소','열린 초소'))]:
        for i,label in enumerate(labels):
            paths.append((f'{k}-'+('after' if i else 'before'),label,destination(k,i)))
    paths += [('mark-one','1/3 이정석',marker(False)),('mark-two','2/3 두 깃발',marker(True))]
    chase=[(f'bat-{b}-{i+1}',f'{name} · {i+1}',bat(b,i)) for b,name in
           enumerate(('자두날개','귤볼','솔잎귀')) for i in range(3)]
    for b,name in enumerate(('자두날개','귤볼','솔잎귀')):
        chase += [(f'bat-{b}-caught',name+' 붙잡힘',thief_end(b,False)),
                  (f'bat-{b}-escape',name+' 도망',thief_end(b,True))]
    chase += [('sealed-letter','밀랍 봉인',sealed_letter())]
    mole=[('box-closed','닫힌 우체통',mailbox(False)),('box-open','빈 우체통',mailbox(True))]
    mole += [(f'peek-{i}',label,mailbox(True,i)) for i,label in enumerate(('귀끝','빼꼼','쏙'),1)]
    mole += [('star-splash','별 튐',burst('stars'))]
    roofs=[('roof-tile','이음 기와',roof())]
    roofs += [(f'chimney-{k}',label,chimney(k)) for k,label in [('bell','초록 종갓'),('stack','벽돌 망루'),('elbow','보랏빛 굽이')]]
    roofs += [(f'roof-fx-{k}',label,roof_effect(k)) for k,label in [('jump','도약 바람'),('land','착지 먼지'),('deliver','투입 편지')]]
    roofs += [('smoke','연기 고리',smoke())]
    fleet=[('fever-sky','밤하늘 항로',fever_sky())]
    fleet += [(f'flier-{k}',label,flier(k)) for k,label in [('spool','실감개 비행사'),('kite','가오리 소포'),('bell','황동 종지기')]]
    fleet += [('paper-shot','접은 편지 탄',projectile()),('hit','명중',burst('hit'))]
    loot=[(f'chest-{k}',label,chest(k)) for k,label in [('closed','잠긴 함'),('shake','들썩이는 함'),('open','열린 함')]]
    loot += [(f'loot-{k}',label,treasure(k)) for k,label in [('star','배달별'),('shield','방패 버섯'),('flame','불꽃 꽃')]]
    replies=[(f'reply-{k}',label,reply(k)) for k,label in [('fish','물방울 답장'),('teapot','찻주전자 우표'),('laundry','편지 빨랫줄'),
             ('paper-hat','종이 모자'),('accordion','주름 편지 악단'),('snail','달팽이 특송'),
             ('upside-stamp','거꾸로 도장'),('moon','달의 우편함'),('well','우물 속 답장')]]
    badges=[(f'combo-{n}',f'{n}연속',badge(n)) for n in [3,5,10]]
    return [('배달 길',paths),('박쥐 추격',chase),('우체통 두더지',mole),('지붕 점프',roofs),
            ('피버 편대',fleet),('보물 상자',loot),('도착 답장',replies),('연속 표식',badges)]
