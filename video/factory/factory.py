#!/usr/bin/env python3
"""The tool-film factory: one registry of every tool's film, drafts for the tools without one, and a
review page for Rustam. Python 3.13 stdlib only.

    python3 video/factory/factory.py status            # rebuild films.json, print the table
    python3 video/factory/factory.py draft [slug …]    # draft brief + capture + 9:16 film (default: every tool without a brief)
    python3 video/factory/factory.py serve [port]      # the review page on http://127.0.0.1:4400

The engine is SuperDuperAI Studio (`studio tool-demo`, template `library/templates/tool-demo`). A draft
uses the free voice (`lib:voices/draft-samantha`) and renders 9:16 only; a film Rustam approves gets
the paid voice and every format. `films.json` is the registry (status, files, review, where it is
published); `reviews.json` holds his verdicts and comments, written by the review page.
"""

import json
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

VIDEO = Path(__file__).resolve().parent.parent  # <repo>/video
REPO = VIDEO.parent
FACTORY = VIDEO / "factory"
STUDIO = Path(os.environ.get("STUDIO_BIN", Path.home() / ".cargo-target-tooldemo/debug/studio"))
REGISTRY = Path.home() / "startups/shared/superduper-tools/registry/tools.json"
FORMATS = {"916": "9:16", "169": "16:9", "45": "4:5", "11": "1:1"}
# tools a generic scenario cannot film: they record a screen, a camera, a microphone or taps
MANUAL = {"screen-recorder", "webcam-recorder", "voice-recorder", "tap-tempo"}
FIX = "assets/fixtures"
INPUTS = {
    # with a sound track: the clips have none, and every tool that reads sound failed on them
    "video": [f"{FIX}/clips/clip1-sound.mp4"],
    "speech": [f"{FIX}/clips/talk.mp4"],
    "clips": [f"{FIX}/clips/clip1.mp4", f"{FIX}/clips/clip3.mp4", f"{FIX}/clips/clip4.mp4"],
    "audio": [f"{FIX}/party-track.m4a"],
    "image": [f"{FIX}/photos/p1.jpg", f"{FIX}/photos/p2.jpg", f"{FIX}/photos/p3.jpg", f"{FIX}/photos/p4.jpg"],
}
# a tool whose point needs its own input
INPUT_FOR = {"remove-background-noise": [f"{FIX}/clips/talk-hum.mp4"], "burn-subtitles": [f"{FIX}/clips/talk.mp4"],
             "cut-part-of-video": [f"{FIX}/clips/talk.mp4"], "add-music-to-video": [f"{FIX}/clips/alina.mp4"],
             "video-filters": [f"{FIX}/clips/alina-dark.mp4"], "video-splitter": [f"{FIX}/clips/shots.mp4"],
             # a man walking under an umbrella: backwards is obvious at once; a girl sitting at a table is not
             "reverse-video": [f"{FIX}/clips/clip4.mp4"],
             "video-trimmer": [f"{FIX}/clips/talk.mp4"], "video-speed": [f"{FIX}/clips/shots.mp4"],
             **{t: [f"{FIX}/clips/big.mp4"] for t in ("video-compressor", "resize-video")},
             # MOV in, MP4 out: an mp4 converted to mp4 read as "−0 %, the same" (Rustam: «что-то одинаковое»)
             "video-converter": [f"{FIX}/clips/clip.mov"], "video-volume-booster": [f"{FIX}/clips/talk-quiet.mp4"],
             "normalize-audio": [f"{FIX}/song-quiet.m4a"],
             # an upright clip turned "right" came out lying on its side: start from a sideways one
             "rotate-video": [f"{FIX}/clips/sideways.mp4"],
             # it takes two: a third drop replaced the first, and "before" showed a clip not in the result
             "split-screen-video": [f"{FIX}/clips/clip3.mp4", f"{FIX}/clips/clip4.mp4"],
             # its heading says four clips: three left a black quarter
             # alina, not clip1: clip1 cuts to another person at 3.83 s (rule 12)
             "video-collage": [f"{FIX}/clips/{c}.mp4" for c in ("alina", "clip3", "clip4", "clip5")]}
# video in, video out, but only the sound changed (rule 3): the proof draws both sounds as waves
SOUND_ONLY = {"video-volume-booster", "remove-background-noise", "normalize-audio"}
# what a tool needs besides the main file, done on camera before Run: a second file, a typed field
# a tall tool reads tiny when the whole block is fitted (Rustam on video-editor): the camera pushes in
# on its working area while it works, pulls back for the export button, and pushes in again for the end
FOCUS = {"video-editor": ["#stage", "#timeline"]}

