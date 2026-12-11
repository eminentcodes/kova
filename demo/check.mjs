import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=filename=>readFileSync(resolve(root,filename),'utf8');
const plan=JSON.parse(read('demo/story.json'));
const original=process.argv.includes('--original');
const master=resolve(root,original?'demo/kova-demo.mp4':'demo/kova-voice-first.mp4');
const captionsFile=original?'demo/kova.en.vtt':'demo/kova-voice-first.en.vtt';
const media=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',master],{encoding:'utf8'}));
const track=kind=>media.streams.find(stream=>stream.codec_type===kind);
assert.equal(Number(media.format.duration),plan.duration);
assert.deepEqual([track('video').codec_name,track('video').width,track('video').height,track('video').r_frame_rate,Number(track('video').nb_frames)],['h264',1920,1080,'60/1',7200]);
assert.equal(track('audio').codec_name,'aac');assert.equal(track('audio').channels,2);assert.equal(track('audio').sample_rate,'48000');assert.equal(Number(track('audio').duration),120);
assert.equal(track('subtitle').codec_name,'mov_text');assert.equal(track('subtitle').tags.language,'eng');
const seconds=stamp=>stamp.split(':').reduce((total,part)=>total*60+Number(part),0);
const parseCues=source=>[...source.matchAll(/^((?:\d\d:)?\d\d:\d\d\.\d{3}) --> ((?:\d\d:)?\d\d:\d\d\.\d{3})\r?\n([^\r\n]+)/gm)].map(([,start,end,words])=>({start:seconds(start),end:seconds(end),words}));
const cues=parseCues(read(captionsFile));
assert(cues.length>20);let last=0;for(const cue of cues){assert(cue.start>=last && cue.end>cue.start && cue.end<=plan.duration);last=cue.end;}
const embedded=parseCues(execFileSync('ffmpeg',['-nostdin','-v','error','-i',master,'-map','0:s:0','-f','webvtt','pipe:1'],{encoding:'utf8'}));
assert.equal(embedded.length,cues.length,'Missing embedded captions');
for(const [index,cue] of cues.entries()){
  assert.equal(embedded[index].words,cue.words);
  assert(Math.abs(embedded[index].start-cue.start)<.002 && Math.abs(embedded[index].end-cue.end)<.002,'Embedded caption timing changed');
}
if(original){
  for(const scene of plan.scenes)assert(cues.some(cue=>cue.start>=scene.start && cue.start<scene.end),`No narration cue for ${scene.id}`);
}else{
  assert.equal(cues.map(cue=>cue.words).join(' '),read('demo/voice-first.md').trim().replace(/\s+/g,' '));
}
execFileSync(process.execPath,[resolve(root,'scripts/verify-proof.mjs'),resolve(root,'demo/proof'),'9414814732a625e6f0d232d95d2d5a50f28c7e9dc1a83bc4b2bbd55bcc989114'],{stdio:'inherit'});
console.log(`PASS: 120.00 s, 7200 frames, 1920×1080, stereo AAC and ${cues.length} timed English captions.`);
