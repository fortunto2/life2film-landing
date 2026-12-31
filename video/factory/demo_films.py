#!/usr/bin/env python3
"""Demo films of the dated tools, the map and the winter tools, in every language the tool has a page in.

    python3 video/factory/demo_films.py list
    python3 video/factory/demo_films.py record [slug|slug-lang …]  # only the live page at work, to look at first
    python3 video/factory/demo_films.py build [slug|slug-lang …]   # film: record the live page, voice, render
    python3 video/factory/demo_films.py site  [slug|slug-lang …]   # public/video/tools/<slug>/ + src/lib/tool-shorts.json

The voice is Rustam's own (`lib:voices/rustam-ads`, his word of 2026-12-26). His standing permission for
ElevenLabs takes covers projects of the studio space, so the films are built in
`studio-space/projects/life2film-tool-demos`; this file is the source of their briefs and recordings.
Inputs come from scenery_fixtures.py: run it first. A page that is not live yet is recorded from a preview of
the build: DEMO_SITE=http://localhost:4321 (only the camera goes there, the film names the real address)."""
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import factory as F  # ty: ignore[import-not-found]  the script's own folder is on the path when it runs, not when it is checked from the root

SPACE = Path.home() / "startups/studio-space/projects/life2film-tool-demos"
STUDIO = shutil.which("studio") or str(F.STUDIO)
SC = "assets/fixtures/scenery"
VOICE = "lib:voices/rustam-ads"
YEAR = [f"{SC}/year/IMG_{m:02d}14.jpg" for m in range(1, 13)]
TRIP = [f"{SC}/trip/IMG_{2400 + i}.jpg" for i in range(1, 10)]
DAYS = [f"{SC}/days/IMG_{3100 + i}.mp4" for i in range(1, 11)]

NAME = {"travel-map-video": "Travel Map Video", "year-recap-video-maker": "Year Recap Video Maker",
        "one-second-a-day-video-maker": "One Second a Day", "travel-video-maker": "Travel Video Maker",
        "photo-dump-video-maker": "Photo Dump Video Maker",
        "add-christmas-music-to-video": "Christmas Music for Video", "add-snow-to-video": "Add Snow to Video"}

# the problem's scene, without its label
SCENE = {
    "travel-map-video": {"kind": "many", "pics": [TRIP[i] for i in (0, 1, 3, 6, 8)]},
    "year-recap-video-maker": {"kind": "many", "pics": [YEAR[i] for i in (0, 4, 6, 7, 11)]},
    "one-second-a-day-video-maker": {"kind": "many", "pics": [TRIP[i] for i in (0, 4, 6, 3, 8)]},
    "travel-video-maker": {"kind": "many", "pics": [TRIP[i] for i in (0, 2, 3, 6, 8)]},
    "photo-dump-video-maker": {"kind": "many", "pics": [TRIP[i] for i in (4, 0, 5, 7, 8)]},
    "add-christmas-music-to-video": {"kind": "muted", "asset": f"{SC}/winter.mp4"},
    "add-snow-to-video": {"kind": "plain", "asset": f"{SC}/palm.mp4"},
}
# what stands beside the result; the map has no picture before it
BEFORE = {"year-recap-video-maker": f"{SC}/year.jpg", "travel-video-maker": f"{SC}/trip.jpg",
          "photo-dump-video-maker": f"{SC}/trip.jpg",
          "add-christmas-music-to-video": f"{SC}/winter.mp4", "add-snow-to-video": f"{SC}/palm.jpg"}
ICONS = {"travel-map-video": ("drop", "spark", "check"), "add-christmas-music-to-video": ("drop", "music"),
         "year-recap-video-maker": ("drop", "spark", "music"), "travel-video-maker": ("drop", "spark", "music"),
         "photo-dump-video-maker": ("drop", "spark", "music")}