EXTRA = {
    # the voice says "with the sound reversed": the box must be ticked on camera (it was not)
    "reverse-video": [{"click": "#sound"}],
    # rules 4 and 10: the overlay as big as the tool allows (`studio proof` refused 1.3 % of the frame)
    "add-logo-to-video": [{"files": "#logo", "set": [f"{FIX}/logo.png"]}, {"slide": "#size", "value": 0.34}, {"slide": "#opacity", "value": 1}],
    "add-music-to-video": [{"files": "#music", "set": [f"{FIX}/party-track.m4a"]}],
    "add-text-to-video": [{"type": "#caption", "text": "Chicago, day one"}, {"select": "#size", "value": "l"}],
    "audio-joiner": [{"files": "#more", "set": [f"{FIX}/clips/talk.mp4"]}],
    "burn-subtitles": [{"files": "#subs", "set": [f"{FIX}/talk.srt"]}, {"select": "#size", "value": "l"}],
    "cut-part-of-video": [{"type": "#from", "text": "4.6"}, {"type": "#to", "text": "9.4"}],
    # "Drag the handles" is said, so the handles move: 13 s of speech cut to its middle line
    "video-trimmer": [{"drag": "#handleIn", "along": "#track", "to": 0.36}, {"wait": 300},
                      {"drag": "#handleOut", "along": "#track", "to": 0.6}, {"wait": 500}],
    # contrast (Rustam: «скорость может 4х нагляднее»): the strongest setting that still reads
    "video-speed": [{"select": "#speed", "value": "4"}, {"wait": 500}],
    # the problem is "too high to sing": the key goes down, and far enough to hear
    "change-key": [{"slide": "#st", "value": -3}, {"wait": 400}],
    "video-progress-bar": [{"select": "#color", "value": "#ff2d55"}, {"wait": 500}],
    # rule 7, many options shown many: flip through the looks, land on the one the problem asks for
    "video-filters": [{"click": "[data-preset=vintage]"}, {"wait": 450}, {"click": "[data-preset=bw]"}, {"wait": 450},
                      {"click": "[data-preset=warm]"}, {"wait": 450}, {"click": "[data-preset=brighten]"}, {"wait": 400},
                      # the preset alone barely lifts a dark clip: push the sliders so the after reads at a glance
                      {"slide": "#brightness", "value": 1.7}, {"slide": "#contrast", "value": 1.2}, {"slide": "#saturation", "value": 1.35},
                      {"wait": 700}],
}
DROP_TEXT = {"video": "Drop a video", "speech": "Drop a video", "clips": "Drop your clips", "audio": "Drop a song", "image": "Drop your photos"}


def tools() -> list[str]:
    return sorted(p.stem for p in (REPO / "src/pages/tools").glob("*.astro") if p.stem != "index")


def names() -> dict:
    try:
        return {t["id"]: t for t in json.loads(REGISTRY.read_text())["tools"]}
    except OSError:
        return {}


def load(p: Path, default):
    try:
        return json.loads(p.read_text())
    except (OSError, ValueError):
        return default


def component(slug: str) -> str:
    page = (REPO / "src/pages/tools" / f"{slug}.astro").read_text()
    m = re.search(r"components/tools/(\w+)\.astro", page)
    comp = REPO / "src/components/tools" / f"{m.group(1)}.astro" if m else None
    return comp.read_text() if comp and comp.exists() else ""


def save_button(slug: str) -> str | None:
    """A separate save button (the result shows first, then it is saved): #srt, #save."""
    src = component(slug)
    return next((f"#{i}" for i in ("srt", "save") if f'id="{i}"' in src), None)


def has_run(slug: str) -> bool:
    """Whether the tool's component has a Run button (it saves on click) or works on the drop."""
    page = (REPO / "src/pages/tools" / f"{slug}.astro").read_text()
    m = re.search(r"components/tools/(\w+)\.astro", page)
    comp = REPO / "src/components/tools" / f"{m.group(1)}.astro" if m else None
    return bool(comp and comp.exists() and 'id="run"' in comp.read_text())


def photos() -> None:
    """Four stills from the real clips, the photo tools' input (made once)."""
    out = VIDEO / FIX / "photos"
    if (out / "p4.jpg").exists():
        return
    out.mkdir(parents=True, exist_ok=True)
    for k, (clip, t) in enumerate([("clip1", 1), ("clip3", 2), ("clip4", 1.5), ("clip5", 2)], 1):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", str(VIDEO / FIX / f"clips/{clip}.mp4"), "-frames:v", "1", "-q:v", "2", str(out / f"p{k}.jpg")], check=True)


def fps_of(path: str) -> str:
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=avg_frame_rate", "-of", "csv=p=0", str(VIDEO / path)], capture_output=True, text=True, check=False).stdout.strip()
    n, _, d = r.partition("/")
    return str(round(int(n) / int(d or 1)))


# a number the film states must be the one the tool shows for our fixture, never a hopeful one
# (video-info said "60 fps" over a 30 fps file)
MEASURED = {"video-info": lambda: fps_of(INPUTS["video"][0])}


