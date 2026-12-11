import argparse
import hashlib
import io
import itertools
import json
import os
import shutil
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image

from art import FULL, GRAPHICS, PLAN, ROOT, compose, text


CACHE=ROOT/'.cache/demo'; EXPORT=ROOT/'demo'; FPS=PLAN['fps']; SIZE=(940,793)
SCENES=PLAN['scenes']


def metadata():
    capture=json.loads((CACHE/'capture.json').read_text()); cues=json.loads((CACHE/'captions.json').read_text(encoding='utf8')); receipt=json.loads((CACHE/'proof/receipt.json').read_text())['receipt']
    assert SCENES[0]['start']==0 and SCENES[-1]['end']==120 and all(first['end']==second['start'] for first,second in zip(SCENES,SCENES[1:]))
    durations={actor:float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(CACHE/'raw'/(actor+'.webm'))])) for actor in {part['actor'] for part in capture['parts']}}
    pieces={}
    for scene in SCENES:
        selected=[part for part in capture['parts'] if part['id']==scene['id']]; count=round((scene['end']-scene['start'])*FPS)
        if scene['id'] not in GRAPHICS: assert selected,scene['id']
        for index,part in enumerate(selected):
            source=durations[part['actor']]; start=max(0,source-part['beforeEnd']); end=min(source,source-part['afterEnd']); assert end>start+.2,(part,start,end)
            frames=count if len(selected)==1 else (round(count*.34) if index==0 else count-round(count*.34))
            edit={'profile':[(0,.82,.61),(.82,.94,.13),(.945,1,.26)],'quote':[(0,.35,.25),(.35,.48,.15),(.87,.975,.15),(.975,1,.45)],'receipt':[(.055,.37,.37),(.37,.64,.37),(.64,.81,.13),(.93,1,.13)]}.get(scene['id'],[(0,1,1)])
            if scene['id']=='settle' and part['actor']=='shop':edit=[(.12,.30,.12),(.51,.75,.23),(.75,1,.65)]
            allocated=0
            for step,(lower,upper,share) in enumerate(edit):
                take=frames-allocated if step==len(edit)-1 else round(frames*share);allocated+=take
                finish=min(source-.04,end+1.0) if scene['id']=='receipt' and step==len(edit)-1 else end
                pieces.setdefault(scene['id'],[]).append((part['actor'],start+(end-start)*lower,start+(finish-start)*upper,take))
    return pieces,cues,receipt


def caption_at(cues,when):return next((cue['text'] for cue in cues if cue['start']<=when<cue['end']),'')


def rgb_stream(actor,start,end,frames):
    duration=frames/FPS; stretch=duration/(end-start)
    filters=f'trim=duration={end-start:.6f},setpts={stretch:.8f}*(PTS-STARTPTS),fps={FPS},tpad=stop_mode=clone:stop_duration=2,scale={SIZE[0]}:{SIZE[1]}:flags=bicubic'
    cmd=['ffmpeg','-v','error','-threads','2','-ss',str(start),'-i',str(CACHE/'raw'/(actor+'.webm')),'-an','-vf',filters,'-frames:v',str(frames),'-filter_threads','1','-threads','1','-f','rawvideo','-pix_fmt','rgb24','pipe:1']
    process=subprocess.Popen(cmd,stdout=subprocess.PIPE,bufsize=4*1024*1024);length=SIZE[0]*SIZE[1]*3
    try:
        for _ in range(frames):
            data=process.stdout.read(length)
            if len(data)!=length:raise RuntimeError(f'Short recorded frame in {actor}: {len(data)}')
            yield actor,Image.frombytes('RGB',SIZE,data)
        if process.wait()!=0: raise RuntimeError('Recorded footage failed to decode')
    finally:
        process.stdout.close()
        if process.poll() is None: process.kill();process.wait()


def still(actor,position):
    cmd=['ffmpeg','-v','error','-ss',str(position),'-i',str(CACHE/'raw'/(actor+'.webm')),'-frames:v','1','-vf',f'scale={SIZE[0]}:{SIZE[1]}','-f','image2pipe','-c:v','png','pipe:1']
    return Image.open(io.BytesIO(subprocess.check_output(cmd))).convert('RGB')


def at(index,elapsed,parts,cues,receipt):
    scene=SCENES[index];previous=SCENES[max(0,index-1)]; when=scene['start']+elapsed; offset=elapsed*FPS; image=None; actor=None
    for source,start,end,count in parts.get(scene['id'],[]):
        if offset<count:
            actor=source;image=still(source,start+(end-start)*offset/count);break
        offset-=count
    return compose(scene,previous,elapsed,when,image,actor,caption_at(cues,when),receipt)


