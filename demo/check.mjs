import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=filename=>readFileSync(resolve(root,filename),'utf8');
const plan=JSON.parse(read('demo/story.json'));
const media=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',resolve(root,'demo/kova-demo.mp4')],{encoding:'utf8'}));
const track=kind=>media.streams.find(stream=>stream.codec_type===kind);
assert.equal(Number(media.format.duration),plan.duration);
assert.deepEqual([track('video').codec_name,track('video').width,track('video').height,track('video').r_frame_rate,Number(track('video').nb_frames)],['h264',1920,1080,'60/1',7200]);
assert.equal(track('audio').codec_name,'aac');assert.equal(track('audio').channels,2);assert.equal(track('audio').sample_rate,'48000');assert.equal(Number(track('audio').duration),120);
assert.equal(track('subtitle').codec_name,'mov_text');assert.equal(track('subtitle').tags.language,'eng');
const seconds=stamp=>stamp.split(':').reduce((total,part)=>total*60+Number(part),0);
const cues=[...read('demo/kova.en.vtt').matchAll(/^(\d\d:\d\d:\d\d\.\d{3}) --> (\d\d:\d\d:\d\d\.\d{3})\r?\n([^\r\n]+)/gm)].map(([,start,end,words])=>({start:seconds(start),end:seconds(end),words}));
assert(cues.length>20);let last=0;for(const cue of cues){assert(cue.start>=last && cue.end>cue.start && cue.end<=plan.duration);last=cue.end;}
for(const scene of plan.scenes)assert(cues.some(cue=>cue.start>=scene.start && cue.start<scene.end),`No narration cue for ${scene.id}`);
execFileSync(process.execPath,[resolve(root,'scripts/verify-proof.mjs'),resolve(root,'demo/proof')],{stdio:'inherit'});
console.log(`PASS: 120.00 s, 7200 frames, 1920×1080, stereo AAC and ${cues.length} timed English captions.`);
