import json
import math
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
PLAN = json.loads((ROOT/'demo/story.json').read_text(encoding='utf8'))
PUBLIC = json.loads((ROOT/'deployments/aevum.json').read_text(encoding='utf8'))
PAPER, WHITE, INK, GREEN = '#f7f3ea', '#fffefa', '#172018', '#0b4032'
LIME, BRAND, CORAL, MINT = '#ddf05a', '#e1f478', '#f06449', '#e3ecdd'
MUTED, RULE = '#57675e', '#ced5c8'
FULL = (1920,1080)


@lru_cache(180)
def font(size, weight):
    face = ImageFont.truetype(str(ROOT/'public/fonts/HostGrotesk-variable.ttf'),size)
    axes = face.get_variation_axes()
    face.set_variation_by_axes([weight if axis['name']==b'Weight' else axis['default'] for axis in axes]); return face


@lru_cache(1700)
def glyph(text,size,colour,weight):
    face=font(size,weight);letters=text.replace('₦','N');box=face.getbbox(letters,anchor='lt');width=max(1,box[2]-min(0,box[0])+3);height=max(1,box[3]-min(0,box[1])+4)
    image=Image.new('RGBA',(width,height));draw=ImageDraw.Draw(image);draw.text((max(0,-box[0])+1,max(0,-box[1])+1),letters,font=face,anchor='lt',fill=colour)
    for index,char in enumerate(text):
        if char=='₦':
            origin=face.getlength(letters[:index]);advance=face.getlength('N');cap=face.getbbox('N',anchor='lt')[3]
            for level in (.4,.61):draw.line((round(origin),round(cap*level),round(origin+advance),round(cap*level)),fill=colour,width=max(1,round(size*.053)))
    return image


def text(canvas,left,top,value,size=24,colour=INK,weight=550):
    image=glyph(str(value),size,colour,weight); canvas.paste(image,(round(left),round(top)),image)


def spring(time,omega=6.5):
    if time<=0: return 0.
    phase=omega*time; return 1-(1+phase)*math.exp(-phase)


def lerp(start,end,value): return round(start+(end-start)*value)


@lru_cache(64)
def wrap(value,size,max_width,weight):
    lines=[]; line=''
    for word in value.split():
        nxt=(line+' '+word).strip()
        if line and font(size,weight).getlength(nxt)>max_width: lines.append(line); line=word
        else: line=nxt
    if line: lines.append(line)
    return lines


def tag(canvas,left,top,label,fill,fg):
    width=round(font(18,650).getlength(label))+32
    ImageDraw.Draw(canvas).rounded_rectangle((left,top,left+width,top+38),19,fill=fill);text(canvas,left+15,top+10,label,18,fg,650)


def logo(canvas,left,top,light):
    draw=ImageDraw.Draw(canvas);fill=BRAND if light else GREEN;fg=GREEN if light else BRAND
    draw.rounded_rectangle((left,top,left+52,top+52),13,fill=fill)
    for points in ([(8,10),(15,10),(15,20),(25,10),(34,10),(15,29),(15,31),(8,31)],[(21,24),(26,19),(34,31),(23,31),(19,26)]):
        draw.polygon([(left+offset_x*1.3,top+offset_y*1.3) for offset_x,offset_y in points],fill=fg)
    text(canvas,left+66,top+5,'Kova',45,WHITE if light else GREEN,720)


def dashed(draw,left,right,top,fill=RULE):
    for pos in range(int(left),int(right),16): draw.line((pos,top,min(pos+7,right),top),fill=fill,width=2)


def short(value): return value[:10]+'…'+value[-7:]


def problem(time):
    canvas=Image.new('RGB',(940,712),'#e7eed6');draw=ImageDraw.Draw(canvas)
    draw.line((48,58,892,58),fill='#bdc9af',width=2);text(canvas,48,25,'COUNTER STUDY  /  ILLUSTRATION',16,MUTED,640)
    for index in range(9):
        pos=609+index*42;draw.line((pos,45,pos,53),fill='#93a282',width=2)
    lift=round(85*(1-spring(time+.05,3.7)));left,top,right=100,97+lift,844
    draw.rounded_rectangle((left+8,top+10,right+8,top+543),19,fill='#c8d4ba');draw.rounded_rectangle((left,top,right,top+537),19,fill=WHITE)
    for index in range(37):
        point=left+10+index*20;draw.polygon([(point,top+533),(point+10,top+544),(point+20,top+533)],fill=WHITE)
    text(canvas,left+42,top+35,'LOOM & HEM',24,GREEN,750);text(canvas,left+42,top+99,'School uniform',49,INK,650);text(canvas,left+42,top+165,'₦15,000',71,GREEN,740)
    dashed(draw,left+42,right-42,top+266)
    for index,(label,state,colour) in enumerate([('Customer screenshot','Received',GREEN),('Payment received?','Not confirmed', '#a73d29')]):
        reveal=spring(time-(1.7+index*2.8),5); row=top+302+index*82
        if reveal>.004:
            shift=round((1-reveal)*45);draw.ellipse((left+42+shift,row+6,left+55+shift,row+19),fill=LIME if index==0 else CORAL);text(canvas,left+72+shift,row,label,26,MUTED,500)
            if reveal>.18: tag(canvas,right-220+shift,row-4,state,'#e7efdd' if index==0 else '#f8e0d6',colour)
    rail=round(702*spring(time-5.4,1.4));draw.line((left+20,top+476,left+20+rail,top+476),fill='#d1d8cb',width=3)
    if time>6.6: text(canvas,left+43,top+492,'An image is not a settlement record.',19,MUTED,500)
    return canvas