def write_draft(slug: str, row: list) -> None:
    problem, problem_line, value, unit, kicker, verb, said, kind, *rest = row
    scene = rest[0] if rest else None
    value = MEASURED.get(slug, lambda: value)()
    t = names().get(slug, {})
    name = t.get("name", slug.replace("-", " ").title())
    url = f"https://life2film.com/tools/{slug}/"
    brief = {
        "draft": True,
        "url": url,
        # Rustam 6 Dec: «озвучка ужасная», Cartesia for every film. FACTORY_VOICE=lib:voices/draft-samantha
        # builds with the free voice (captures and proofs checked while the paid lines wait for a human)
        "voice": os.environ.get("FACTORY_VOICE", "lib:voices/cartesia-molly"),
        "formats": ["9:16"],
        "fixtures": [],
        "problem": {"text": problem, "line": problem_line, "icon": "clock", **({"scene": scene} if scene else {})},
        "hook": {"text": kicker, "value": value, "unit": unit, "line": f"{kicker}. Free, right in your browser."},
        "steps": [
            {"line": f"{DROP_TEXT[kind]} in. It never leaves your computer.", "text": DROP_TEXT[kind], "icon": "drop", "from": "drop", "to": "run"},
            {"line": said, "text": verb, "icon": "spark", "from": "run", "to": "end"},
        ],
        "end": {"line": "Free and private. It runs on your computer, and nothing is uploaded.", "text": "Free · private · nothing uploaded"},
        "music": {"file": "lib:music/beat-128.m4a", "gain": 0.12},
        "youtube": {"title": f"{name}: free, online, in your browser", "description": t.get("blurb", ""), "tags": [name.lower(), "free", "online", "no upload"], "links": []},
    }
    steps = [
        # the tool alone: the page marks its root (data-film="subject"); `.tool` until that is deployed
        {"only": "[data-film=subject], .tool"},
        {"wait": 600, "mark": "drop"},
        {"files": "[data-film=subject] input[type=file]", "at": "#drop", "set": INPUT_FOR.get(slug, INPUTS[kind])},
        {"wait": 1000},
        *EXTRA.get(slug, []),
        *([{"focus": FOCUS[slug]}, {"wait": 2600}, {"focus": []}] if slug in FOCUS else []),
        {"wait": 600, "mark": "run"},
    ]
    if has_run(slug):
        steps.append({"download": "#run", "save": f"{FIX}/out/{slug}.bin", "timeout": 90000, "optional": True})
    steps.append({"settle": 90000, "mark": "saved"})
    if save_button(slug):
        steps.append({"download": save_button(slug), "save": f"{FIX}/out/{slug}.bin", "timeout": 30000, "optional": True})
    if slug in FOCUS:
        steps.append({"focus": FOCUS[slug]})
    steps.append({"wait": 1600, "mark": "end"})
    product = {"name": name, "brand": "life2film", "platform": "web", "site": url, "draft": True,
               "demo": {"web": {"url": url, "scenarios": {"run": {"must_work": True, "viewport": {"9:16": [470, 665, 2], "16:9": [960, 540, 2]}, "steps": steps}}}}}
    for path, doc in [(VIDEO / "briefs" / f"{slug}.json", brief), (VIDEO / "products" / f"{slug}.json", product)]:
        path.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")


# the two sides named by what changed, where "Before / After" says less
LABELS = {
    "change-key": ["Original", "3 semitones lower"], "sped-up-slowed-reverb": ["Original", "Sped up"],
"video-volume-booster": ["Too quiet", "Louder"],
    "remove-background-noise": ["With hum", "Clean"], "remove-silence-from-video": ["With pauses", "Pauses cut"],
    "audio-cutter": ["Whole song", "Your piece"], "remove-audio-from-video": ["With sound", "Muted"],
    "fade-video": ["Abrupt", "Faded"], "boomerang-video": ["Clip", "Boomerang"], "reverse-video": ["Clip", "Reversed"],
    "loop-video": ["Once", "Looped"], "blur-background-video": ["Wide", "Vertical, blurred fill"],
    "add-border-to-video": ["Wide", "Whole, with a border"], "crop-video": ["Wide", "Cropped"],
    "video-filters": ["Original", "Filtered"], "video-speed": ["Original", "4× faster"], "rotate-video": ["Sideways", "Upright"],
}


# the result is the tool's own screen (a table, a key, a timeline): the hook opens on that screen,
# taken from the recording at a mark (Rustam: «сразу интерфейс можно», «сразу инфо… поверх»)
STILL = {"video-info": ("end", "What's in this file"), "key-finder": ("end", "The key, found"),
         "video-editor": ("end", "Your clips, on a timeline")}


def still(slug: str, mark: str, label: str) -> dict | None:
    cap = VIDEO / "assets" / f"capture-{slug}-run-916"
    meta = load(cap.with_suffix(".json"), {})
    at = meta.get("analysis", {}).get("marks", {}).get(mark)
    if at is None or not cap.with_suffix(".mp4").exists():
        return None
    out = VIDEO / FIX / "out" / f"{slug}.png"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{max(0, at - 0.2):.2f}", "-i", str(cap.with_suffix(".mp4")), "-frames:v", "1", str(out)], check=True)
    return {"kind": "image", "after": f"{FIX}/out/{slug}.png", "labels": ["", label]}


