import math
from functools import lru_cache

from PIL import Image, ImageDraw

from art import BRAND, CORAL, FULL, GREEN, INK, LIME, MUTED, PAPER, PUBLIC, WHITE, font, logo, rounded, short, text


SOFT='#d2dfca'; RULE='#cad2c5'; DARK_RULE='#456958'; RUBY='#9b392a'; PALE='#e5ecd9'


def ease(value):
    value=max(0.,min(1.,value));return value*value*(3-2*value)


def settle(seconds,rate=6.2):
    seconds=max(0.,seconds);return 1-(1+rate*seconds)*math.exp(-rate*seconds)


def blend(first,last,phase):return round(first+(last-first)*phase)


@lru_cache(500)
def measure(value,size,weight):return font(size,weight).getlength(value.replace('₦','N'))


def right(canvas,edge,top,value,size,colour,weight):text(canvas,edge-measure(value,size,weight),top,value,size,colour,weight)


def center(canvas,mid,top,value,size,colour,weight):text(canvas,mid-measure(value,size,weight)/2,top,value,size,colour,weight)


def pill(canvas,left,top,value,fill,ink,size=19):
    width=round(measure(value,size,640))+40;height=size+24
    ImageDraw.Draw(canvas).rounded_rectangle((left,top,left+width,top+height),height//2,fill=fill)
    text(canvas,left+19,top+12,value,size,ink,640)


def seam(draw,start,end,top,colour,span=16):
    for left in range(round(start),round(end),span):draw.line((left,top,min(left+span*.45,end),top),fill=colour,width=2)


def thread(draw,points,progress,colour,width=4):
    lengths=[math.dist(first,second) for first,second in zip(points,points[1:])];remaining=sum(lengths)*max(0,min(1,progress))
    for start,end,distance in zip(points,points[1:],lengths):
        if remaining<=0:break
        fraction=min(1,remaining/max(distance,.001));tip=(blend(start[0],end[0],fraction),blend(start[1],end[1],fraction));draw.line([start,tip],fill=colour,width=width);remaining-=distance


@lru_cache(1)
def garment():
    cloth=Image.new('RGBA',(810,677));draw=ImageDraw.Draw(cloth);outline=[(255,81),(315,55),(401,91),(485,55),(550,83),(619,115),(770,241),(695,342),(617,288),(626,578),(568,608),(245,608),(183,579),(187,289),(108,342),(34,243),(179,113)]
    draw.polygon([(left+10,top+15) for left,top in outline],fill='#a0b399');draw.polygon(outline,fill='#faf8eb',outline=GREEN,width=4)
    draw.polygon([(179,113),(251,85),(213,233),(186,290),(108,342),(34,243)],fill='#e4ead9',outline=GREEN,width=3)
    draw.polygon([(549,85),(619,115),(770,241),(695,342),(617,288),(590,232)],fill='#e1e7d4',outline=GREEN,width=3)
    draw.polygon([(315,55),(400,91),(367,184),(305,117)],fill='#c4d6b6',outline=GREEN,width=4)
    draw.polygon([(485,55),(400,91),(433,184),(498,118)],fill='#dce8cc',outline=GREEN,width=4)
    draw.polygon([(390,121),(409,123),(409,604),(390,604)],fill='#e5e9d9',outline='#91a38b',width=2)
    for vertical in (207,287,367,447,527):draw.ellipse((395,vertical,404,vertical+9),fill=GREEN)
    draw.polygon([(470,248),(561,248),(558,321),(513,347),(472,323)],fill='#edf0e0',outline=GREEN,width=3)
    draw.line((474,260,558,260),fill='#80957b',width=2);draw.line((183,571,247,595,568,595,625,569),fill='#8ca384',width=2)
    for position in range(254,562,14):draw.line((position,585,position+6,585),fill='#99aa8a',width=2)
    return cloth


def header(canvas,label,dark=False):
    logo(canvas,85,44,dark);rule=DARK_RULE if dark else RULE;fg=SOFT if dark else MUTED
    draw=ImageDraw.Draw(canvas);draw.line((86,116,1834,116),fill=rule,width=2);right(canvas,1833,65,label,19,fg,650)


def counter(canvas,time,marks):
    draw=ImageDraw.Draw(canvas);header(canvas,'AT THE COUNTER   /   ILLUSTRATED EXAMPLE')
    photo=settle(time-marks['screenshot'],3.8); question=settle(time-marks['question'],5); opening=settle(time+.1,3.3)
    left=round(86+26*(1-opening));top=160;draw.rounded_rectangle((left,top,1052,922),40,fill=PALE)
    for position in range(left+31,1021,32):draw.line((position,top+18,position,top+(30 if (position-left-31)%96==0 else 24)),fill='#93a58b',width=2)
    text(canvas,left+43,197,'LOOM & HEM    /    CUTTING TABLE',16,MUTED,640)
    shirt=garment();offset=round(38*(1-opening)-32*photo);canvas.paste(shirt,(left+65+offset,236-round(15*photo)),shirt)
    thread(draw,[(715,518),(755,481),(792,476),(823,496),(827,531),(801,561),(782,591),(792,616),(949,654)],settle(time-2.5,1),GREEN,3)
    text(canvas,left+43,860,'School uniform  /  ready for pickup',24,GREEN,560)
    text(canvas,1120,204,'A FAMILY ORDER   /   LAGOS',18,MUTED,650)
    text(canvas,1114,268,'Ready for',86,GREEN,680);text(canvas,1114,361,'pickup.',100,GREEN,710)
    seam(draw,1120,1770,516,RULE);text(canvas,1120,540,'At the counter',23,MUTED,510);right(canvas,1770,537,'The aunt',29,GREEN,630)
    if time>2.5:text(canvas,1120,603,'Paying from work',23,MUTED,510);right(canvas,1770,600,'The parent',29,GREEN,630)
    if photo>.002:
        pos=round(679+(1-photo)*92);draw.rounded_rectangle((1088,pos,1802,pos+205),25,fill=GREEN);text(canvas,1120,pos+27,'SCREENSHOT IN THE CHAT',17,BRAND,670)
        text(canvas,1115,pos+68,'₦15,000',69,WHITE,700)
        if question>.018:text(canvas,1120+round((1-question)*35),pos+156,'Has the shop been paid?',27,BRAND,600)


def field_note(canvas,time,marks):
    draw=ImageDraw.Draw(canvas);header(canvas,'FIELD NOTE   /   MILE 12, LAGOS'); local=time-marks['reported']; enter=settle(local+.1)
    text(canvas,100+round(28*(1-enter)),174,'A transfer alert. No deposit.',65,GREEN,640)
    text(canvas,104,263,'A separate, reported case  /  Chineye Okoro, shopkeeper',25,MUTED,505)
    draw.rounded_rectangle((101,342,1819,895),34,fill='#edeadd');seam(draw,153,1769,711,'#c3c7b9')
    amount=settle(time-marks['lossAmount']+.28,4);left=150+round((1-amount)*52)
    text(canvas,155,392,'VALUE OF GOODS HANDED OVER',18,MUTED,680)
    if amount>.003:text(canvas,left,452,'₦57,000',143,INK,700)
    if time>marks['alert']-.1:
        phase=settle(time-marks['alert']+.1);pill(canvas,1140+round((1-phase)*49),439,'Credit alert received',WHITE,GREEN,26)
    if time>marks['noDeposit']-.12:
        phase=settle(time-marks['noDeposit']+.12);pill(canvas,1140+round((1-phase)*49),529,'No matching deposit','#efd2c8',RUBY,26)
        thread(draw,[(1092,455),(1076,455),(1076,550),(1098,550)],phase,'#ad6e5d',3)
    if time>=marks['profit']-.25:
        phase=settle(time-marks['profit']+.25);text(canvas,155+round((1-phase)*28),755,'Almost a week’s profit.',45,GREEN,650)
    text(canvas,155,839,'Reported by PUNCH  /  false bank transfer alert',18,MUTED,520)
    if time>=marks['guidance']-.1:
        phase=settle(time-marks['guidance']+.1);text(canvas,1043+round((1-phase)*35),790,'Check your own balance.',34,GREEN,630);text(canvas,1045,845,'Kuda’s guidance to sellers',18,MUTED,520)


def finder(draw,left,top,size,colour):
    for offset_x,offset_y in ((0,0),(size*.58,0),(0,size*.58)):
        edge=round(size*.35);corner_x=round(left+offset_x);corner_y=round(top+offset_y)
        draw.rounded_rectangle((corner_x,corner_y,corner_x+edge,corner_y+edge),4,outline=colour,width=max(2,size//30));draw.rectangle((corner_x+edge*.34,corner_y+edge*.34,corner_x+edge*.68,corner_y+edge*.68),fill=colour)


def friction(canvas,time,marks):
    draw=ImageDraw.Draw(canvas);header(canvas,'PAYMENT MECHANICS   /   ILLUSTRATED TEST WALLET',True)
    switch=settle(time-marks['swap']+.16,5);enter=settle(time-marks['friction']+.15,5)
    text(canvas,105,175,'Even when the money is there.',73,WHITE,675)
    text(canvas,109,280,'What has to be true before a shop can accept a digital dollar?',30,SOFT,490)
    center_y=564;left=109;right_edge=1812
    draw.rounded_rectangle((left,389,right_edge,854),36,fill='#164c3a',outline='#4b7056',width=2)
    divider=blend(921,807,switch);draw.line((divider,435,divider,802),fill='#62846b',width=2)
    if switch<.97:
        shift=round(-90*switch+35*(1-enter));text(canvas,167+shift,451,'PARENT’S WALLET',19,BRAND,650);text(canvas,161+shift,518,'50 tUSD8',77,WHITE,690);text(canvas,167+shift,660,'Enough for a 10 tUSD8 bill.',28,SOFT,510)
        if time>marks['gas']-.55:
            phase=settle(time-marks['gas']+.55,4);text(canvas,997+round((1-phase)*32),451,'NETWORK FEE',19,BRAND,650);text(canvas,992,518,'0 tQDAY',77,WHITE,690);pill(canvas,998,653,'Ordinary transfer cannot be sent','#653e33','#ffe7db',21)
    if switch>.12:
        entry=settle(time-marks['swap'],5);draw.rounded_rectangle((left+6,396,right_edge-6,846),32,fill='#164c3a');finder(draw,183+round((1-entry)*50),470,188,BRAND)
        text(canvas,437,468,'A scanned code',42,WHITE,630);text(canvas,439,535,'is not a shop identity.',31,SOFT,500)
        thread(draw,[(767,center_y),(859,center_y),(901,center_y+44),(995,center_y+44)],entry,BRAND,4)
        if entry>.5:text(canvas,1045,466,'Who gets paid?',56,WHITE,670);text(canvas,1047,552,'The address might not belong',27,SOFT,510);text(canvas,1047,597,'to the shop at this counter.',27,SOFT,510)
        text(canvas,185,755,'Check the business, not just the sticker.',30,BRAND,600)


def diagram(canvas,time,marks,receipt):
    draw=ImageDraw.Draw(canvas);header(canvas,'ENGINEERING   /   PUBLIC AEVUM DEPLOYMENT',True)
    text(canvas,102,170,'Where “paid” comes from.',72,WHITE,675);text(canvas,107,270,'Solidity on QDay Aevum    /    Chain 44005',28,SOFT,530)
    first_node=marks['contracts']-.38
    if time<first_node:
        retreat=ease((time-first_node+.34)/.34);shift=round(24*retreat)
        text(canvas,114,477-shift,'A confirmed order',61,BRAND,620);text(canvas,116,560-shift,'starts with a settlement event.',43,SOFT,500)
        if retreat:
            area=(107,440,1000,635);patch=canvas.crop(area);canvas.paste(Image.blend(patch,Image.new('RGB',patch.size,GREEN),retreat),area[:2])
    for index,(title,role,trigger,operation) in enumerate([('KovaRegistry','registry',first_node,'Checks the shop’s payout wallet.'),('KovaCheckout','checkout',marks['checkoutContract']-1.7,'Settles the bill and emits the sale event.')]):
        phase=settle(time-trigger,5);left=107+index*890+round(52*(1-phase));top=392+round((1-phase)*35)
        if phase>.004:
            draw.rounded_rectangle((left,top,left+779,top+300),30,fill='#184f3e',outline='#628068',width=2)
            text(canvas,left+35,top+33,'PUBLIC CONTRACT',17,BRAND,660);text(canvas,left+32,top+84,title,57,WHITE,660);text(canvas,left+36,top+180,operation,26,SOFT,520)
            seam(draw,left+36,left+737,top+229,'#587862');text(canvas,left+36,top+252,short(PUBLIC[role])+'   /   Block '+f"{PUBLIC['transactions'][role]['block']:,}",20,BRAND,590)
    bridge=settle(time-marks['checkoutContract']+1.9,5);thread(draw,[(885,535),(999,535)],bridge,BRAND,4)
    if bridge>.25:
        front=886+round(108*((time-marks['contracts'])%2.4)/2.4);draw.ellipse((front-5,530,front+5,540),fill=WHITE)
    text(canvas,109,792,'SCREENS',17,BRAND,640);text(canvas,109,831,'Next.js  /  React',27,WHITE,590)
    text(canvas,643,792,'CHAIN CLIENT',17,BRAND,640);text(canvas,643,831,'TypeScript  /  viem',27,WHITE,590)
    if time>=marks['local']-.4:
        text(canvas,1174,792,'FILMED PAYMENT',17,BRAND,640);text(canvas,1174,831,'Local Anvil  /  block '+str(receipt['blockNumber']),27,WHITE,590)


LOOKS={
    'landing':('One bill, made by the shop.','merchant',.53,.52,.98), 'profile':('A shop name tied to a wallet.','merchant',.60,.38,.88),
    'amount':('The tailor names the price.','merchant',.64,.47,.78),'quote':('The tailor names the price.','merchant',.65,.45,.82),
    'share':('One bill, near or far.','merchant',.65,.54,.96),'buyer':('The parent checks the payee.','buyer',.50,.42,.88),
    'wallet':('Sign for this bill only.','buyer',.50,.50,.94),'authorize':('Sign for this bill only.','buyer',.50,.53,.91),
    'waiting':('Back at the counter.','merchant',.65,.45,.96),'paid':('Bill paid.','merchant',.65,.35,.78),
    'receipt':('One order, one receipt.','merchant',.50,.45,.90),'tamper':('Change the amount on a copy.','merchant',.50,.50,.92),
    'rejected':('The seal no longer matches.','merchant',.50,.58,.82),'restored':('The original still verifies.','merchant',.50,.49,.90)}


def screen_canvas(canvas,time,local,shot,screen,receipt,phase):
    title,role,focus_x,focus_y,fraction=LOOKS[shot];draw=ImageDraw.Draw(canvas);header(canvas,'RECORDED APP   /   LOCAL ANVIL   /   TEST FUNDS')
    reveal=settle(local+.15,7);text(canvas,102+round((1-reveal)*12),145,title,52,GREEN,680)
    right(canvas,1816,172,'LOOM & HEM    /    '+role.upper()+' VIEW',19,MUTED,630)
    top=232;bottom=905;left=154;right_edge=1766
    if role=='buyer' or shot in ('receipt','tamper','rejected','restored'):left=243;right_edge=1677
    if shot=='share':left=366;right_edge=1554
    if shot in ('wallet','authorize','tamper','rejected'):left=327;right_edge=1593
    draw.rounded_rectangle((left+4,top+7,right_edge+4,bottom+7),26,fill='#d4dbca');draw.rounded_rectangle((left,top,right_edge,bottom),26,fill=WHITE,outline=RULE,width=2)
    view_width=right_edge-left-8;view_height=bottom-top-8
    if screen:
        aspect=view_width/view_height;zoom=.99+.055*ease(phase);crop_width=min(screen.width,screen.height*aspect)*fraction/zoom;crop_height=crop_width/aspect
        if shot=='share':focus_y+=.075*phase
        if shot=='buyer':focus_y+=.08*phase
        if shot=='landing':focus_y+=.02*phase
        pos_x=max(0,min(screen.width-crop_width,screen.width*focus_x-crop_width/2));pos_y=max(0,min(screen.height-crop_height,screen.height*focus_y-crop_height/2))
        art=screen.resize((view_width,view_height),Image.Resampling.BICUBIC,box=(pos_x,pos_y,pos_x+crop_width,pos_y+crop_height));canvas.paste(art,(left+4,top+4),rounded(view_width,view_height,22))
    if shot=='paid':pill(canvas,107,842,'CONFIRMED ON THE SHOP’S SCREEN',BRAND,GREEN,20)
    if shot in ('receipt','tamper','rejected','restored'):pill(canvas,109,842,'ML-DSA-65   /   RECEIPT SEAL',GREEN,BRAND,18)
    if shot in ('wallet','authorize'):pill(canvas,right_edge-259,841,'LOCAL DEMO SIGNER',GREEN,BRAND,18)


def closing(canvas,time,marks,receipt):
    draw=ImageDraw.Draw(canvas);header(canvas,'LOOM & HEM   /   END OF DAY');enter=settle(time-marks['closing']+.10,4)
    text(canvas,103,226,'The uniform',94,GREEN,685);text(canvas,103,329,'goes home.',94,GREEN,685)
    if time>marks['original']-.20:
        phase=settle(time-marks['original']+.20,4);text(canvas,105+round(30*(1-phase)),509,'The receipt stays.',65,GREEN,580)
    left=1058+round((1-enter)*92);top=168+round((1-enter)*38);right_edge=1805
    draw.rounded_rectangle((left+5,top+8,right_edge+5,900),29,fill='#cdd6c4');draw.rounded_rectangle((left,top,right_edge,891),28,fill=WHITE,outline=RULE,width=2)
    for position in range(left+15,right_edge-8,24):draw.polygon([(position,884),(position+8,897),(position+17,884)],fill=WHITE)
    text(canvas,left+49,top+47,'LOOM & HEM',33,GREEN,680);text(canvas,left+50,top+104,'RECEIPT   /   RECORDED LOCAL SALE',17,MUTED,640)
    seam(draw,left+49,right_edge-48,top+162,RULE);text(canvas,left+48,top+209,'₦15,000',86,GREEN,710);text(canvas,left+52,top+318,'Bill for one school uniform  /  story illustration',18,MUTED,500)
    for index,(label,value) in enumerate([('Buyer paid',receipt['amount']),('Merchant fee',receipt['fee']),('Shop received',receipt['net'])]):
        baseline=top+397+index*62;text(canvas,left+49,baseline,label,26,MUTED,490);right(canvas,right_edge-46,baseline,value+' tUSD8',24,GREEN,660)
    seam(draw,left+48,right_edge-47,top+599,RULE);text(canvas,left+49,top+629,'ORDER   '+short(receipt['orderId']),20,GREEN,620)
    if time>marks['original']+1.1:pill(canvas,109,757,'SIGNED RECEIPT  /  VERIFIED',GREEN,BRAND,20)
    if time>marks['original']+2.25:text(canvas,110,836,'Check this order: demo/proof/receipt.json',23,MUTED,550)


def frame(kind,shot,start,finish,time,screen,marks,receipt,caption):
    dark=kind in ('friction','chain');canvas=Image.new('RGB',FULL,GREEN if dark else PAPER)
    if kind=='counter':counter(canvas,time,marks)
    elif kind=='reported':field_note(canvas,time,marks)
    elif kind=='friction':friction(canvas,time,marks)
    elif kind=='chain':diagram(canvas,time,marks,receipt)
    elif kind=='closing':closing(canvas,time,marks,receipt)
    else:screen_canvas(canvas,time,time-start,shot,screen,receipt,min(1,max(0,(time-start)/(finish-start))))
    draw=ImageDraw.Draw(canvas);rule=DARK_RULE if dark else RULE;draw.line((86,950,1834,950),fill=rule,width=2);draw.line((86,950,86+round(1748*time/120),950),fill=BRAND if dark else GREEN,width=3)
    if caption:center(canvas,960,984,caption,33,WHITE if dark else INK,535)
    return canvas