# slug → lang → problem (heading, line, red label), hook (heading, value, unit, line, labels), steps (line, badge),
# type: what is typed on camera
COPY: dict[str, dict[str, dict[str, Any]]] = {
    "travel-map-video": {
        "en": {"problem": ("Seven cities in a year?", "Seven cities in one year. How do you show the whole route?", "Where was this?"),
               "hook": ("Your route draws itself", "7", "cities", "Your route draws itself on a map, city by city.", ["", "7 cities, one map"]),
               "steps": [("Type the cities, or paste the whole list.", "Type the cities"), ("Give it a title and pick a look.", "Add a title"), ("Save the video, ready to post.", "Save the video")],
               "type": ("Lisbon, Paris, Istanbul, Dubai, Bangkok, Tokyo, New York", "Our 2026")},
        "ru": {"problem": ("Семь городов за год?", "Семь городов за год. Как показать весь маршрут?", "Где это было?"),
               "hook": ("Маршрут рисует себя сам", "7", "городов", "Маршрут сам рисуется на карте, город за городом.", ["", "7 городов, одна карта"]),
               "steps": [("Введите города или вставьте список целиком.", "Введите города"), ("Добавьте заголовок и выберите вид карты.", "Заголовок"), ("Сохраните видео, его можно сразу выкладывать.", "Сохраните видео")],
               "type": ("Лиссабон, Париж, Стамбул, Дубай, Бангкок, Токио, Нью-Йорк", "Наш 2026")},
        "es": {"problem": ("¿Siete ciudades en un año?", "Siete ciudades en un año. ¿Cómo enseñas toda la ruta?", "¿Dónde era esto?"),
               "hook": ("La ruta se dibuja sola", "7", "ciudades", "La ruta se dibuja sola en el mapa, ciudad por ciudad.", ["", "7 ciudades, un mapa"]),
               "steps": [("Escribe las ciudades o pega la lista entera.", "Escribe las ciudades"), ("Ponle un título y elige el mapa.", "Ponle título"), ("Guarda el video, listo para publicar.", "Guarda el video")],
               "type": ("Lisboa, París, Estambul, Dubái, Bangkok, Tokio, Nueva York", "Nuestro 2026")},
        "pt": {"problem": ("Sete cidades em um ano?", "Sete cidades em um ano. Como mostrar a rota inteira?", "Onde foi isso?"),
               "hook": ("A rota se desenha sozinha", "7", "cidades", "A rota se desenha sozinha no mapa, cidade por cidade.", ["", "7 cidades, um mapa"]),
               "steps": [("Digite as cidades ou cole a lista inteira.", "Digite as cidades"), ("Dê um título e escolha o mapa.", "Dê um título"), ("Salve o vídeo, pronto para postar.", "Salve o vídeo")],
               "type": ("Lisboa, Paris, Istambul, Dubai, Bangkok, Tóquio, Nova York", "Nosso 2026")},
        "id": {"problem": ("Tujuh kota dalam setahun?", "Tujuh kota dalam setahun. Bagaimana menunjukkan seluruh rutenya?", "Ini di mana?"),
               "hook": ("Rutenya tergambar sendiri", "7", "kota", "Rutenya tergambar sendiri di peta, kota demi kota.", ["", "7 kota, satu peta"]),
               "steps": [("Ketik nama kota, atau tempel seluruh daftarnya.", "Ketik kotanya"), ("Beri judul dan pilih tampilan peta.", "Beri judul"), ("Simpan videonya, siap diunggah.", "Simpan video")],
               "type": ("Lisbon, Paris, Istanbul, Dubai, Bangkok, Tokyo, New York", "2026 Kami")},
        "tr": {"problem": ("Bir yılda yedi şehir mi?", "Bir yılda yedi şehir. Bütün rotayı nasıl gösterirsin?", "Burası neresiydi?"),
               "hook": ("Rota kendi kendini çizer", "7", "şehir", "Rota haritada kendi kendini çizer, şehir şehir.", ["", "7 şehir, tek harita"]),
               "steps": [("Şehirleri yaz ya da listeyi olduğu gibi yapıştır.", "Şehirleri yaz"), ("Bir başlık ekle ve haritayı seç.", "Başlık ekle"), ("Videoyu kaydet, paylaşmaya hazır.", "Videoyu kaydet")],
               "type": ("Lizbon, Paris, İstanbul, Dubai, Bangkok, Tokyo, New York", "Bizim 2026")},
    },
    "year-recap-video-maker": {
        "en": {"problem": ("A year lost in your phone?", "A whole year in your phone, and nobody scrolls back to January.", "Who scrolls this far?"),
               "hook": ("Your year, month by month", "12", "months", "Your year in one film, month by month, cut to the music.", ["12 photos", "One film"]),
               "steps": [("Drop the photos in any order. The dates sort them.", "Drop your year"), ("The months are written for you. Change the title.", "Months, written"), ("One click, and it's cut to the beat.", "Cut to the music")],
               "type": ("Our 2026",)},
        "ru": {"problem": ("Год потерялся в телефоне?", "Целый год в телефоне, и до января никто не долистает.", "Кто долистает?"),
               "hook": ("Ваш год, месяц за месяцем", "12", "месяцев", "Ваш год в одном фильме, месяц за месяцем, под музыку.", ["12 фото", "Один фильм"]),
               "steps": [("Добавьте фото в любом порядке. Их расставят даты.", "Фото за год"), ("Месяцы подпишутся сами. Поменяйте заголовок.", "Месяцы подписаны"), ("Одно нажатие, и всё нарезано под музыку.", "Под музыку")],
               "type": ("Наш 2026",)},
        "es": {"problem": ("¿Un año perdido en el móvil?", "Un año entero en el móvil, y nadie vuelve hasta enero.", "¿Quién llega hasta aquí?"),
               "hook": ("Tu año, mes a mes", "12", "meses", "Tu año en una película, mes a mes, al ritmo de la música.", ["12 fotos", "Una película"]),
               "steps": [("Suelta las fotos en cualquier orden. Las fechas las ordenan.", "Suelta tu año"), ("Los meses se escriben solos. Cambia el título.", "Meses escritos"), ("Un clic, y queda cortado con la música.", "Al ritmo")],
               "type": ("Nuestro 2026",)},
        "pt": {"problem": ("Um ano perdido no celular?", "Um ano inteiro no celular, e ninguém volta até janeiro.", "Quem volta até aqui?"),
               "hook": ("Seu ano, mês a mês", "12", "meses", "Seu ano em um filme, mês a mês, no ritmo da música.", ["12 fotos", "Um filme"]),
               "steps": [("Solte as fotos em qualquer ordem. As datas organizam.", "Solte seu ano"), ("Os meses são escritos sozinhos. Mude o título.", "Meses escritos"), ("Um clique, e fica cortado no ritmo.", "No ritmo")],
               "type": ("Nosso 2026",)},
    },
    "one-second-a-day-video-maker": {
        "en": {"problem": ("A clip a day, and then what?", "You film something every day. Then the clips just sit there.", "Never watched"),
               "hook": ("One second a day", "1", "sec", "One second of every day, joined into one film.", ["", "10 days, one film"]),
               "steps": [("Drop the clips. The page finds the day each one was shot.", "Drop your clips"), ("The date goes on every day, and the days become one film.", "Days, joined")], "type": ("My August",)},
        "ru": {"problem": ("Снимаете каждый день?", "Вы снимаете каждый день, а ролики просто лежат.", "Никто не смотрит"),
               "hook": ("Секунда в день", "1", "сек", "По секунде от каждого дня, и всё это один фильм.", ["", "10 дней, один фильм"]),
               "steps": [("Добавьте ролики. Страница сама найдёт день съёмки.", "Добавьте ролики"), ("На каждом дне появится дата, и дни сложатся в фильм.", "Дни в фильме")], "type": ("Мой август",)},
        "pt": {"problem": ("Um clipe por dia, e depois?", "Você filma algo todo dia. Depois os clipes ficam parados.", "Ninguém assiste"),
               "hook": ("Um segundo por dia", "1", "seg", "Um segundo de cada dia, juntos em um só filme.", ["", "10 dias, um filme"]),
               "steps": [("Solte os clipes. A página encontra o dia de cada um.", "Solte os clipes"), ("A data aparece em cada dia, e os dias viram um filme.", "Dias juntos")], "type": ("Meu agosto",)},
    },
    "travel-video-maker": {
        "en": {"problem": ("Back home, photos unsorted?", "Back from a trip, and the photos never become a film?", "Still not sorted"),
               "hook": ("Your trip, day by day", "3", "days", "Your trip as one film, day by day, cut to the music.", ["9 photos", "One film"]),
               "steps": [("Drop the photos. They line up by the time you took them.", "Drop the trip"), ("Day one, day two: the captions write themselves.", "Days, captioned"), ("One click, and it's cut to the music.", "Cut to the music")],
               "type": ("Three days by the sea",)},
    },
    "photo-dump-video-maker": {
        "en": {"problem": ("A month of random photos?", "A whole month of random photos, and nowhere to post them?", "Still in the camera roll"),
               "hook": ("Your month, in seconds", "1", "sec", "Your month as one quick video, about a second a photo.", ["9 photos", "One video"]),
               "steps": [("Drop your camera roll. The page keeps one month.", "Drop the photos"), ("The month becomes the title. Change it if you like.", "Title, written"), ("One click, and it's cut to the music.", "Cut to the music")],
               "type": ("June, unfiltered",)},
    },
    "add-christmas-music-to-video": {
        "en": {"problem": ("A silent holiday video?", "A holiday video with no music in it?", "No music"),
               "hook": ("Now it's Christmas", "+1", "carol", "Now it's Christmas.", ["Silent", "With a carol"]),
               "steps": [("Drop your video in. It never leaves your computer.", "Drop a video"), ("Pick a carol. They are our own recordings, free to post.", "Pick a carol")], "type": ()},
        "ru": {"problem": ("Праздничное видео без звука?", "Праздничное видео, а музыки в нём нет?", "Без музыки"),
               "hook": ("Вот теперь праздник", "+1", "песня", "Вот теперь праздник.", ["Тишина", "С музыкой"]),
               "steps": [("Добавьте видео. Оно не покидает ваш компьютер.", "Добавьте видео"), ("Выберите мелодию. Записи наши, выкладывать можно свободно.", "Выберите мелодию")], "type": ()},
    },
    "add-snow-to-video": {
        "en": {"problem": ("No snow this winter?", "Winter, and not a single snowflake?", "Not a flake"),
               "hook": ("Let it snow", "+1", "snow", "Let it snow, even on a palm tree.", ["Before", "After"]),
               "steps": [("Drop a photo or a video in.", "Drop a photo"), ("Choose light snow or a blizzard, and save the video.", "Choose the snow")], "type": ()},
        "ru": {"problem": ("Зима без снега?", "Зима, а снега ни снежинки?", "Ни снежинки"),
               "hook": ("Пусть идёт снег", "+1", "снег", "Пусть идёт снег, даже на пальму.", ["До", "После"]),
               "steps": [("Добавьте фото или видео.", "Добавьте фото"), ("Выберите лёгкий снег или метель и сохраните видео.", "Выберите снег")], "type": ()},
    },
}


