import json
import math
import subprocess
import wave

import numpy as np

from audio import wav
from read_through import DURATION, WORK, at


def main():
    with wave.open(str(WORK/'dry.wav'),'rb') as stream:
        rate=stream.getframerate(); assert rate==48000 and stream.getnchannels()==1
        speech=np.frombuffer(stream.readframes(stream.getnframes()),'<i2').astype('float32')/32768
    words=json.loads((WORK/'words.json').read_text(encoding='utf8')); length=rate*DURATION
    assert len(speech)==length
    score=np.zeros((length,2),dtype='float32'); rng=np.random.default_rng(15000)
    loss=at(words,'A Lagos shopkeeper'); solution=at(words,'we built Kova'); confirmation=at(words,'Bill paid'); close=at(words,'At closing time')
    def tone(when,midi,duration,amplitude,pan,pad=False):
        start=round(when*rate);count=min(round(duration*rate),length-start)
        if count<=0:return
        time=np.arange(count,dtype='float32')/rate;pitch=440*2**((midi-69)/12);angle=2*np.pi*pitch*time
        if pad:
            body=np.sin(angle)+.15*np.sin(angle*2.001)+.09*np.sin(angle*1.003)
            envelope=(1-np.exp(-time*1.8))*np.clip((duration-time)/1.3,0,1)*np.exp(-time*.10)
        else:
            body=np.sin(angle)+.23*np.sin(2.003*angle)*np.exp(-time*5)+.12*np.sin(3.995*angle)*np.exp(-time*8)
            envelope=(1-np.exp(-time*90))*np.exp(-time*2.9)*np.clip((duration-time)/.09,0,1)
        mono=body*envelope*amplitude
        score[start:start+count,0]+=mono*math.sqrt(1-pan);score[start:start+count,1]+=mono*math.sqrt(pan)
    beat=60/82; harmony=[(50,57,60,64),(43,55,59,64),(48,55,59,62),(45,55,60,64)]
    for bar in range(math.ceil(DURATION/(beat*4))):
        position=bar*4*beat;notes=harmony[bar%4];quiet=loss-.7<position<solution or confirmation-2<position<confirmation+1
        for index,note in enumerate(notes):tone(position+.06*index,note,4*beat+.9,.016 if quiet else .024,.25+index*.16,True)
        if not quiet:
            for tap,offset in enumerate((.35,2.5)):
                if position<close or tap==0:tone(position+beat*offset,notes[1+(bar+tap)%3]+12,1.65,.041 if tap==0 else .028,.34+.29*tap)
    for phrase in ['A screenshot arrives','Mum opens a WhatsApp link','Change the amount']:
        start=round(at(words,phrase)*rate);duration=.095;time=np.arange(round(rate*duration),dtype='float32')/rate
        noise=rng.normal(0,1,len(time)).astype('float32');filtered=np.convolve(noise,[.08,.14,.22,.25,.17,.1,.04],mode='same')
        rub=filtered*np.sin(np.pi*time/duration)**2*np.exp(-time*23)*.018;score[start:start+len(rub),0]+=rub;score[start:start+len(rub),1]+=.76*rub
    pulse_time=np.arange(length,dtype='float32')/rate; hush=np.clip(np.abs(pulse_time-(confirmation-.32))/1.42,0,1);score*=(.19+.81*hush)[:,None]
    tone(confirmation+.60,74,1.4,.066,.43);tone(confirmation+.82,81,1.75,.040,.60)
    motion=np.sqrt(np.mean(speech.reshape(-1,960)**2,axis=1)); gain=1.; levels=[]
    for energy in motion:
        target=.54 if energy>.009 else 1.;gain+=(target-gain)*(.40 if target<gain else .038);levels.append(gain)
    score*=np.interp(np.arange(length),np.arange(len(levels))*960,levels).astype('float32')[:,None]
    score[:rate]*=np.linspace(0,1,rate)[:,None];score[-2*rate:]*=np.linspace(1,0,2*rate)[:,None];wav(WORK/'music.wav',score)
    subprocess.run(['ffmpeg','-y','-v','error','-i',str(WORK/'dry.wav'),'-i',str(WORK/'music.wav'),'-filter_complex','[0:a]pan=stereo|c0=c0|c1=c0,volume=1.25[v];[1:a]volume=.66[m];[v][m]amix=inputs=2:normalize=0,loudnorm=I=-17:TP=-1.8:LRA=8,aformat=sample_rates=48000[out]','-map','[out]','-t',str(DURATION),str(WORK/'mix.wav')],check=True)
    print('Scored the narration. Background ducks to the actual read; confirmation cue:',round(confirmation+.60,3))


if __name__=='__main__':main()
