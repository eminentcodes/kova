import json
import math
import subprocess
import wave
from pathlib import Path

import numpy as np


ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.cache/demo'
PLAN = json.loads((ROOT / 'demo/story.json').read_text(encoding='utf8'))
RATE = 48000


def wav(path, signal):
    with wave.open(str(path), 'wb') as stream:
        stream.setnchannels(1 if signal.ndim == 1 else signal.shape[1]); stream.setsampwidth(2); stream.setframerate(RATE)
        stream.writeframes((np.clip(signal, -.999, .999) * 32767).astype('<i2').tobytes())


def clock(seconds):
    millis = round(seconds * 1000)
    return f'{millis//3600000:02}:{millis//60000%60:02}:{millis//1000%60:02}.{millis%1000:03}'


def main():
    length = RATE * PLAN['duration']; voice = np.zeros(length, np.float32); bed = np.zeros((length, 2), np.float32)
    captions = []; tempos = {}; duck = np.ones(length, np.float32)
    for scene in PLAN['scenes']:
        source = CACHE / 'voice' / (scene['id'] + '.mp3'); words = json.loads(source.with_suffix('.json').read_text())['words']
        spoken_end = words[-1][1] + words[-1][2] + .17; lead = .24
        tempo = max(1., spoken_end / (scene['end'] - scene['start'] - lead - .17)); tempos[scene['id']] = round(tempo,3)
        if tempo > 1.23: raise ValueError('Narration too long: ' + scene['id'])
        samples = np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(source),'-af',f'atrim=end={spoken_end},atempo={tempo}', '-ar',str(RATE),'-ac','1','-f','f32le','pipe:1']), '<f4')
        start = int((scene['start']+lead)*RATE); end = start+len(samples)
        if end > scene['end']*RATE: raise ValueError(scene['id']+' overruns the edit')
        voice[start:end] = samples; ramp=min(RATE//4,len(samples)//2)
        duck[start:end] = .58; duck[start:start+ramp]=np.linspace(1,.58,ramp); duck[end-ramp:end]=np.linspace(.58,1,ramp)
        group=[]
        for index,(word,offset,duration) in enumerate(words):
            group.append([word,offset,duration]); text=' '.join(item[0] for item in group)
            if index==len(words)-1 or len(text)>=40 or (len(group)>=4 and text.endswith(('.',',','?','!'))):
                captions.append({'start':scene['start']+lead+group[0][1]/tempo,'end':scene['start']+lead+(offset+duration)/tempo,'text':text}); group=[]
    for index,cue in enumerate(captions[:-1]): cue['end']=min(cue['end']+.14,captions[index+1]['start']-.015)
    for cue in captions: assert 0<=cue['start']<cue['end']<=PLAN['duration']
    (CACHE/'captions.json').write_text(json.dumps(captions,ensure_ascii=False),encoding='utf8')
    (ROOT/'demo/kova.en.vtt').write_text('WEBVTT\n\n'+'\n\n'.join(f"{clock(cue['start'])} --> {clock(cue['end'])}\n{cue['text']}" for cue in captions)+'\n', encoding='utf8')
    beat=60/88; chords=[(50,57,60,64,69),(43,55,59,62,69),(48,55,59,64,67),(45,55,60,64,71)]
    def note(when,midi,seconds,gain,pan,kind='pluck'):
        start=max(0,round(when*RATE)); count=min(int(seconds*RATE),length-start)
        if count<=0: return
        time=np.arange(count,dtype=np.float32)/RATE; freq=440*2**((midi-69)/12); phase=2*np.pi*freq*time
        wavelet=np.sin(phase)+.17*np.sin(phase*2.002)+.055*np.sin(phase*3)
        if kind=='pad': shape=(1-np.exp(-time*3))*np.clip((seconds-time)/.8,0,1)*np.exp(-time*.33)
        else: shape=(1-np.exp(-time*65))*np.exp(-time*(3.8 if kind=='pluck' else 1.8))*np.minimum(1,(seconds-time)/.08)
        mono=wavelet*shape*gain; bed[start:start+count,0]+=mono*math.sqrt(1-pan); bed[start:start+count,1]+=mono*math.sqrt(pan)
    for bar in range(math.ceil(PLAN['duration']/(beat*4))):
        position=bar*beat*4; chord=chords[bar%4]; intensity=.69 if position<12 or position>108 else 1.
        for index,midi in enumerate(chord[1:]): note(position+.045*index,midi,beat*4+.28,.027*intensity,.24+.17*index,'pad')
        note(position,chord[0],1.35,.078*intensity,.5,'bass')
        for index,pulse in enumerate((.5,2.25,3.5)):
            if (index+bar)%5!=0: note(position+pulse*beat,chord[1+(bar+index)%4]+12,1.05,.032*intensity,.27+.18*index)
    for when in (22,45,70,82,93,109):
        note(when,76,.72,.038,.47);note(when+.18,79,.9,.026,.59)
    fade=int(RATE*1.2);bed[:fade]*=np.linspace(0,1,fade)[:,None];bed[-fade:]*=np.linspace(1,0,fade)[:,None];bed*=duck[:,None]
    wav(CACHE/'voice.wav',voice);wav(CACHE/'score.wav',bed)
    subprocess.run(['ffmpeg','-y','-v','error','-i',str(CACHE/'voice.wav'),'-i',str(CACHE/'score.wav'),'-filter_complex','[0:a]pan=stereo|c0=c0|c1=c0,volume=1.35[v];[1:a]volume=0.58[b];[v][b]amix=inputs=2:normalize=0,loudnorm=I=-17:TP=-1.6:LRA=8,aformat=sample_rates=48000[m]','-map','[m]','-t',str(PLAN['duration']),str(CACHE/'mix.wav')],check=True)
    print('Speech tempos:',tempos,';',len(captions),'caption cues. Wrote 120-second original score and narration mix.')


if __name__ == '__main__':
    main()