def films(wanted: list[str]) -> list[tuple[str, str]]:
    every = [(s, lg) for s, langs in COPY.items() for lg in langs]
    if unknown := set(wanted) - {key(s, lg) for s, lg in every}:
        sys.exit(f"no such film: {', '.join(sorted(unknown))}")
    return [(s, lg) for s, lg in every if not wanted or key(s, lg) in wanted]


def key(slug: str, lang: str) -> str:
    return slug if lang == "en" else f"{slug}-{lang}"


def recording(slug: str, lang: str) -> list:
    typed = COPY[slug][lang]["type"]
    pick = {"files": "[data-film=subject] input[type=file]", "at": "#drop"}
    many = {"year-recap-video-maker": YEAR, "travel-video-maker": TRIP, "photo-dump-video-maker": TRIP, "one-second-a-day-video-maker": DAYS}
    start = [{"only": "[data-film=subject]"}, {"wait": 700, "mark": "drop"}]
    if slug == "travel-map-video":
        middle = [{"focus": ["#addPlace", "#stops"]}, {"type": "#place", "text": typed[0] + "\n"},
                  # all seven found, or there is no film: the label says seven
                  {"until": "#stops li:nth-child(7)", "timeout": 8000}, {"wait": 1800}, {"focus": [".tool > .controls"], "mark": "edit"},
                  {"type": "#title", "text": typed[1]}, {"select": "#look", "value": "day"}, {"wait": 700}, {"select": "#look", "value": "night"}, {"wait": 900, "mark": "saving"}]
        # the drawing takes half a minute: the last step opens on «Saved», then on the map in motion
        return [*start, *middle, {"download": "#run", "save": f"assets/fixtures/out/{key(slug, lang)}.bin", "timeout": 240000},
                {"settle": 20000, "mark": "run"}, {"wait": 700}, {"focus": ["#preview"]}, {"wait": 5000, "mark": "end"}]
    elif slug in many:
        # the files land in the grid, then the title and the first picture, then the button
        middle = [{**pick, "set": many[slug]}, {"until": f"#items li:nth-child({len(many[slug])})", "timeout": 20000},
                  {"focus": ["#items"]}, {"wait": 1800}, {"focus": [".stage"], "mark": "edit"}, {"type": "#title", "text": typed[0]}, {"wait": 900}]
        if slug == "one-second-a-day-video-maker":
            middle += [{"select": "#track", "value": "coastline"}, {"wait": 500}]
            # clips show an empty square until their first picture is decoded: let all ten fill before the grid is named
            middle.insert(3, {"wait": 5000})
        middle += [{"focus": ["#items", "#run"]}]
    elif slug == "add-snow-to-video":
        middle = [{**pick, "set": [f"{SC}/palm.jpg"]}, {"wait": 500}, {"focus": ["#stage", "#density", "#run"]}, {"wait": 1000, "mark": "edit"}, {"select": "#density", "value": "light"}, {"wait": 900},
                  {"select": "#density", "value": "heavy"}, {"wait": 500}, {"select": "#size", "value": "large"}, {"wait": 1500}]
    else:
        middle = [{**pick, "set": [f"{SC}/winter.mp4"]}, {"wait": 800}, {"focus": ["#track", "#run"]}, {"wait": 600, "mark": "edit"}, {"select": "#track", "value": "jingle-bells"}, {"wait": 1200}]
    return [*start, *middle, {"wait": 400, "mark": "run"},
            {"download": "#run", "save": f"assets/fixtures/out/{key(slug, lang)}.bin", "timeout": 240000},
            {"settle": 20000, "mark": "saved"}, {"wait": 1800, "mark": "end"}]


