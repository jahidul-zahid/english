"""Generate ALL site audio in one go (American English voice, free, no API key).

Setup (once):   pip install edge-tts
Run (each time you add a new Day):   python make_audio.py
Test without generating:             python make_audio.py --dry

Put this file in the same folder as your Day_XX HTML files. It creates:
  audio/<name>.mp3        for every lesson player in the Day pages
  audio/lab/<word>.mp3    for every ▶ word/sentence in Pronunciation_Lab.html
Files that already exist are skipped, so it is safe to re-run.
"""
import asyncio, html, pathlib, re, sys

VOICE = "en-US-AriaNeural"      # other US voices: en-US-JennyNeural, en-US-GuyNeural, en-US-AndrewNeural
RATE = "-5%"                    # slightly slower is easier to copy
ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / "audio"

def clean(t):
    t = html.unescape(re.sub(r"<.*?>", "", t))
    t = t.split(" / ")[0]
    t = re.sub(r"\(.*?\)", "", t)
    return t.replace("“", "").replace("”", "").replace("’", "'").strip()

def lab_slug(t):
    return re.sub(r"[^a-z0-9]+", "_", t.lower()).strip("_")[:80]

def collect():
    jobs = {}
    for f in sorted(ROOT.glob("Day_*_English_Speaking_Practice.html")):
        s = f.read_text(encoding="utf-8")
        for art in re.findall(r'<article class="lesson">(.*?)</article>', s, re.S):
            n = re.search(r'<p class="natural">.*?</span>(.*?)</p>', art, re.S)
            src = re.search(r'<source src="audio/(.*?)"', art)
            if n and src:
                jobs.setdefault(OUT / src.group(1), clean(n.group(1)))
    lab = ROOT / "Pronunciation_Lab.html"
    if lab.exists():
        for t in re.findall(r'data-t="(.*?)"', lab.read_text(encoding="utf-8")):
            t = html.unescape(t)
            jobs.setdefault(OUT / "lab" / (lab_slug(t) + ".mp3"), t)
    return jobs

async def main():
    jobs = collect()
    ok = lambda p: p.exists() and p.stat().st_size > 1024      # ignore empty/broken files from a failed run
    todo = {p: t for p, t in jobs.items() if not ok(p) and t}
    print(f"{len(jobs)} audio files needed, {len(todo)} to generate.")
    if "--dry" in sys.argv:
        for p, t in list(todo.items())[:15]:
            print(" ", p.relative_to(ROOT), "<-", t)
        return
    import edge_tts
    (OUT / "lab").mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(2)          # gentle: the free service resets the connection if we hit it too fast
    done = failed = 0
    async def one(p, t):
        nonlocal done, failed
        async with sem:
            for attempt in range(1, 6):
                tmp = p.with_suffix(".part")
                try:
                    await edge_tts.Communicate(t, VOICE, rate=RATE).save(str(tmp))
                    if tmp.stat().st_size < 1024:
                        raise RuntimeError("empty audio")
                    tmp.replace(p)
                    done += 1
                    print(f"[{done}/{len(todo)}] {p.name}")
                    await asyncio.sleep(0.4)
                    return
                except Exception as e:
                    if tmp.exists():
                        tmp.unlink()
                    await asyncio.sleep(2 * attempt)      # wait longer after each failure
            failed += 1
            print("FAILED (run the script again):", p.name)
    await asyncio.gather(*(one(p, t) for p, t in todo.items()))
    print(f"Finished. {done} created, {failed} failed.", "Run the script again to retry the failed ones." if failed else "Upload the audio/ folder.")

asyncio.run(main())