def architecture(time):
    canvas=Image.new('RGB',(940,712),GREEN);draw=ImageDraw.Draw(canvas)
    text(canvas,42,32,'DEPLOYMENT RECORD',17,BRAND,670);text(canvas,42,77,'QDay Aevum',53,WHITE,670);tag(canvas,653,80,'CHAIN  44005','#245641',BRAND)
    draw.line((42,165,893,165),fill='#608269',width=2)
    for index,(title,role,desc) in enumerate([('KovaRegistry','registry','Business handle → approved payout wallet'),('KovaCheckout','checkout','Signed bill → merchant proceeds + fee')]):
        reveal=spring(time-(.48+index*3.2),4.1); ypos=194+index*166+round(52*(1-reveal));xpos=109+round(52*(1-reveal))
        if reveal>.005:
            draw.rounded_rectangle((xpos,ypos,893,ypos+136),19,fill='#174e3c',outline='#50765e',width=2)
            text(canvas,xpos+25,ypos+18,title,35,WHITE,660);text(canvas,xpos+25,ypos+67,desc,24,'#d7e5d4',500)
            record=PUBLIC['transactions'][role];text(canvas,xpos+25,ypos+105,short(PUBLIC[role])+'   /   Block '+f"{record['block']:,}",17,BRAND,570)
            draw.ellipse((54,ypos+51,82,ypos+79),fill=BRAND,outline='#8ab683',width=3)
    if time>2.1:
        end=259+round(165*spring(time-2.1,1.9));draw.line((68,259,68,end),fill=BRAND,width=3);dot=min(end,259+round(((time-2.1)%2.9)/2.9*165));draw.ellipse((62,dot-6,74,dot+6),fill=WHITE)
    if time>6.9:
        tag(canvas,110,555,'CREATION TRANSACTIONS VERIFIED',BRAND,GREEN);text(canvas,110,620,'Deployment ≠ a public customer payment.',23,'#d7e5d4',500)
    return canvas


def stack(time,receipt):
    canvas=Image.new('RGB',(940,712),'#e4efcd');draw=ImageDraw.Draw(canvas);text(canvas,45,35,'BUILD NOTES  /  FROM THIS RUN',18,GREEN,670)
    text(canvas,44,78,'From screen to seal.',48,GREEN,690)
    rows=[('Interface','Next.js  /  React  /  TypeScript'),('Chain client','viem  /  EVM'),('Settlement','Solidity  /  PaymentReceived'),('Receipt','SHA-256  /  ML-DSA-65')]
    for index,(label,value) in enumerate(rows):
        reveal=spring(time-.15-index*.67,5);top=169+index*83;start=47+round((1-reveal)*67)
        if reveal>.006:
            draw.line((start,top,882,top),fill='#aebfa1',width=2);text(canvas,start,top+24,label,23,MUTED,540);text(canvas,297+round((1-reveal)*32),top+20,value,30,GREEN,650)
    if time>3.6:
        top=533+round(49*(1-spring(time-3.6,4.2)));draw.rounded_rectangle((45,top,893,top+126),20,fill=GREEN)
        text(canvas,72,top+23,'SIGNED LOCAL SALE',16,BRAND,680);text(canvas,72,top+55,short(receipt['txHash']),32,WHITE,600);text(canvas,497,top+63,'demo/proof/receipt.json',23,BRAND,560)
    return canvas


TAGS={'problem':'ORDER AT PICKUP','solution':'REAL APP  /  TEST FUNDS','profile':'BUSINESS HANDLE','quote':'NAIRA → tUSD8','share':'QR = PAYMENT LINK','buyer':'EIP-3009 AUTHORIZATION','settle':'BUYER GAS  /  ZERO','receipt':'TAMPER-EVIDENT RECEIPT','chain':'PUBLIC CONTRACTS','stack':'REPRODUCIBLE PROOF'}
GRAPHICS={'problem','chain','stack'}


def bounds(identity):
    if identity=='problem': return (868,153,936,761)
    if identity in ('chain','stack'): return (827,144,977,784)
    return (805,130,1010,842)