def write(slug: str, lang: str) -> None:
    c, k = COPY[slug][lang], key(slug, lang)
    url = f"https://life2film.com/{'' if lang == 'en' else lang + '/'}tools/{slug}/"
    said = F.load(F.FACTORY / "l10n" / f"{lang}.json", {})
    end = said["photos-to-video"]
    spans = [("drop", "edit"), ("edit", "saving" if slug == "travel-map-video" else "run"), ("run", "end")] if len(c["steps"]) == 3 else [("drop", "edit"), ("edit", "end")]
    icons = ICONS.get(slug, ("drop", "spark", "check"))
    for h in (c["problem"][0], c["hook"][0]):
        if len(h) > 32:
            sys.exit(f"{k}: heading over 32 characters: {h}")
    trust = F.load(F.FACTORY / "l10n" / "en.json", {})["_trust"]
    old = F.load(SPACE / "briefs" / f"{k}.json", {})
    brief = {
        "draft": False, "url": url, "lang": lang, "voice": VOICE, "formats": ["9:16"], "fixtures": [],
        "problem": {"text": c["problem"][0], "line": c["problem"][1], "icon": "clock", "scene": {**SCENE[slug], "label": c["problem"][2]}},
        "hook": {"text": c["hook"][0], "value": c["hook"][1], "unit": c["hook"][2], "line": c["hook"][3], "tag": NAME[slug] if lang == "en" else c["hook"][0],
                 # the example is a story with an end (the whole route, December): the slide waits for it
                 "min": 4.8 if slug.startswith("add-") else 6.2,
                 **{x: old["hook"][x] for x in ("show", "hear") if x in old.get("hook", {})}},
        "steps": [{"line": ln, "text": tx, "icon": icons[i], "from": spans[i][0], "to": spans[i][1]} for i, (ln, tx) in enumerate(c["steps"])],
        "end": {"line": end["end.line"], "text": end["end.text"]},
        "trust": [{"text": t, "icon": e} for t, e in zip(said["_trust"], trust, strict=True)],
        "music": {"file": "lib:music/beat-128.m4a", "gain": 0.12},
        "youtube": {"title": f"{NAME[slug]}: free, online, in your browser", "description": c["hook"][3], "tags": [NAME[slug].lower(), "free", "online"], "links": [url]},
    }
    camera = url.replace("https://life2film.com", os.environ.get("DEMO_SITE", "https://life2film.com"))
    product = {"name": NAME[slug], "brand": "life2film", "platform": "web", "site": url,
               "demo": {"web": {"url": camera, "scenarios": {"run": {"must_work": True, "viewport": {"9:16": [470, 665, 2]}, "steps": recording(slug, lang)}}}}}
    for folder, doc in (("briefs", brief), ("products", product)):
        (SPACE / folder).mkdir(exist_ok=True)
        (SPACE / folder / f"{k}.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")


