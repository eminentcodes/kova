import argparse
import hashlib
import io
import itertools
import json
import os
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw

from art import BRAND, FULL, GREEN, PAPER, text
from director_art import ease, frame
from read_through import DURATION, FPS, ROOT, WORK, at
from render import rgb_stream, still


RAW=ROOT/'.cache/demo'; EXPORT=ROOT/'demo'; MASTER=EXPORT/'kova-voice-first.mp4'
PHRASES={'screenshot':'A screenshot arrives','question':'Has the tailor','reported':'A Lagos shopkeeper','lossAmount':'fifty-seven thousand','alert':'a credit alert','noDeposit':'Her bank found','profit':'almost her whole profit','guidance':'Kuda tells sellers','friction':'Digital dollars','gas':'no second token','swap':'And if someone’s','enter':'That’s why we built','profile':'The tailor at Loom','amount':'enters the naira price','share':'Mum opens a WhatsApp link','payee':'She checks the verified','sign':'then signs','relayer':'A funded relayer','cashier':'Look at the tailor’s screen','paid':'Bill paid','home':'The uniform can go home','chain':'That message comes','contracts':'We deployed two','registry':'One checks the shop’s','checkoutContract':'the other settles','local':'We filmed this','receipt':'Our Next.js service','tamper':'Change the amount','reject':'the signature fails','closing':'At closing time','original':'the original'}


def load_json(path):return json.loads(path.read_text(encoding='utf8'))


def storyboard():
    words=load_json(WORK/'words.json');marks={key:at(words,phrase) for key,phrase in PHRASES.items()};cues=load_json(WORK/'captions.json');receipt=load_json(RAW/'proof/receipt.json')['receipt']
    assert receipt==load_json(EXPORT/'proof/receipt.json')['receipt'],'Record, check and pin the matching local run first.'
    capture=load_json(RAW/'capture.json');spans={};durations={}
    for part in capture['parts']:
        actor=part['actor']
        if actor not in durations:durations[actor]=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(RAW/'raw'/(actor+'.webm'))]))
        spans[part['id'],actor]=(durations[actor]-part['beforeEnd'],durations[actor]-part['afterEnd'])
    def clip(name,actor,lower,upper):
        left,right=spans[name,actor];return (actor,max(0,left+(right-left)*lower),min(durations[actor]-.04,left+(right-left)*upper))
    beats=[('counter','counter',0,None,'none'),('reported','reported',marks['reported']-.22,None,'paper'),('friction','friction',marks['friction']-.24,None,'ink'),
        ('app','landing',marks['enter']-.22,clip('solution','shop',.015,.92),'aperture'),('app','profile',marks['profile']-.13,clip('profile','shop',.945,1),'match'),
        ('app','amount',marks['amount']-.08,clip('quote','shop',.12,.42),'match'),('app','quote',marks['share']-1.24,clip('quote','shop',.955,1.02),'match'),
        ('app','share',marks['share']-.13,clip('share','shop',.15,.99),'match'),('app','buyer',marks['payee']-.85,clip('buyer','buyer',.02,.48),'handoff'),
        ('app','wallet',marks['sign']-.23,clip('buyer','buyer',.63,.99),'match'),('app','authorize',marks['relayer']-.20,clip('settle','buyer',.06,.99),'none'),
        ('app','waiting',marks['cashier']-.25,clip('settle','shop',.12,.54),'handoff'),('app','paid',marks['paid'],clip('settle','shop',.76,1),'none'),
        ('chain','chain',marks['chain']-.20,None,'ink'),('app','receipt',marks['receipt']-.20,clip('receipt','shop',.17,.40),'aperture'),
        ('app','tamper',marks['tamper']-.13,clip('receipt','shop',.39,.54),'none'),('app','rejected',marks['reject'],clip('receipt','shop',.54,.65),'none'),
        ('app','restored',marks['closing']-.12,clip('receipt','shop',.89,1.07),'none'),('closing','closing',marks['original']-.16,None,'paper')]
    result=[]
    for index,(kind,shot,start,source,transition) in enumerate(beats):
        first=round(start*FPS);last=round(beats[index+1][2]*FPS) if index+1<len(beats) else DURATION*FPS
        assert last>first and (not source or source[2]>source[1]+.06)
        result.append({'kind':kind,'shot':shot,'first':first,'last':last,'source':source,'transition':transition})
    paid=next(beat for beat in result if beat['shot']=='paid');assert abs(paid['first']/FPS-at(words,'Bill paid'))<1/FPS
    return result,marks,cues,receipt


def cue_at(cues,when):return next((cue['text'] for cue in cues if cue['start']<=when<cue['end']),'')


def picture(beat,number,screen,marks,cues,receipt):
    when=number/FPS;return frame(beat['kind'],beat['shot'],beat['first']/FPS,beat['last']/FPS,when,screen,marks,receipt,cue_at(cues,when))


def still_at(beat,number,marks,cues,receipt):
    source=beat['source'];screen=None
    if source:
        actor,begin,end=source;fraction=(number-beat['first'])/(beat['last']-beat['first']);screen=still(actor,begin+(end-begin)*min(.98,max(0,fraction)))
    return picture(beat,number,screen,marks,cues,receipt)


