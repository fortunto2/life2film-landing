#!/usr/bin/env python3
"""Briefs and capture scenarios for the "your 2026 in one video" film of holiday-video-maker
(Rustam, 2026-12-18: "the video should be made like a video of the year").

    python3 video/factory/year_film.py write [lang …]   # briefs/ + products/ for en, ru (default)
    python3 video/factory/year_film.py show  [lang …]   # after the first build: the run's output into hook.show

Then `studio tool-demo video holiday-video-maker[-<lang>]`. Footage is the twelve drawn month shots
from year_fixtures.py; the film's example is the tool's own real output from the capture."""
import json
import subprocess
import sys
from pathlib import Path

VIDEO = Path(__file__).resolve().parent.parent
REPO = VIDEO.parent
FIX = "assets/fixtures"
SHOTS = [f"{FIX}/year/m{i:02d}.jpg" for i in range(1, 13)]
SLUG = "holiday-video-maker"

COPY = {
    "en": {
        "url": "https://life2film.com/tools/holiday-video-maker/",
        "problem": ("Your year, lost in your phone?", "Twelve months of photos, and nobody will ever scroll back to January.", "A year nobody scrolls"),
        "hook": ("Your 2026 in 30 seconds", "12", "months", "Your 2026 in thirty seconds. January to December, every cut on the beat.", ["12 photos", "One film"]),
        "steps": [("Drop twelve photos, one for every month.", "Drop 12 months"),
                  ("Write your title and the last line: Happy New Year 2027.", "Add your title"),
                  ("One tap, and the year is cut to the music.", "Cut to the music")],
        "title": "My 2026", "endLine": "Happy New Year 2027",
        "end": ("Free in your browser at life2film.com. Or let the Life2Film iPhone app make your year film by itself.", "Free · private · nothing uploaded"),
        "trust": ["Free", "Private", "Nothing uploaded", "iPhone app makes it for you"],
        "yt": ("Your 2026 in one video: free year recap maker", "Turn twelve photos into a year-in-review video cut to music, free, in your browser. Happy New Year 2027."),
    },
    "ru": {
        "url": "https://life2film.com/ru/tools/holiday-video-maker/",
        "problem": ("Твой год потерялся в телефоне?", "Двенадцать месяцев фото, и до января уже никто не долистает.", "Год, который никто не листает"),
        "hook": ("Твой 2026 за 30 секунд", "12", "месяцев", "Твой 2026 за тридцать секунд. С января по декабрь, каждая склейка в бит.", ["12 фото", "Один фильм"]),
        "steps": [("Закинь двенадцать фото, по одному на месяц.", "12 месяцев"),
                  ("Напиши заголовок и последнюю строку: С Новым 2027 годом.", "Твой заголовок"),
                  ("Одно касание, и год нарезан под музыку.", "Нарезка под музыку")],
        "title": "Мой 2026", "endLine": "С Новым 2027 годом!",
        "end": ("Бесплатно в браузере на life2film.com. Или пусть приложение Life2Film на iPhone само соберёт фильм твоего года.", "Бесплатно · приватно · без загрузки"),
        "trust": ["Бесплатно", "Приватно", "Ничего не загружается", "Приложение на iPhone соберёт само"],
        "yt": ("Твой 2026 в одном видео: фильм года онлайн, бесплатно", "Двенадцать фото в видео-итоги года под музыку, бесплатно, в браузере. С Новым 2027 годом!"),
    },
}


def slug_of(lang: str) -> str:
    return SLUG if lang == "en" else f"{SLUG}-{lang}"


def write(lang: str) -> None:
    c = COPY[lang]
    slug = slug_of(lang)
    brief = {
        "draft": False, "url": c["url"], "voice": "lib:voices/draft-samantha", "formats": ["9:16", "16:9"], "fixtures": [],
        "problem": {"text": c["problem"][0], "line": c["problem"][1], "icon": "clock", "scene": {"kind": "many", "label": c["problem"][2], "pics": [SHOTS[i] for i in (0, 3, 6, 9, 11)]}},
        "hook": {"text": c["hook"][0], "value": c["hook"][1], "unit": c["hook"][2], "line": c["hook"][3]},
        "steps": [
            {"line": c["steps"][0][0], "text": c["steps"][0][1], "icon": "drop", "from": "drop", "to": "edit"},
            {"line": c["steps"][1][0], "text": c["steps"][1][1], "icon": "spark", "from": "edit", "to": "run"},
            {"line": c["steps"][2][0], "text": c["steps"][2][1], "icon": "music", "from": "run", "to": "end"},
        ],
        "end": {"line": c["end"][0], "text": c["end"][1]},
        "trust": c["trust"],
        "music": {"file": "lib:music/beat-128.m4a", "gain": 0.12},
        "youtube": {"title": c["yt"][0], "description": c["yt"][1], "tags": ["year in review video", "2026 recap", "new year video", "free", "no upload"], "links": [c["url"]]},
    }
    if lang != "en":
        brief["lang"] = lang  # the voice speaks it, captions listen in it
    steps = [
        {"only": "[data-film=subject], .tool"},
        {"wait": 600, "mark": "drop"},
        {"files": "[data-film=subject] input[type=file]", "at": "#drop", "set": SHOTS},
        {"wait": 1800, "mark": "edit"},
        {"type": "#title", "text": c["title"]},
        {"type": "#endLine", "text": c["endLine"]},
        {"wait": 900, "mark": "run"},
        {"download": "#run", "save": f"{FIX}/out/{slug}.bin", "timeout": 120000, "optional": True},
        {"settle": 120000, "mark": "saved"},
        {"wait": 1600, "mark": "end"},
    ]
    product = {"name": "Christmas and New Year Video Maker", "brand": "life2film", "platform": "web", "site": c["url"],
               "demo": {"web": {"url": c["url"], "scenarios": {"run": {"must_work": True, "viewport": {"9:16": [470, 665, 2], "16:9": [960, 540, 2]}, "steps": steps}}}}}
    for path, doc in [(VIDEO / "briefs" / f"{slug}.json", brief), (VIDEO / "products" / f"{slug}.json", product)]:
        path.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    print("wrote", slug)


def show(lang: str) -> None:
    c, slug = COPY[lang], slug_of(lang)
    raw = VIDEO / FIX / "out" / f"{slug}.bin"
    out = VIDEO / FIX / "out" / f"{slug}.mp4"
    # the real 26 s run, played 3x so all twelve months pass in the hook's few seconds
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-an", "-vf", "setpts=PTS/3,scale=trunc(iw/2)*2:trunc(ih/2)*2", "-r", "30", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", str(out)], check=True)
    sheet = VIDEO / FIX / "year/all.jpg"
    from PIL import Image
    ims = [Image.open(VIDEO / p).resize((270, 480)) for p in SHOTS]
    s = Image.new("RGB", (270 * 3, 480 * 4))
    for i, im in enumerate(ims):
        s.paste(im, ((i % 3) * 270, (i // 3) * 480))
    s.save(sheet, quality=88)
    bp = VIDEO / "briefs" / f"{slug}.json"
    b = json.loads(bp.read_text())
    b["hook"]["show"] = {"kind": "video", "before": f"{FIX}/year/all.jpg", "after": f"{FIX}/out/{slug}.mp4", "labels": c["hook"][4], "row": True}
    bp.write_text(json.dumps(b, indent=1, ensure_ascii=False) + "\n")
    print("show set", slug)


if __name__ == "__main__":
    cmd, langs = sys.argv[1], sys.argv[2:] or ["en", "ru"]
    for lg in langs:
        {"write": write, "show": show}[cmd](lg)