def show(slug: str, lang: str) -> None:
    """The run's real output becomes the example after the problem: fast enough to be seen whole in the hook.

    One Second a Day keeps its own speed and shows its first days: sped up 2.3 times it promised a second and gave half."""
    k = key(slug, lang)
    raw, out = SPACE / f"assets/fixtures/out/{k}.bin", SPACE / f"assets/fixtures/out/{k}.mp4"
    whole = slug != "one-second-a-day-video-maker"
    speed = max(1.0, F.media_secs(raw) / 5.5) if whole else 1.0
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), *([] if whole else ["-t", "6.5"]), "-an", "-vf", f"setpts=PTS/{speed:.3f},scale=720:-2", "-r", "30", "-c:v", "libx264",
                    "-crf", "19", "-pix_fmt", "yuv420p", str(out)], check=True)
    path = SPACE / "briefs" / f"{k}.json"
    b = json.loads(path.read_text())
    b["hook"]["show"] = {"kind": "video", **({"before": BEFORE[slug], "row": True} if slug in BEFORE else {}),
                         "after": f"assets/fixtures/out/{k}.mp4", "labels": COPY[slug][lang]["hook"][4]}
    if slug == "add-christmas-music-to-video":
        b["hook"]["hear"] = {"before": "assets/fixtures/silence.wav", "after": f"assets/fixtures/out/{k}.bin", "each": 2.4, "from": 0.0}
    path.write_text(json.dumps(b, indent=1, ensure_ascii=False) + "\n")


