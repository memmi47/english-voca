"""Build the C-024 SVG symbol sheet, ID index, and an enlarged review print from the same pixels."""
import argparse
import json
import sys
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree as ET

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from c024_recipes import CREAM, FOAM, INK, JADE, groups

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'cards/assets/postal/c024'
SHEET = ROOT / 'docs/reviews/c024-assets.png'


def symbol(parent, key, tile):
    node=ET.SubElement(parent,'symbol',id='c024-'+key,viewBox='0 0 48 48')
    # Merge equal horizontal runs across rows; rects stay integer and non-overlapping.
    active={}
    rects=[]
    for y in range(49):
        row=[]
        x=0
        while y<48 and x<48:
            color=tile.image.getpixel((x,y))
            right=x+1
            while right<48 and tile.image.getpixel((right,y))==color:
                right+=1
            if color[3]:
                row.append((x,right-x,'#%02X%02X%02X'%color[:3]))
            x=right
        spans={}
        for run in row:
            spans[run]=active.pop(run,y)
        for (x,width,color),top in active.items():
            rects.append((top,x,width,y-top,color))
        active=spans
    # One path per ink colour avoids thousands of live SVG nodes on the iPad.
    paths={}
    for y,x,w,h,fill in sorted(rects):
        paths.setdefault(fill,[]).append(f'M{x} {y}h{w}v{h}h-{w}z')
    for fill,segments in paths.items():
        ET.SubElement(node,'path',fill=fill,d=''.join(segments))


def front_portrait(child):
    """Use the exact three default game layers in their original order and coordinates."""
    kids = 'kids/sprites.svg'
    layers = [('sprites.svg', 'courier-'+('teal' if child=='son' else 'gold')+'-idle'),
              (kids, 'c017-hair-'+child),
              (kids, 'c017-scarf-son' if child=='son' else 'c017-heart-daughter')]
    image = Image.new('RGBA', (48,48))
    draw = ImageDraw.Draw(image)
    for sheet,key in layers:
        source = ET.parse(ROOT/'cards/assets/postal'/sheet).find(f'.//*[@id="{key}"]')
        for rect in source:
            x,y,w,h = [int(rect.get(attr)) for attr in ('x','y','width','height')]
            draw.rectangle((x,y,x+w-1,y+h-1), fill=rect.get('fill'))
    return image


