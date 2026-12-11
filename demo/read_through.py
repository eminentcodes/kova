import asyncio
import difflib
import json
import os
import re
import ssl
import subprocess
from pathlib import Path

from audio import clock


ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / '.cache' / 'demo-voice-first'
SCRIPT = ROOT / 'demo' / 'voice-first.md'
DURATION, FPS, LEAD = 120, 60, .65


def lexical(token):
    return ''.join(char for char in token.lower() if char.isalnum())


def words_with_times(display, observed):
    tokens = display.split()
    written, spoken = [lexical(word) for word in tokens], [lexical(item[0]) for item in observed]
    matcher = difflib.SequenceMatcher(None, written, spoken, autojunk=False)
    if matcher.ratio() < .92:
        raise ValueError('Narration word boundaries do not match the script')
    mapped = [None] * len(tokens)
    for source, actual, count in matcher.get_matching_blocks():
        for offset in range(count):
            _, start, length = observed[actual + offset]
            mapped[source + offset] = (LEAD + start, LEAD + start + length)
    index = 0
    while index < len(tokens):
        if mapped[index] is not None:
            index += 1; continue
        end = index + 1
        while end < len(tokens) and mapped[end] is None: end += 1
        first = mapped[index-1][1] if index else LEAD
        last = mapped[end][0] if end < len(tokens) else LEAD + sum(observed[-1][1:])
        for position in range(index, end):
            mapped[position] = tuple(first + (last-first)*(position-index+step)/(end-index) for step in (0,1))
        index = end
    words = [{'text': word, 'start': round(span[0],4), 'end': round(span[1],4)} for word,span in zip(tokens,mapped)]
    if words[-1]['end'] > DURATION - 1: raise ValueError(f"Shorten the copy rather than accelerating it: voice ends at {words[-1]['end']:.2f}s")
    return words


def at(words, phrase):
    needle = list(map(lexical, phrase.split())); hay = [lexical(word['text']) for word in words]
    hits = [index for index in range(len(hay)-len(needle)+1) if hay[index:index+len(needle)] == needle]
    if len(hits) != 1: raise ValueError('Ambiguous or missing spoken cue: '+phrase)
    return words[hits[0]]['start']


def captions(words):
    groups, group = [], []
    for index,word in enumerate(words):
        group.append(word); phrase = ' '.join(item['text'] for item in group)
        next_size = len(phrase) + (1+len(words[index+1]['text']) if index+1<len(words) else 0)
        if index==len(words)-1 or re.search(r'[.!?]$',word['text']) or next_size>63 or (len(group)>5 and re.search(r'[,;:]$',word['text'])):
            groups.append({'start':group[0]['start'],'end':group[-1]['end'],'text':phrase}); group=[]
    for index,cue in enumerate(groups):
        limit=groups[index+1]['start']-.016 if index+1<len(groups) else DURATION-.1
        cue['end']=min(limit,max(cue['end']+.13,cue['start']+.55))
        assert cue['end']>cue['start'] and cue['start']>=0
    return groups


async def main():
    from voice import generate, speech_client
    if os.name=='nt': speech_client._SSL_CTX=ssl.create_default_context()
    WORK.mkdir(parents=True,exist_ok=True)
    display=SCRIPT.read_text(encoding='utf8').strip(); spoken=display.replace('QDay','Q Day').replace('Next.js','Next J S')
    await generate({'id':'complete-read','text':spoken},directory=WORK)
    observed=json.loads((WORK/'complete-read.json').read_text(encoding='utf8'))['words'];words=words_with_times(display,observed);cues=captions(words)
    (WORK/'words.json').write_text(json.dumps(words,ensure_ascii=False,indent=2),encoding='utf8')
    (WORK/'captions.json').write_text(json.dumps(cues,ensure_ascii=False,indent=2),encoding='utf8')
    (ROOT/'demo/kova-voice-first.en.vtt').write_text('WEBVTT\n\n'+'\n\n'.join(f"{clock(cue['start'])} --> {clock(cue['end'])}\n{cue['text']}" for cue in cues)+'\n',encoding='utf8')
    subprocess.run(['ffmpeg','-y','-v','error','-i',str(WORK/'complete-read.mp3'),'-af',f'adelay={round(LEAD*1000)},apad','-t',str(DURATION),'-ar','48000','-ac','1',str(WORK/'dry.wav')],check=True)
    subprocess.run(['ffmpeg','-y','-v','error','-i',str(WORK/'dry.wav'),'-t',f"{words[-1]['end']+.5:.3f}",'-af','loudnorm=I=-18:TP=-2:LRA=8','-ar','48000','-c:a','aac','-b:a','160k',str(ROOT/'demo/kova-narration.m4a')],check=True)
    print(f"One read, {len(words)} script words, last word at {words[-1]['end']:.2f}s; no tempo correction.")
    for phrase in ['Kuda tells sellers','That’s why we built','Look at the tailor’s screen','Bill paid','We deployed two','Our Next.js service','At closing time']:
        print(f'{at(words,phrase):6.2f}s  {phrase}')


if __name__=='__main__': asyncio.run(main())