def studio(k: str, *args: str) -> None:
    logs = SPACE / "out" / "logs"
    logs.mkdir(parents=True, exist_ok=True)
    with open(logs / f"{k}.log", "w") as log:
        r = subprocess.run(["nice", STUDIO, *args], stdout=log, stderr=subprocess.STDOUT, timeout=900, check=False)
    if r.returncode:
        raise RuntimeError((logs / f"{k}.log").read_text().strip()[-600:])


def record(slug: str, lang: str) -> None:
    """The tool filmed at work, once: Studio keeps a recording until it is gone, so a changed scenario drops it."""
    k = key(slug, lang)
    product, shot = SPACE / "products" / f"{k}.json", SPACE / f"assets/capture-{k}-run-916.mp4"
    before = product.read_text() if product.exists() else ""
    write(slug, lang)
    if product.read_text() != before or not (SPACE / f"assets/fixtures/out/{k}.bin").exists():
        shot.unlink(missing_ok=True)
        shot.with_suffix(".json").unlink(missing_ok=True)
    if not shot.exists():
        studio(k, "capture", str(SPACE), k, "run", "--format", "9:16")
    show(slug, lang)


def build(slug: str, lang: str) -> None:
    record(slug, lang)
    studio(key(slug, lang), "tool-demo", str(SPACE), key(slug, lang))