def render_piece(job):
    index,parts,cues,receipt,folder=job;scene=SCENES[index];identity=scene['id'];previous=SCENES[max(0,index-1)];output=folder/(identity+'.mp4')
    if output.exists():return output
    frames=round((scene['end']-scene['start'])*FPS);source=itertools.chain.from_iterable(rgb_stream(*part) for part in parts.get(identity,[])) if identity not in GRAPHICS else itertools.repeat((None,None),frames)
    opening=compose(SCENES[0],SCENES[0],0,0,None,None,'',receipt) if index==len(SCENES)-1 else None
    bridge=at(index-1,previous['end']-previous['start']-.09,parts,cues,receipt) if index else None
    tmp=folder/(identity+'.part.mp4');cmd=['ffmpeg','-y','-v','error','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-threads','2','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-threads','3','-g','120',str(tmp)]
    encoder=subprocess.Popen(cmd,stdin=subprocess.PIPE);counter=0
    try:
        for counter,(actor,screen) in enumerate(source,1):
            elapsed=(counter-1)/FPS;when=scene['start']+elapsed
            image=compose(scene,previous,elapsed,when,screen,actor,caption_at(cues,when),receipt)
            if bridge is not None and elapsed<.27:
                progress=elapsed/.27; image=Image.blend(bridge,image,progress*progress*(3-2*progress))
            if opening is not None and counter>frames-30:
                progress=(counter-(frames-30))/30;image=Image.blend(image,opening,progress*progress*(3-2*progress))
            encoded=io.BytesIO();image.save(encoded,format='JPEG',quality=94,subsampling=0);encoder.stdin.write(encoded.getbuffer())
        encoder.stdin.close();assert encoder.wait()==0 and counter==frames,(identity,counter);os.replace(tmp,output)
    finally:
        if encoder.poll() is None: encoder.kill();encoder.wait()
    print(f'Rendered {identity}: {frames} frames',flush=True);return output


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--stills',action='store_true');parser.add_argument('--share',action='store_true');parser.add_argument('--workers',type=int,default=2);args=parser.parse_args()
    if args.share:
        subprocess.run(['ffmpeg','-y','-v','error','-i',str(EXPORT/'kova-demo.mp4'),'-map','0:v:0','-map','0:a:0','-map','0:s:0','-vf','scale=1280:720:flags=lanczos,fps=30','-c:v','libx264','-preset','fast','-crf','25','-threads','4','-c:a','aac','-b:a','128k','-c:s','copy','-movflags','+faststart',str(EXPORT/'kova-demo-720p.mp4')],check=True)
        return
    parts,cues,receipt=metadata(); moments=[8,2.2,8.8,9,5.1,12.5,9.0,7.2,11,8]
    if args.stills:
        sheet=Image.new('RGB',(1200,5*355),'#e7eddf')
        for index,elapsed in enumerate(moments):
            shot=at(index,elapsed,parts,cues,receipt);shot.thumbnail((600,337));left=(index%2)*600;top=(index//2)*355;sheet.paste(shot,(left,top));text(sheet,left+12,top+338,SCENES[index]['id'],14,weight=600)
        sheet.save(CACHE/'contact.jpg',quality=92);at(0,8,parts,cues,receipt).save(EXPORT/'poster.jpg',quality=91);print('Contact sheet and poster ready.');return
    versions=[ROOT/'demo/art.py',Path(__file__),ROOT/'demo/story.json',CACHE/'capture.json',CACHE/'captions.json',CACHE/'proof/receipt.json']
    key=hashlib.sha256(b''.join(path.read_bytes() for path in versions)).hexdigest()[:12];folder=CACHE/('edit-'+key);folder.mkdir(exist_ok=True)
    jobs=[(index,parts,cues,receipt,folder) for index in range(len(SCENES))]
    with ProcessPoolExecutor(max_workers=max(1,min(4,args.workers))) as pool: segments=list(pool.map(render_piece,jobs))
    listing=folder/'concat.txt';listing.write_text(''.join("file '"+item.name+"'\n" for item in segments),encoding='ascii');target=CACHE/'master.mp4'
    subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i',str(listing),'-i',str(CACHE/'mix.wav'),'-i',str(EXPORT/'kova.en.vtt'),'-map','0:v','-map','1:a','-map','2:s','-c:v','copy','-c:a','aac','-b:a','192k','-c:s','mov_text','-metadata:s:s:0','language=eng','-metadata','title=Kova | Would you hand it over?','-disposition:s:0','0','-movflags','+faststart','-t','120',str(target)],check=True)
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(target)]));video=probe['streams'][0];assert (video['width'],video['height'],int(video['nb_frames']))==(1920,1080,7200);assert abs(float(probe['format']['duration'])-120)<.05
    os.replace(target,EXPORT/'kova-demo.mp4');(EXPORT/'proof').mkdir(exist_ok=True)
    for name in ['run.json','receipt.json']:shutil.copyfile(CACHE/'proof'/name,EXPORT/'proof'/name)
    print('Master:',EXPORT/'kova-demo.mp4','| 7200 frames | 120.00 seconds',flush=True)


if __name__=='__main__':main()
