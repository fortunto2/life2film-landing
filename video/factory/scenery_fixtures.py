#!/usr/bin/env python3
"""Inputs for the films of the dated tools and the winter tools: twelve scenery shots of our own (no
people; the clips of the public Christmas promo, 18 Dec 2026), given the dates a phone would have written.

    uv run --with pillow python video/factory/scenery_fixtures.py

Out (video/assets/fixtures/scenery/, not in git): `year/`, `trip/` photos with an EXIF date, `days/` clips
with a creation time, `palm.jpg`, `palm.mp4`, `winter.mp4`, sheets for the "before" side, `silence.wav`."""
import subprocess
from pathlib import Path

from PIL import Image

SRC = Path.home() / "startups/studio-space/projects/life2film-holiday/sources/promos/clips"
OUT = Path(__file__).resolve().parent.parent / "assets/fixtures/scenery"
# clip number by month, January first: snow in January, watermelon in July, the surf in December
YEAR = [0, 1, 8, 2, 3, 6, 7, 11, 9, 4, 5, 10]
# (clip, date) of one trip by the sea: three days in June
TRIP = [(6, "2026:06:12 10:05:00"), (3, "2026:06:12 13:20:00"), (2, "2026:06:12 17:45:00"),
        (9, "2026:06:13 08:30:00"), (7, "2026:06:13 12:10:00"), (4, "2026:06:13 16:00:00"),
        (5, "2026:06:14 09:15:00"), (1, "2026:06:14 14:40:00"), (11, "2026:06:14 20:35:00")]
DAYS = [6, 3, 7, 9, 11, 4, 2, 5, 10, 1]  # ten days of August, one clip each


def ff(*args) -> None:
    subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, args)], check=True)


def photo(clip: int, date: str, to: Path) -> None:
    raw = to.with_suffix(".png")
    ff("-ss", 0.8, "-i", SRC / f"{clip:02d}.mp4", "-frames:v", 1, "-vf", "scale=1080:-2:flags=lanczos,unsharp=5:5:0.6", raw)
    im = Image.open(raw).convert("RGB")
    ex = Image.Exif()
    ex[306] = date  # DateTime
    ex.get_ifd(0x8769)[36867] = date  # DateTimeOriginal
    im.save(to, quality=92, exif=ex)
    raw.unlink()


def sheet(photos: list[Path], cols: int, to: Path) -> None:
    w, h = 270, 326
    s = Image.new("RGB", (w * cols, h * -(-len(photos) // cols)))
    for i, p in enumerate(photos):
        s.paste(Image.open(p).resize((w, h)), ((i % cols) * w, (i // cols) * h))
    s.save(to, quality=88)


if __name__ == "__main__":
    for d in ("year", "trip", "days"):
        (OUT / d).mkdir(parents=True, exist_ok=True)
    for m, c in enumerate(YEAR, 1):
        photo(c, f"2026:{m:02d}:14 12:00:00", OUT / f"year/IMG_{m:02d}14.jpg")
    for i, (c, date) in enumerate(TRIP, 1):
        photo(c, date, OUT / f"trip/IMG_{2400 + i}.jpg")
    for i, c in enumerate(DAYS, 1):
        # noon in Turkey: the page reads the header as UTC and shows the local day
        ff("-i", SRC / f"{c:02d}.mp4", "-vf", "scale=1080:-2:flags=lanczos", "-c:v", "libx264", "-crf", 18, "-pix_fmt", "yuv420p", "-r", 30,
           "-metadata", f"creation_time=2026-08-{i:02d}T09:00:00Z", "-movflags", "+faststart", OUT / f"days/IMG_{3100 + i}.mp4")
    photo(5, "2026:12:20 12:00:00", OUT / "palm.jpg")
    # two seconds there and back, four times over: a still scene long enough for a carol, with no cut in it
    there_and_back = "[0:v]scale=1080:-2:flags=lanczos,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1,loop=1:size=96:start=0[v]"
    for c, name in ((0, "winter"), (5, "palm")):
        ff("-i", SRC / f"{c:02d}.mp4", "-filter_complex", there_and_back, "-map", "[v]", "-c:v", "libx264", "-crf", 18, "-pix_fmt", "yuv420p", OUT / f"{name}.mp4")
    sheet(sorted((OUT / "year").glob("*.jpg")), 3, OUT / "year.jpg")
    sheet(sorted((OUT / "trip").glob("*.jpg")), 3, OUT / "trip.jpg")
    ff("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", 12, OUT.parent / "silence.wav")
    print(*sorted(str(p.relative_to(OUT)) for p in OUT.rglob("*") if p.is_file()), sep="\n")