def rendered(k: str) -> str:
    film = SPACE / f"out/tools/{k}/{k}-916.mp4"
    return str(film) if film.exists() else "no film yet"


def site(slug: str, lang: str) -> None:
    k, listed = key(slug, lang), F.REPO / "src/lib/tool-shorts.json"
    said = (SPACE / "out/logs" / f"{k}.log").read_text()  # warnings first, then the report
    problem = json.loads(said[said.index("{\n"):])["slides"][0]
    # the poster is the result: the whole route for the map, the titled first shot for the rest
    at = problem + (5.8 if slug == "travel-map-video" else 1.9)
    r = subprocess.run([STUDIO, "web", str(SPACE), f"{k}-916", "--poster-at", f"{at:.1f}"], capture_output=True, text=True, check=False)
    if r.returncode:
        raise RuntimeError(r.stderr.strip()[-400:])
    pub, web = F.REPO / "public/video/tools" / slug, SPACE / "out/web"
    pub.mkdir(exist_ok=True)
    shutil.copyfile(web / f"{k}-916.mp4", pub / f"{lang}.mp4")
    shutil.copyfile(web / f"{k}-916-poster.jpg", pub / f"{lang}.jpg")
    shorts, today = F.load(listed, {}), time.strftime("%Y-%m-%d")
    secs = round(F.media_secs(pub / f"{lang}.mp4"), 1)
    row = shorts.setdefault(slug, {"seconds": secs, "uploaded": today, "folder": True})
    if lang == "en":
        row["seconds"] = secs
    else:
        row["langs"] = sorted({*row.get("langs", []), lang})
        row.setdefault("lang_at", {}).setdefault(lang, today)
        row.setdefault("lang_seconds", {})[lang] = secs
    listed.write_text(json.dumps(dict(sorted(shorts.items())), indent=1, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    cmd, todo = (sys.argv[1:2] or ["list"])[0], films(sys.argv[2:])
    if cmd not in ("record", "build", "site", "list") or not todo:
        sys.exit(__doc__)
    if cmd in ("record", "build"):
        shutil.copytree(F.VIDEO / "assets/fixtures", SPACE / "assets/fixtures", dirs_exist_ok=True)
        (SPACE / "assets/fixtures/out").mkdir(exist_ok=True)
    bad = 0
    for slug, lang in todo:
        t0 = time.time()
        try:
            if cmd != "list":
                {"record": record, "build": build, "site": site}[cmd](slug, lang)
            print(f"{key(slug, lang)}: ok {time.time() - t0:.0f}s {rendered(key(slug, lang))}", flush=True)
        except (RuntimeError, OSError, subprocess.SubprocessError) as e:
            bad += 1
            print(f"{key(slug, lang)}: FAILED {e}", flush=True)
    sys.exit(1 if bad else 0)