def proof(slug: str, row: list) -> dict | None:
    """What the run made, as the hook's `show` (rule 2: the example first): the download typed by
    ffprobe, beside the input it came from. None when the tool saved nothing to show."""
    if slug in STILL:
        return still(slug, *STILL[slug])
    raw = VIDEO / FIX / "out" / f"{slug}.bin"
    if not raw.exists() or raw.stat().st_size < 40:
        return None
    pr = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=format_name:stream=codec_type", "-of", "json", str(raw)], capture_output=True, text=True, check=False)
    info = json.loads(pr.stdout or "{}")
    fmt = info.get("format", {}).get("format_name", "")
    kinds = {st.get("codec_type") for st in info.get("streams", [])}
    src = INPUT_FOR.get(slug, INPUTS[row[7]])[0]
    if slug == "remove-audio-from-video":
        # the point is the sound leaving: its wave, then nothing
        return {"kind": "audio", "before": src, "after": f"{FIX}/silence.wav", "labels": ["With sound", "Muted"]}
    ext_in = Path(src).suffix[1:].upper()
    if fmt in ("srt", "webvtt"):
        text = [ln.strip() for ln in raw.read_text(errors="ignore").splitlines() if ln.strip() and "-->" not in ln and not ln.strip().isdigit() and ln.strip() != "WEBVTT"]
        return {"kind": "captions", "before": src, "text": text[:6], "labels": ["", "Subtitles"]}
    if slug in SOUND_ONLY:
        out = VIDEO / FIX / "out" / f"{slug}.m4a"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-vn", "-c:a", "aac", "-b:a", "160k", str(out)], check=True)
        lab = ["Before", "After"]
        if slug == "normalize-audio":
            # the point is a number: the loudness, measured, before and after
            lab = [f"Too quiet · {lufs(VIDEO / src):.0f} LUFS", f"{lufs(out):.0f} LUFS"]
        return {"kind": "audio", "before": src, "after": f"{FIX}/out/{out.name}", "labels": lab}
    if "video" in kinds and fmt != "image2":
        out = VIDEO / FIX / "out" / f"{slug}.mp4"
        # every output plays as an mp4 in the film (a GIF too), its own name kept on the label
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-t", "12", "-an", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", str(out)], check=True)
        ext_out = "GIF" if fmt == "gif" else "MP4"
        lab = [ext_in, ext_out] if ext_in != ext_out and fmt == "gif" else ["Before", "After"]
        # a sound made into a video has no picture before, an editor's export looks like its input:
        # the after alone
        # an overlay that is the whole point reads in the after alone, big (Rustam: «достаточно 1 видео»)
        if slug in ("video-editor", "video-progress-bar"):
            if slug == "video-progress-bar":
                return {"kind": "video", "after": f"{FIX}/out/{slug}.mp4", "labels": ["", "Progress bar"]}
            return {"kind": "video", "after": f"{FIX}/out/{slug}.mp4", "labels": ["", "Your film"]}
        if row[7] == "audio":
            return {"kind": "video", "after": f"{FIX}/out/{slug}.mp4", "labels": ["", "Your sound, as a video"]}
        # a shorter result loops under its source instead of freezing on its last frame
        d_in, d_out = media_secs(VIDEO / src), media_secs(out)
        if 0 < d_out < 0.8 * min(d_in, 12):
            looped = out.with_name(f"{slug}-loop.mp4")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-stream_loop", "-1", "-i", str(out), "-t", f"{min(d_in, 12):.2f}", "-c", "copy", str(looped)], check=True)
            looped.replace(out)
        inputs = INPUT_FOR.get(slug, INPUTS[row[7]])
        if len(inputs) > 1 and row[7] in ("clips", "image"):
            # several clips or photos in, one film out: the count and the length say it
            lab = [f"{len(inputs)} {'clips' if row[7] == 'clips' else 'photos'}", f"{'One frame' if slug in ('split-screen-video', 'video-collage') else 'One film'} · {clock(media_secs(raw))}"]
        if slug in DURATIONS:
            # a cut is not seen in two stills: the lengths say it (`studio proof` refused 0.997 alike)
            a, b = media_secs(VIDEO / src), media_secs(raw)
            lab = [clock(a), f"{clock(b)} · −{a - b:.1f} s" if b < a else f"{clock(b)} · ×{b / a:.0f}"]
        if slug in SIZES:
            lab = [f"{dims_of(VIDEO / src)} · {size_of(VIDEO / src)}", f"{dims_of(raw)} · {size_of(raw)} · {pct(VIDEO / src, raw)}"]
        dims = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(out)], capture_output=True, text=True, check=False).stdout.strip().split(",")
        tall_out = len(dims) == 2 and int(dims[1]) > int(dims[0])
        # a tall result beside its source, not squeezed under it
        return {"kind": "video", "before": src, "after": f"{FIX}/out/{slug}.mp4", "labels": lab, **({"row": True} if tall_out else {})}
    if "audio" in kinds:
        ext_out = {"mp3": "MP3", "wav": "WAV", "ogg": "OGG"}.get(fmt.split(",")[0], "")
        out = VIDEO / FIX / "out" / f"{slug}.{(ext_out or 'm4a').lower()}"
        out.write_bytes(raw.read_bytes())
        lab = [ext_in, ext_out] if ext_out and ext_out != ext_in else ["Before", "After"]
        if ext_out and ext_out != ext_in:
            # two waves of one sound look alike: the size is what the format changed
            lab = [f"{lab[0]} · {size_of(VIDEO / src)}", f"{lab[1]} · {size_of(raw)}"]
        return {"kind": "audio", "before": src, "after": f"{FIX}/out/{out.name}", "labels": lab}
    if fmt == "image2" or "png" in fmt or "mjpeg" in fmt:
        out = VIDEO / FIX / "out" / f"{slug}.png"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-frames:v", "1", str(out)], check=True)
        return {"kind": "video", "before": src, "after": f"{FIX}/out/{slug}.png", "labels": ["Before", "After"]}
    return None