def sheet_art(sections, font_name):
    width=1792
    margin=48
    cols=9
    stride=188
    row_height=131
    header=120
    stage_height=305
    gallery_top=header+2*stage_height+63
    height=gallery_top+sum(68+row_height*((len(items)+cols-1)//cols) for _,items in sections)+36
    paper='#FAF5E7'
    night='#1D3839'
    art=Image.new('RGB',(width,height),paper)
    draw=ImageDraw.Draw(art)
    font_cache={}
    def label(x,y,msg,size,color=INK,anchor='lm'):
        if size not in font_cache:
            font_cache[size]=ImageFont.truetype(font_name,size)
        draw.text((x,y),msg,font=font_cache[size],fill=color,anchor=anchor)
    tiles={key:t.image for _,items in sections for key,_,t in items}
    tiles['front-son']=front_portrait('son')
    tiles['front-daughter']=front_portrait('daughter')
    def sprite(key,x,y,size,h=None):
        im=tiles[key].resize((size,h or size),Image.Resampling.NEAREST)
        art.paste(im,(x,y),im)
    def box(x,y,w,h,color,edge=None,line=2):
        draw.rectangle((x,y,x+w-1,y+h-1), fill=color,outline=edge,width=line)

    box(0,0,width,header-10,night)
    label(margin,54,'단어 배달부   /   미션에 쓰는 그림',42,paper)
    label(width-margin,49,'C-024     •     48 × 48 픽셀 원화',25,FOAM,'rm')
    label(width-margin,82,'위쪽은 동작 예시, 아래쪽은 프레임별 원화',17,CREAM,'rm')

    posters=[
        ('박쥐 추격', '길을 가로질러 편지를 되찾으면', 'road-watch',
         [('bat-0-1','편지를 물고 날아감'),('bat-0-caught','길목에서 만남'),('sealed-letter','편지를 되찾음')]),
        ('우체통 두더지', '우체통에 배달물이 닿으면', 'road-village',
         [('box-closed','문이 닫혀 있음'),('peek-1','귀가 올라옴'),('peek-3','배달을 받으러 나옴')]),
        ('지붕 점프', '지붕길이 이어지면', 'road-freight',
         [('roof-fx-jump','도약'),('roof-fx-land','지붕에 착지'),('roof-fx-deliver','편지 넣기')]),
        ('피버 편대', '편대가 소포를 건네면', 'fever-sky',
         [('flier-spool','편대가 모임'),('paper-shot','편지 발사'),('hit','도착 신호')]),
    ]
    for i,(title,caption,bg,frames) in enumerate(posters):
        x=margin+i%2*861
        y=header+(i//2)*stage_height
        w,h=835,282
        box(x+4,y+5,w,h,'#B7BAA5')
        box(x,y,w,h,night,INK)
        label(x+16,y+23,title,23,paper)
        label(x+w-14,y+23,caption,19,CREAM,'rm')
        panel_y=y+44
        # Repeat the terrain at the original pixel aspect ratio. The sun/moon is a single landmark.
        scene=Image.new('RGBA',(208,59),tiles[bg].getpixel((0,0)))
        for j in range(5):
            tile=tiles[bg].copy()
            if bg!='fever-sky' and j!=3:
                sky=tile.getpixel((0,0))
                if bg=='road-watch':
                    ImageDraw.Draw(tile).rectangle((27,2,42,15),fill=sky)
                elif bg=='road-village':
                    ImageDraw.Draw(tile).rectangle((30,5,38,14),fill=sky)
            if j%2:
                tile=tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            scene.alpha_composite(tile,(j*48,11))
        art.paste(scene.resize((w-4,235),Image.Resampling.NEAREST),(x+2,panel_y))
        if i==2:
            for j in range(9):
                sprite('roof-tile',x+3+j*92,y+206,92,65)
        for j,(actor,action) in enumerate(frames):
            cx=x+170+240*j
            if i==2:
                for child,offset in [('son',-63),('daughter',0)]:
                    sprite('front-'+child,cx+offset,y+(78 if j==0 else 91),78)
                    sprite(actor,cx+offset,y+(78 if j==0 else 91),78)
            else:
                sprite(actor,cx-55,y+87,110)
            box(cx-106,y+219,212,34,paper)
            label(cx,y+235,action,18,INK,'mm')

    y=gallery_top-24
    label(margin,y,'심벌 원화  /  동작 순서',25)
    label(width-margin,y,'투명 영역은 크림색 바탕으로 표시',16,JADE,'rm')
    y=gallery_top
    for section,items in sections:
        box(margin,y+12,width-2*margin,2,'#9FAE98')
        label(margin,y+40,section,25)
        label(width-margin,y+40,f'{len(items)}장',20,JADE,'rm')
        y+=65
        for i,(key,caption,_) in enumerate(items):
            cx=margin+stride//2+(i%cols)*stride
            top=y+i//cols*row_height
            sprite(key,cx-48,top,96)
            label(cx,top+112,caption,18,INK,'mm')
        y+=row_height*((len(items)+cols-1)//cols)+3
    out=BytesIO()
    art.save(out,'PNG',optimize=True)
    return out.getvalue()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true',help='compare generated SVG and manifest byte-for-byte')
    parser.add_argument('--sheet',action='store_true',help='also generate or compare the review sheet')
    parser.add_argument('--font',default='NotoSansCJK-Regular.ttc',help='Korean review-sheet font (Noto Sans CJK)')
    args=parser.parse_args()
    sections=groups()
    svg=ET.Element('svg',xmlns='http://www.w3.org/2000/svg',attrib={'shape-rendering':'crispEdges'})
    info={}
    for section,items in sections:
        for key,label,tile in items:
            assert key not in info
            symbol(svg,key,tile)
            info[key]={'symbol':'c024-'+key,'group':section,'label':label}
    index={'sheet':'sprites.svg','grid':48,'symbols':info}
    files={ASSETS/'sprites.svg':ET.tostring(svg,encoding='utf-8')+b'\n',
           ASSETS/'manifest.json':(json.dumps(index,ensure_ascii=False,indent=2)+'\n').encode()}
    # The study screen needs just the three badges, not the whole concept gallery.
    badges=ET.Element('svg',svg.attrib)
    badges.extend(node for node in svg if node.get('id').startswith('c024-combo-'))
    files[ASSETS/'badges.svg']=ET.tostring(badges,encoding='utf-8')+b'\n'
    thief=ET.Element('svg',svg.attrib)
    thief.extend(node for node in svg if node.get('id')=='c024-sealed-letter' or node.get('id').startswith('c024-reply-'))
    files[ASSETS/'thief.svg']=ET.tostring(thief,encoding='utf-8')+b'\n'
    events=ET.Element('svg',svg.attrib)
    events.extend(node for node in svg if node.get('id') in {
        'c024-fever-sky','c024-paper-shot','c024-hit','c024-chest-closed','c024-chest-shake','c024-chest-open',
        'c024-loot-star','c024-loot-shield','c024-loot-flame',
        'c024-box-open','c024-star-splash','c024-roof-tile','c024-chimney-bell','c024-chimney-stack',
        'c024-chimney-elbow','c024-roof-fx-jump','c024-roof-fx-land','c024-roof-fx-deliver','c024-smoke',
    })
    files[ASSETS/'events.svg']=ET.tostring(events,encoding='utf-8')+b'\n'
    if args.sheet:
        files[SHEET]=sheet_art(sections,args.font)
    for path,data in files.items():
        if args.check:
            if not path.is_file() or path.read_bytes()!=data:
                raise SystemExit(f'Out of date: {path.relative_to(ROOT)}')
        else:
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(data)
    print(f'{len(info)} symbols; {len(files)} outputs '+('verified' if args.check else 'written'))


if __name__=='__main__':
    main()