def splice(old,new,seconds,style):
    duration={'paper':.48,'ink':.40,'aperture':.54,'handoff':.32,'match':.16}.get(style,0)
    if not duration or seconds>=duration:return new
    phase=ease(seconds/duration)
    if not phase:return old
    if style=='match':return Image.blend(old,new,phase)
    result=old.copy();draw=ImageDraw.Draw(result);width,height=FULL
    if style=='aperture':
        margin_x=round(490*(1-phase));margin_y=round(250*(1-phase));mask=Image.new('L',FULL);ImageDraw.Draw(mask).rounded_rectangle((margin_x,margin_y,width-margin_x,height-margin_y),round(35*(1-phase)),fill=round(255*min(1,phase*2.5)));result.paste(new,(0,0),mask)
    elif style=='ink':
        edge=round(height*(1-phase));result.paste(new.crop((0,edge,width,height)),(0,edge));draw.line((0,edge,width,edge),fill=BRAND,width=4)
    else:
        edge=round(width*phase);result.paste(new.crop((0,0,edge,height)),(0,0));draw.line((edge,0,edge,height),fill=GREEN if style=='paper' else BRAND,width=4)
    return result


def snapshot(jobs,marks,cues,receipt,when):
    number=min(DURATION*FPS-1,round(when*FPS));index=next(index for index,beat in enumerate(jobs) if beat['first']<=number<beat['last']);beat=jobs[index];canvas=still_at(beat,number,marks,cues,receipt)
    if index and number-beat['first']<FPS*.55 and beat['transition']!='none':
        previous=jobs[index-1];canvas=splice(still_at(previous,previous['last']-1,marks,cues,receipt),canvas,(number-beat['first'])/FPS,beat['transition'])
    return canvas


def render_beat(arguments):
    beat,previous,marks,cues,receipt,folder=arguments;out=folder/(beat['shot']+'.mp4')
    if out.exists():return out
    count=beat['last']-beat['first'];stream=rgb_stream(*beat['source'],count) if beat['source'] else itertools.repeat((None,None),count)
    old=still_at(previous,previous['last']-1,marks,cues,receipt) if previous and beat['transition']!='none' else None
    tmp=folder/(beat['shot']+'.part.mp4');cmd=['ffmpeg','-y','-v','error','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-threads','2','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-threads','3','-g','120',str(tmp)]
    encoder=subprocess.Popen(cmd,stdin=subprocess.PIPE);written=0
    try:
        for written,(_,screen) in enumerate(stream,1):
            offset=written-1;image=picture(beat,beat['first']+offset,screen,marks,cues,receipt)
            if old is not None and offset<FPS*.56:image=splice(old,image,offset/FPS,beat['transition'])
            encoded=io.BytesIO();image.save(encoded,format='JPEG',quality=94,subsampling=0);encoder.stdin.write(encoded.getbuffer())
        encoder.stdin.close();assert encoder.wait()==0 and written==count,(beat['shot'],written,count);os.replace(tmp,out)
    finally:
        if encoder.poll() is None:encoder.kill();encoder.wait()
    print('Cut',beat['shot'],count,'frames',flush=True);return out


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--stills',action='store_true');parser.add_argument('--workers',type=int,default=2);args=parser.parse_args()
    jobs,marks,cues,receipt=storyboard();WORK.mkdir(parents=True,exist_ok=True)
    (WORK/'edit-list.json').write_text(json.dumps(jobs,indent=2),encoding='utf8')
    if args.stills:
        times=[5,15.8,30.2,43.5,51.45,57.10,58.7,60.95,65.1,69.25,72.8,80.8,97.6,105.15,108.95,115.15]
        sheet=Image.new('RGB',(1600,4*251),PAPER)
        for index,when in enumerate(times):
            slide=snapshot(jobs,marks,cues,receipt,when);slide.thumbnail((400,225));left=index%4*400;top=index//4*251;sheet.paste(slide,(left,top));text(sheet,left+9,top+228,f'{int(when)//60}:{when%60:05.2f}',16,GREEN,640)
        sheet.save(WORK/'contact.jpg',quality=94)
        for key,when in [('evidence',31.8),('quote',61.15),('wallet',72.8),('paid',80.2),('seal',108.75),('tech',97.9)]:snapshot(jobs,marks,cues,receipt,when).resize((1280,720)).save(WORK/(key+'.jpg'),quality=94)
        print('Voice-first contact sheet and six full-size checks saved locally.');return
    versions=[Path(__file__),EXPORT/'director_art.py',EXPORT/'art.py',EXPORT/'voice-first.md',WORK/'words.json',WORK/'captions.json',RAW/'capture.json',RAW/'proof/receipt.json']
    key=hashlib.sha256(b''.join(path.read_bytes() for path in versions)).hexdigest()[:14];folder=WORK/('edit-'+key);folder.mkdir(exist_ok=True)
    items=[(beat,jobs[index-1] if index else None,marks,cues,receipt,folder) for index,beat in enumerate(jobs)]
    if args.workers==1:segments=list(map(render_beat,items))
    else:
        with ProcessPoolExecutor(max_workers=min(4,max(1,args.workers))) as pool:segments=list(pool.map(render_beat,items))
    listing=folder/'concat.txt';listing.write_text(''.join("file '"+path.name+"'\n" for path in segments),encoding='ascii');temporary=WORK/'final.mp4'
    subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i',str(listing),'-i',str(WORK/'mix.wav'),'-i',str(EXPORT/'kova-voice-first.en.vtt'),'-map','0:v','-map','1:a','-map','2:s','-c:v','copy','-c:a','aac','-b:a','192k','-c:s','mov_text','-metadata:s:s:0','language=eng','-disposition:s:0','0','-metadata','title=Kova | The uniform goes home','-movflags','+faststart','-t',str(DURATION),str(temporary)],check=True)
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(temporary)]));video,audio,subtitles=probe['streams']
    assert (video['width'],video['height'],video['r_frame_rate'],int(video['nb_frames']))==(1920,1080,'60/1',7200);assert float(probe['format']['duration'])==120 and float(audio['duration'])==120 and subtitles['tags']['language']=='eng'
    os.replace(temporary,MASTER);print('Local voice-first master:',MASTER,flush=True)


if __name__=='__main__':main()