# tools whose point is a number (pixels, megabytes): the labels say it (Rustam: «размеры и проценты сжатия»)
SIZES = {"resize-video", "video-compressor"}


# tools that take time out: the result is shorter, which only numbers show
DURATIONS = {"cut-part-of-video", "video-trimmer", "remove-silence-from-video", "loop-video"}


def clock(t: float) -> str:
    return f"{int(t // 60)}:{t % 60:04.1f}"


def lufs(p: Path) -> float:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(p), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True, check=False)
    tail = r.stderr.rsplit("Summary:", 1)[-1]
    for line in tail.splitlines():
        if line.strip().startswith("I:"):
            return float(line.split()[1])
    return float("nan")


def media_secs(p: Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)], capture_output=True, text=True, check=False)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return 0.0


def dims_of(p: Path) -> str:
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", str(p)], capture_output=True, text=True, check=False)
    return r.stdout.strip().replace("x", "×")


def pct(a: Path, b: Path) -> str:
    n = round(100 * (b.stat().st_size / a.stat().st_size - 1))
    return f"{'+' if n > 0 else '−'}{abs(n)}%"


def size_of(p: Path) -> str:
    # the tools count in 1024s (17.4 MB on screen for 18.2e6 bytes): the label must say the same number
    n = p.stat().st_size
    return f"{n / 2**20:.1f} MB" if n >= 2**20 else f"{round(n / 2**10)} KB"


# tools whose result is a sound: the film plays it out loud, before then after, while the voice is
# silent (Rustam, 6 Dec: «звуковые результаты надо чтоб слышно было… в это время можно молчать»)
HEAR = {"video-volume-booster", "remove-background-noise", "normalize-audio", "change-key", "sped-up-slowed-reverb",
        "remove-audio-from-video", "remove-silence-from-video", "add-music-to-video", "audio-joiner"}
HEAR_EACH = {"remove-silence-from-video": 4.0, "audio-joiner": 3.0, "remove-background-noise": 2.8}
# where the difference lives: noise is masked by speech and plain in a pause (talk.mp4: line 1 ends
# at 3.4 s, line 2 starts at 5.0 s)
HEAR_FROM = {"remove-background-noise": 2.0}


def has_audio(path: Path) -> bool:
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=False)
    return bool(r.stdout.strip())


def heard(slug: str, row: list, sh: dict | None) -> dict | None:
    if slug not in HEAR or not sh:
        return None
    src = INPUT_FOR.get(slug, INPUTS[row[7]])[0]
    before = sh["before"] if sh.get("kind") == "audio" else src
    after = sh["after"] if sh.get("kind") == "audio" else f"{FIX}/out/{slug}.bin"
    if not has_audio(VIDEO / before):
        before = f"{FIX}/silence.wav"
    return {"before": before, "after": after, "each": HEAR_EACH.get(slug, 2.4), "from": HEAR_FROM.get(slug, 0.0)}


def labelled(slug: str, sh: dict | None) -> dict | None:
    if sh and slug in LABELS and sh["kind"] != "captions" and slug not in SIZES | DURATIONS and not any(c.isdigit() for c in "".join(sh.get("labels", []))):
        sh["labels"] = LABELS[slug]
    if sh and slug == "video-converter":
        sh["labels"] = [f"MOV · {size_of(VIDEO / sh['before'])} · won't play", f"MP4 · {size_of(VIDEO / sh['after'])} · plays everywhere"]
    if sh and slug == "sped-up-slowed-reverb":
        # how much faster, measured from the two lengths (rule 13)
        r = media_secs(VIDEO / sh["before"]) / media_secs(VIDEO / sh["after"])
        sh["labels"] = ["Original", f"Sped up · {r:.2f}×"]
    return sh