def camera(identity,actor,progress,screen,dimensions):
    targets={'solution':(.51,.48,1.12),'profile':(.56,.46,1.22),'quote':(.64,.48,1.25),'share':(.65,.51,1.24),'buyer':(.51,.53,1.27),'settle':(.66,.40,1.38) if actor=='shop' else (.51,.50,1.19),'receipt':(.50,.54,1.27)}
    focus_x,focus_y,peak=targets[identity];distance=(1-math.cos(min(1,progress)*math.pi))*.5;zoom=1.035+(peak-1.035)*distance
    width=screen.width/zoom;height=screen.height/zoom;left=max(0,min(screen.width-width,screen.width*focus_x-width/2));top=max(0,min(screen.height-height,screen.height*focus_y-height/2))
    return screen.resize(dimensions,Image.Resampling.BILINEAR,box=(left,top,left+width,top+height))


def compose(scene,previous,elapsed,total,screen,actor,caption,receipt):
    identity=scene['id']; dark=identity in ('problem','chain'); bg=GREEN if dark else PAPER
    frame=Image.new('RGB',FULL,bg);draw=ImageDraw.Draw(frame);fg=WHITE if dark else INK;soft='#cad9c7' if dark else MUTED
    line='#547561' if dark else RULE; accent=BRAND if dark else GREEN
    logo(frame,88,45,dark);text(frame,272,62,'/   PRODUCT FILM',19,soft,560)
    mode='PUBLIC AEVUM DEPLOYMENTS' if identity=='chain' else 'SYSTEM NOTES  /  RECORDED LOCAL SALE' if identity=='stack' else 'LIVE APP  /  LOCAL ANVIL  /  TEST FUNDS' if identity!='problem' else 'THE CHECKOUT PROBLEM'
    text(frame,1812-round(font(19,650).getlength(mode)),61,mode,19,accent,650);draw.line((88,113,1830,113),fill=line,width=2)
    reveal=spring(elapsed+.05,6.6);text(frame,92+round((1-reveal)*32),247,scene['section'].upper(),20,accent,660)
    size=92 if max(map(len,scene['title']))<14 else 80
    for index,value in enumerate(scene['title']):
        progress=spring(elapsed+.10-index*.14,6.6);text(frame,85+round((1-progress)*56),310+index*100+round((1-progress)*18),value,size,fg,700)
    for index,value in enumerate(wrap(scene['detail'],31,630,490)):text(frame,92,554+index*42,value,31,soft,490)
    strip=round(123*spring(elapsed-.18,4));draw.line((93,689,93+strip,689),fill=accent,width=4)
    text(frame,92,718,TAGS[identity],18,accent,680)
    if identity in ('buyer','settle') and elapsed>3.1:
        value=receipt['net']+' tUSD8 to the shop' if identity=='settle' else receipt['amount']+' tUSD8 authorized'
        text(frame,92+round(22*(1-spring(elapsed-3.1))),790,value,28,GREEN,630)
    if identity=='stack' and elapsed>5: text(frame,92,801,'github.com/eminentcodes/kova',25,GREEN,580)
    rect=[lerp(first,last,reveal) for first,last in zip(bounds(previous['id']),bounds(identity))];left,top,width,height=rect
    radius=lerp(40 if previous['id'] in GRAPHICS else 22,40 if identity in GRAPHICS else 22,reveal)
    inner=Image.new('RGB',(width,height),WHITE if identity not in GRAPHICS else ('#245641' if identity=='chain' else '#e7eed6'))
    if identity in GRAPHICS:
        art=problem(elapsed) if identity=='problem' else architecture(elapsed) if identity=='chain' else stack(elapsed,receipt)
        inner=art.resize((width,height),Image.Resampling.BILINEAR)
    elif screen is not None:
        prefix='MERCHANT VIEW' if actor=='shop' else 'BUYER VIEW';text(inner,28,13,prefix,17,GREEN,680);text(inner,width-221,13,'DISPOSABLE WALLET',15,MUTED,600);ImageDraw.Draw(inner).line((0,43,width,43),fill=RULE,width=2)
        scale=min((width-12)/screen.width,(height-49)/screen.height);dimensions=(round(screen.width*scale),round(screen.height*scale));image=camera(identity,actor,elapsed/(scene['end']-scene['start']),screen,dimensions)
        inner.paste(image,((width-image.width)//2,46+(height-47-image.height)//2))
    mask=rounded(width,height,radius);draw.rounded_rectangle((left+5,top+8,left+width+5,top+height+8),radius,fill='#244b39' if dark else '#dbe0cf');frame.paste(inner,(left,top),mask)
    draw.rounded_rectangle((left,top,left+width-1,top+height-1),radius,outline=line,width=2)
    draw.line((88,996,1830,996),fill=line,width=2);draw.line((88,996,88+round(1742*total/PLAN['duration']),996),fill=BRAND if dark else GREEN,width=3)
    if caption: text(frame,92,1021,caption,26,fg,520)
    stamp=f'{int(total)//60}:{int(total)%60:02d}   /   2:00';text(frame,1650,1024,stamp,22,soft,570)
    return frame


@lru_cache(24)
def rounded(width,height,radius):
    mask=Image.new('L',(width,height));ImageDraw.Draw(mask).rounded_rectangle((0,0,width-1,height-1),radius,fill=255);return mask
