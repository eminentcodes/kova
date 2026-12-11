import asyncio
import hashlib
import html
import json
import os
import ssl
from pathlib import Path

import edge_tts
import edge_tts.communicate as speech_client


ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.cache/demo/voice'
PLAN = json.loads((ROOT / 'demo/story.json').read_text(encoding='utf8'))


async def generate(scene, *, directory=CACHE, voice=PLAN['voice'], rate=PLAN['rate']):
    stamp = hashlib.sha256(('\0'.join([voice, rate, scene['text']])).encode()).hexdigest()
    audio = directory / (scene['id'] + '.mp3')
    data = audio.with_suffix('.json')
    if audio.exists() and data.exists() and json.loads(data.read_text())['stamp'] == stamp:
        return
    for attempt in range(3):
        chunks = bytearray()
        words = []
        try:
            speech = edge_tts.Communicate(scene['text'], voice=voice, rate=rate, boundary='WordBoundary', connect_timeout=15, receive_timeout=40)
            async for part in speech.stream():
                if part['type'] == 'audio':
                    chunks.extend(part['data'])
                if part['type'] == 'WordBoundary':
                    words.append([html.unescape(part['text']), part['offset']/1e7, part['duration']/1e7])
            if len(chunks) < 1000 or not words:
                raise RuntimeError('No usable speech or word timestamps')
            audio.write_bytes(chunks)
            data.write_text(json.dumps({'stamp': stamp, 'words': words}), encoding='utf8')
            print(scene['id'], voice, len(words), 'words', flush=True)
            return
        except Exception:
            if attempt == 2:
                raise
            await asyncio.sleep(2 ** attempt)


async def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    if os.name == 'nt':
        speech_client._SSL_CTX = ssl.create_default_context()
    for scene in PLAN['scenes']:
        await generate(scene)


if __name__ == '__main__':
    asyncio.run(main())