def build(slug: str) -> tuple[bool, str]:
    logs = FACTORY / "logs"
    logs.mkdir(exist_ok=True)
    t0 = time.time()
    with open(logs / f"{slug}.log", "w") as log:
        r = subprocess.run(["nice", str(STUDIO), "tool-demo", "video", slug], cwd=REPO, stdout=log, stderr=subprocess.STDOUT, timeout=900, check=False)
    tail = (logs / f"{slug}.log").read_text().strip().splitlines()[-1:] or [""]
    return r.returncode == 0, f"{time.time() - t0:.0f}s {tail[0][:160] if r.returncode else ''}"


def queue() -> dict:
    """The running batch, for the review page: which films are rebuilt, which one now, which wait.
    `queue.json` is written by `draft`; done and failed come from its log, `[k/N] slug: ok|FAILED`."""
    q = load(FACTORY / "queue.json", None)
    if not q:
        return {}
    done, secs = {}, []
    log = FACTORY / "logs" / "batch.log"
    for line in (log.read_text().splitlines() if log.exists() else []):
        m = re.match(r"\[\d+/\d+\] ([\w-]+): (ok|FAILED) (\d+)s", line)
        if m:
            done[m.group(1)] = m.group(2)
            secs.append(int(m.group(3)))
    try:
        os.kill(q["pid"], 0)
        alive = True
    except OSError:
        alive = False
    left = [s for s in q["slugs"] if s not in done]
    avg = sum(secs) / len(secs) if secs else 60
    return {"started": q["started"], "total": len(q["slugs"]), "done": len(q["slugs"]) - len(left), "alive": alive,
            "now": left[0] if alive and left else None, "waiting": left[1:] if alive else [],
            "eta_min": round(avg * len(left) / 60) if alive else 0, "failed": [k for k, v in done.items() if v == "FAILED"]}


