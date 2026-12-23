"""Records every Khmer line with Microsoft's neural voices. Only makes what's missing.

    pip install edge-tts      (ffmpeg must be installed too)
    npx tsx scripts/audio-list.ts | python3 scripts/make-audio.py

Run it again after changing any Khmer in phrases.ts or scenes.ts.
"""
import asyncio, json, os, ssl, subprocess, sys, tempfile
from pathlib import Path

import edge_tts
import edge_tts.communicate

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "audio"
INDEX = ROOT / "src" / "web" / "audio-files.json"
VOICES = {"m": "km-KH-PisethNeural", "f": "km-KH-SreymomNeural"}
# Cut the silence at each end, even out the volume.
TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06"
FILTER = f"{TRIM},areverse,{TRIM.replace('0.06', '0.12')},areverse,loudnorm=I=-17:TP=-2,aresample=24000"

if os.environ.get("SSL_CERT_FILE"):
    edge_tts.communicate._SSL_CTX = ssl.create_default_context(cafile=os.environ["SSL_CERT_FILE"])


async def record(key, voice, text, gate, failed):
    target = OUT / f"{key}.mp3"
    if target.exists():
        return
    async with gate:
        for attempt in range(5):
            raw = Path(tempfile.mkstemp(suffix=".mp3")[1])
            try:
                await edge_tts.Communicate(text, VOICES[voice], rate="-8%", proxy=os.environ.get("HTTPS_PROXY")).save(str(raw))
                proc = await asyncio.create_subprocess_exec(
                    "ffmpeg", "-v", "error", "-y", "-i", str(raw), "-af", FILTER, "-ac", "1", "-b:a", "48k", str(target))
                if await proc.wait() == 0 and target.stat().st_size > 1000:
                    return
                target.unlink(missing_ok=True)
            except Exception as e:
                print(f"{key}: {e!r}"[:160], file=sys.stderr)
            finally:
                raw.unlink(missing_ok=True)
            await asyncio.sleep(1 + attempt)
        failed.append(text)


async def main():
    jobs = json.load(sys.stdin)
    OUT.mkdir(parents=True, exist_ok=True)
    keys = {j[0] for j in jobs}
    for old in OUT.glob("*.mp3"):
        if old.stem not in keys:
            old.unlink()
    gate, failed = asyncio.Semaphore(8), []
    await asyncio.gather(*(record(*j, gate, failed) for j in jobs))
    INDEX.write_text(json.dumps(sorted(p.stem for p in OUT.glob("*.mp3"))) + "\n")
    print(f"{len(jobs)} lines, {len(failed)} failed {failed}")
    sys.exit(bool(failed))


asyncio.run(main())