def status() -> dict:
    reviews = load(FACTORY / "reviews.json", {})
    reg = load(FACTORY / "films.json", {})
    t = names()
    out = {}
    for slug in tools():
        brief = load(VIDEO / "briefs" / f"{slug}.json", None)
        films = {}
        for tag, fmt in FORMATS.items():
            f = VIDEO / "out" / f"{slug}-{tag}.mp4"
            if f.exists():
                films[fmt] = {"file": str(f.relative_to(REPO)), "at": time.strftime("%Y-%m-%d %H:%M", time.localtime(f.stat().st_mtime)), "mb": round(f.stat().st_size / 1e6, 1)}
        site = REPO / "public/video/tools" / f"{slug}-16x9.mp4"
        if not site.exists():
            site = REPO / "public/video/tools" / f"{slug}-916.mp4"
        rv = reviews.get(slug, {})
        if not brief:
            state = "manual" if slug in MANUAL else "none"
        elif not films:
            log = FACTORY / "logs" / f"{slug}.log"
            # a log still being written is a build in progress, not a failure
            state = "brief" if not log.exists() else "building" if time.time() - log.stat().st_mtime < 120 else "failed"
        elif rv.get("verdict") in ("yes", "no"):
            state = {"yes": "approved", "no": "rejected"}[rv["verdict"]]
        else:
            state = "draft" if brief.get("draft") else "final"
        out[slug] = {
            "name": t.get(slug, {}).get("name", slug), "url": f"https://life2film.com/tools/{slug}/",
            "state": state, "brief": ("draft" if brief.get("draft") else "hand") if brief else None,
            "films": films, "on_site": site.exists(), "review": rv,
            "youtube": (brief or {}).get("youtube", {}),
            # where it went out: [{channel, url, at}] — written by the publisher, kept across rebuilds
            "placements": reg.get(slug, {}).get("placements", []),
        }
    (FACTORY / "films.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    q = queue()
    for slug, v in out.items():
        v["queue"] = "now" if slug == q.get("now") else (q["waiting"].index(slug) + 1) if slug in q.get("waiting", []) else None
    return {"films": out, "queue": q}


def cmd_status() -> None:
    s = status()["films"]
    counts: dict = {}
    for slug, v in s.items():
        counts[v["state"]] = counts.get(v["state"], 0) + 1
        print(f"{v['state']:9} {slug:28} {' '.join(v['films'])}{'  site' if v['on_site'] else ''}  {v['review'].get('comment', '')[:60]}")
    print(" · ".join(f"{k} {n}" for k, n in sorted(counts.items())))


def cmd_draft(slugs: list[str]) -> None:
    rows = load(FACTORY / "drafts.json", {})
    photos()
    todo = slugs or [s for s in tools() if s in rows and not (VIDEO / "briefs" / f"{s}.json").exists()]
    (FACTORY / "queue.json").write_text(json.dumps({"pid": os.getpid(), "started": time.strftime("%Y-%m-%d %H:%M"), "slugs": todo}) + "\n")
    for k, slug in enumerate(todo, 1):
        brief = load(VIDEO / "briefs" / f"{slug}.json", None)
        if brief and not brief.get("draft"):
            print(f"[{k}/{len(todo)}] {slug}: hand-written brief, built as is")
        elif slug in rows:
            write_draft(slug, rows[slug])
        else:
            print(f"[{k}/{len(todo)}] {slug}: no draft row, skipped")
            continue
        # a new draft is recorded fresh
        for tag in ("916", "169"):
            cap = VIDEO / "assets" / f"capture-{slug}-run-{tag}.mp4"
            if brief is None and cap.exists():
                cap.rename(cap.with_suffix(".old.mp4"))
        try:
            ok, info = build(slug)
            # rule 2, the example first: the run's real output goes into the hook, and the film is
            # rendered again (the recording is cached, so only the render repeats)
            b = load(VIDEO / "briefs" / f"{slug}.json", {})
            if ok and b.get("draft") and slug in rows:
                sh = labelled(slug, proof(slug, rows[slug]))
                hear = heard(slug, rows[slug], sh)
                if sh and (b["hook"].get("show") != sh or b["hook"].get("hear") != hear):
                    b["hook"]["show"] = sh
                    if hear:
                        b["hook"]["hear"] = hear
                    (VIDEO / "briefs" / f"{slug}.json").write_text(json.dumps(b, indent=1, ensure_ascii=False) + "\n")
                    ok, info2 = build(slug)
                    info = f"{info} + show {info2}"
            if ok:
                # the engine's own judge (`studio proof`): does the example show or sound a difference?
                pr = subprocess.run([str(STUDIO), "proof", "video", f"{slug}-916"], cwd=REPO, capture_output=True, text=True, check=False)
                try:
                    v = json.loads(pr.stdout)[0]["proof"]
                    info += f"  proof {'ok' if v['ok'] else 'REFUSED'}: {v['why']}"
                except (ValueError, IndexError, KeyError):
                    info += f"  proof ?: {pr.stderr.strip()[:120]}"
        except subprocess.TimeoutExpired:
            ok, info = False, "timeout 900s"
        print(f"[{k}/{len(todo)}] {slug}: {'ok' if ok else 'FAILED'} {info}", flush=True)
        status()


PAGE = (FACTORY / "review.html")


class Review(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code: int, body: bytes, ctype: str) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        u = urlparse(self.path)
        if u.path == "/":
            return self.send(200, PAGE.read_bytes(), "text/html; charset=utf-8")
        if u.path == "/films.json":
            return self.send(200, json.dumps(status()).encode(), "application/json")
        if u.path == "/file":
            rel = parse_qs(u.query).get("p", [""])[0]
            f = (REPO / rel).resolve()
            if not (str(f).startswith(str(VIDEO / "out")) or str(f).startswith(str(REPO / "public/video"))) or not f.is_file():
                return self.send(404, b"not found", "text/plain")
            size = f.stat().st_size
            start, end = 0, size - 1
            rng = self.headers.get("Range")
            if rng and rng.startswith("bytes="):
                a, _, b = rng[6:].partition("-")
                start = int(a or 0)
                # a slice at a time: a page of 45 films must not pull 45 whole files at once
                end = min(int(b) if b else size - 1, start + 2_000_000, size - 1)
            with open(f, "rb") as fh:
                fh.seek(start)
                body = fh.read(end - start + 1)
            self.send_response(206 if rng else 200)
            self.send_header("Content-Type", mimetypes.guess_type(f.name)[0] or "application/octet-stream")
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Content-Length", str(len(body)))
            if rng:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.end_headers()
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass  # the browser moved on to another range
            return
        self.send(404, b"not found", "text/plain")

    def do_POST(self) -> None:
        if self.path != "/review":
            return self.send(404, b"", "text/plain")
        d = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        slug = d.get("slug")
        if slug not in tools():
            return self.send(400, b"unknown slug", "text/plain")
        p = FACTORY / "reviews.json"
        rv = load(p, {})
        rv[slug] = {"verdict": d.get("verdict", ""), "comment": d.get("comment", ""), "at": time.strftime("%Y-%m-%d %H:%M")}
        p.write_text(json.dumps(rv, indent=1, ensure_ascii=False) + "\n")
        self.send(200, b"{}", "application/json")


def cmd_site(slugs: list[str]) -> None:
    """Put the 9:16 drafts on the site: a light copy (540x960) and a poster per tool, listed in
    src/lib/tool-shorts.json, which the tool page reads for its right column."""
    pub = REPO / "public" / "video" / "tools"
    pub.mkdir(parents=True, exist_ok=True)
    listed = REPO / "src" / "lib" / "tool-shorts.json"
    shorts = load(listed, {})
    for slug in slugs:
        src = VIDEO / "out" / f"{slug}-916.mp4"
        if not src.exists():
            print(f"{slug}: no film", flush=True)
            continue
        mp4, poster = pub / f"{slug}-916.mp4", pub / f"{slug}-916-poster.jpg"
        # the engine's web preset (studio web: 960 long side, crf 31, AAC 64k, faststart, refuses > 25 MiB);
        # the poster at 4 s is the example (before/after), not the problem: it is what the film promises
        r = subprocess.run([str(STUDIO), "web", "video", f"{slug}-916", "--poster-at", "4.0"], cwd=REPO, capture_output=True, text=True, check=False)
        if r.returncode != 0:
            print(f"{slug}: studio web refused: {(r.stderr or r.stdout).strip()[:200]}", flush=True)
            continue
        shutil.copyfile(VIDEO / "out/web" / f"{slug}-916.mp4", mp4)
        shutil.copyfile(VIDEO / "out/web" / f"{slug}-916-poster.jpg", poster)
        secs = round(media_secs(mp4), 1)
        shorts[slug] = {**shorts.get(slug, {}), "seconds": secs, "uploaded": shorts.get(slug, {}).get("uploaded", time.strftime("%Y-%m-%d"))}
        print(f"{slug}: {secs}s {mp4.stat().st_size // 1024} KB", flush=True)
    listed.write_text(json.dumps(dict(sorted(shorts.items())), indent=1) + "\n")
    # the registry remembers when and where each film went up: the next session reads the tool's
    # numbers before and after that date (analytics placement tool-<slug>-short, video_played)
    reg_p = FACTORY / "films.json"
    reg = load(reg_p, {})
    for slug in slugs:
        if slug in shorts and slug in reg:
            pl = reg[slug].setdefault("placements", [])
            if not any(x.get("channel") == "site" for x in pl):
                pl.append({"channel": "site", "where": f"right column, {reg[slug].get('url', '')}", "analytics": f"tool-{slug}-short",
                           "at": time.strftime("%Y-%m-%d"), "status": "published"})
    reg_p.write_text(json.dumps(reg, indent=1, ensure_ascii=False) + "\n")


def cmd_youtube(slugs: list[str]) -> None:
    """Prepare the Shorts for YouTube, publish nothing: a description per film and a queue script of
    private uploads (yt_upload.py, 5 a day by quota). Which channel is Rustam's call (YT_ACCOUNT)."""
    out = FACTORY / "youtube"
    out.mkdir(exist_ok=True)
    lines = ["#!/usr/bin/env bash", "# Private uploads of the tool Shorts; `publish ID` opens one. 5 a day (quota 10k, upload 1600).",
             "# YT_ACCOUNT=<channel token name> bash video/factory/youtube-queue.sh [first] [count]", "set -euo pipefail",
             'cd ~/startups/active/life2film/video-analyzer', 'acct=${YT_ACCOUNT:+--account $YT_ACCOUNT}',
             'first=${1:-1}; count=${2:-5}; i=0', 'up() { i=$((i+1)); [ "$i" -lt "$first" ] && return 0; [ "$i" -ge $((first+count)) ] && exit 0; uv run scripts/yt_upload.py $acct upload "$@"; }']
    for slug in slugs:
        b = load(VIDEO / "briefs" / f"{slug}.json", {})
        film = VIDEO / "out" / f"{slug}-916.mp4"
        if not b or not film.exists():
            continue
        yt = b.get("youtube", {})
        title = f"{yt.get('title', slug)} #shorts"[:100]
        url = f"https://life2film.com/tools/{slug}/"
        desc = (f"{yt.get('description', '')}\n\nTry it free: {url}\nRuns in your browser: the file never leaves your computer, nothing is uploaded.\n\n"
                # the signature links the tool too: with the home page there, half the clicks from a tool
                # short landed on / instead of the tool it shows (analytics, 30 Nov-6 Dec 2026)
                f"Edited automatically by Life2Film — AI Video Maker · {url}\n")
        (out / f"{slug}.md").write_text(desc)
        tags = ",".join(yt.get("tags", []) + ["shorts", "life2film"])
        lines.append(f"up {film} --title {json.dumps(title)} --description-file {out / (slug + '.md')} --tags {json.dumps(tags)} --privacy private --playlist 'Life2Film tools' --no-outro 'ends on its own Life2Film end card'")
    q = FACTORY / "youtube-queue.sh"
    q.write_text("\n".join(lines) + "\n")
    q.chmod(0o755)
    print(f"{len(lines) - 8} uploads in {q}", flush=True)


def cmd_serve(port: int) -> None:
    print(f"review page: http://127.0.0.1:{port}/", flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), Review).serve_forever()


if __name__ == "__main__":
    a = sys.argv[1:] or ["status"]
    if a[0] == "status":
        cmd_status()
    elif a[0] == "draft":
        cmd_draft(a[1:])
    elif a[0] == "site":
        cmd_site(a[1:])
    elif a[0] == "youtube":
        cmd_youtube(a[1:])
    elif a[0] == "serve":
        cmd_serve(int(a[1]) if len(a) > 1 else 4400)
    else:
        sys.exit(__doc__)
