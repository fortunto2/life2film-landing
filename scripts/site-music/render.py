"""Render the site's own music with our own synths: a set of tracks per kind of video.

`christmas`: public-domain melodies (traditional, or published before 1900). `travel`: melodies written
for this site. The arrangement and the recording are ours, made by `sdsp-chain` (SuperDuper DSP
instruments: wave, pad, drum) with no third-party samples, so the files are released CC0. Output:

  public/audio/<set>/<id>.m4a     AAC 160 kb/s, 48 kHz stereo
  public/audio/<set>/SOURCES.md   composition, year, licence of each track
  src/lib/site-tracks/tracks.json        the list the tools read (id, set, title, file, bpm, seconds)

Run: python3 scripts/site-music/render.py travel   (needs sdsp-chain and ffmpeg on PATH)
Only the named set is rendered; the other sets keep their files and their rows.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AUDIO = ROOT / "public/audio"
LIST = ROOT / "src/lib/site-tracks/tracks.json"

NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name: str) -> int:
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", name)
    if not m:
        raise ValueError(name)
    pc = NOTE[m[1]] + (1 if m[2] == "#" else -1 if m[2] == "b" else 0)
    return 12 * (int(m[3]) + 1) + pc


CHORD = {"": [0, 4, 7], "m": [0, 3, 7], "7": [0, 4, 7, 10]}


def chord_notes(sym: str) -> tuple[int, list[int]]:
    """'G' -> (bass midi, voicing midis around middle C)."""
    m = re.fullmatch(r"([A-G][#b]?)(m|7)?", sym)
    if not m:
        raise ValueError(sym)
    root = midi(m[1] + "3") % 12
    bass = 36 + root if root >= 4 else 48 + root  # E2..D#3
    tones = [(root + i) % 12 for i in CHORD[m[2] or ""]]
    voicing = sorted(55 + ((t - 55) % 12) for t in tones)  # G3..F#4
    return bass, voicing


def melody(spec: str) -> list[tuple[str, float]]:
    """'B4:1 B4:1 B4:2 | ...' -> [(note, beats)]; bar lines are for the reader."""
    return [(n, float(b)) for n, b in (tok.split(":") for tok in spec.replace("|", " ").split())]


# Each song: melody (notes in beats), chords (one per `chord_beats`), beats per bar, tempo, passes.
CHRISTMAS = [
    {
        "id": "jingle-bells",
        "title": {"en": "Jingle Bells", "ru": "Jingle Bells (Бубенцы)"},
        "work": "Jingle Bells, James Lord Pierpont, published 1857",
        "mood": "upbeat",
        "bpm": 120, "bar": 4, "pickup": 0, "passes": 2, "drums": True,
        "melody": melody("""
            B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:0.5 | B4:4 |
            C5:1 C5:1 C5:1.5 C5:0.5 | C5:1 B4:1 B4:1 B4:0.5 B4:0.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 |
            B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:0.5 | B4:4 |
            C5:1 C5:1 C5:1.5 C5:0.5 | C5:1 B4:1 B4:1 B4:0.5 B4:0.5 | D5:1 D5:1 C5:1 A4:1 | G4:4"""),
        "chords": "G G G G C G A7 D7 G G G G C G D7 G", "chord_beats": 4, "tonic": "G",
    },
    {
        "id": "we-wish-you-a-merry-christmas",
        "title": {"en": "We Wish You a Merry Christmas", "ru": "We Wish You a Merry Christmas"},
        "work": "We Wish You a Merry Christmas, traditional English carol (16th century West Country)",
        "mood": "upbeat",
        "bpm": 138, "bar": 3, "pickup": 1, "passes": 5, "drums": True,
        "melody": melody("""
            D4:1 | G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 | E4:1 C4:1 E4:1 | A4:1 A4:0.5 B4:0.5 A4:0.5 G4:0.5 |
            F#4:1 D4:1 D4:1 | B4:1 B4:0.5 C5:0.5 B4:0.5 A4:0.5 | G4:1 E4:1 D4:0.5 D4:0.5 | E4:1 A4:1 F#4:1 | G4:2"""),
        "chords": "G C A7 D B7 Em D7 G", "chord_beats": 3, "tonic": "G",
    },
    {
        "id": "deck-the-halls",
        "title": {"en": "Deck the Halls", "ru": "Deck the Halls"},
        "work": "Deck the Halls, traditional Welsh melody (Nos Galan, 16th century)",
        "mood": "bright",
        "bpm": 112, "bar": 4, "pickup": 0, "passes": 2, "drums": True,
        "melody": melody("""
            G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 | C4:1 B3:1 C4:2 |
            G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 | C4:1 B3:1 C4:2 |
            D4:1.5 E4:0.5 F4:1 D4:1 | E4:1.5 F4:0.5 G4:1 D4:1 | E4:0.5 F#4:0.5 G4:1 A4:0.5 B4:0.5 C5:1 | B4:1 A4:1 G4:2 |
            G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | A4:0.5 A4:0.5 A4:0.5 A4:0.5 G4:1.5 F4:0.5 | E4:1 D4:1 C4:2"""),
        "chords": "C C C G7 F C G7 C C C C G7 F C G7 C G7 G7 C G7 Em D D G C C C C F C G7 C",
        "chord_beats": 2, "tonic": "C", "transpose": 5,
    },
    {
        "id": "silent-night",
        "title": {"en": "Silent Night", "ru": "Тихая ночь (Silent Night)"},
        "work": "Stille Nacht (Silent Night), Franz Xaver Gruber, 1818",
        "mood": "calm",
        "bpm": 84, "bar": 3, "pickup": 0, "passes": 1, "drums": False,
        "melody": melody("""
            G4:1.5 A4:0.5 G4:1 | E4:3 | G4:1.5 A4:0.5 G4:1 | E4:3 | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 |
            A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3 | A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3 |
            D5:2 D5:1 | F5:1.5 D5:0.5 B4:1 | C5:3 | E5:3 | C5:1.5 G4:0.5 E4:1 | G4:1.5 F4:0.5 D4:1 | C4:3 | C4:3"""),
        "chords": "C C C C G7 G7 C C F F C C F F C C G7 G7 C C C G7 C C", "chord_beats": 3, "tonic": "C",
    },
]

ORIGINAL = "original composition for Life2Film, 2026"
TRAVEL = [
    {
        "id": "open-road",
        "title": {"en": "Open Road", "ru": "Дорога (Open Road)"},
        "work": f"Open Road, {ORIGINAL}",
        "mood": "upbeat",
        "bpm": 118, "bar": 4, "pickup": 0, "passes": 2, "drums": True,
        "melody": melody("""
            D4:1 G4:1 B4:1.5 A4:0.5 | A4:1 F#4:1 D4:2 | E4:1 G4:1 B4:1.5 D5:0.5 | C5:1 B4:1 G4:2 |
            D5:1 B4:1 G4:1 B4:1 | A4:1.5 B4:0.5 A4:2 | G4:1 B4:1 E5:1.5 D5:0.5 | A4:4 |
            E4:1 G4:1 C5:2 | B4:1 G4:1 D4:2 | C5:1 B4:0.5 A4:0.5 E4:2 | F#4:1 A4:1 D5:2 |
            E5:1 D5:0.5 C5:0.5 G4:2 | B4:1.5 D5:0.5 B4:2 | A4:1 B4:0.5 A4:0.5 F#4:1 A4:1 | G4:4"""),
        "chords": "G D Em C G D Em D C G Am D C G D G", "chord_beats": 4, "tonic": "G",
    },
    {
        "id": "coastline",
        "title": {"en": "Coastline", "ru": "Берег (Coastline)"},
        "work": f"Coastline, {ORIGINAL}",
        "mood": "bright",
        "bpm": 104, "bar": 4, "pickup": 0, "passes": 2, "drums": True,
        "melody": melody("""
            E4:1.5 G4:0.5 C5:2 | C5:1 B4:0.5 A4:0.5 E4:2 | F4:1 A4:1 C5:1.5 A4:0.5 | G4:4 |
            E4:1.5 G4:0.5 C5:1 D5:1 | E5:1.5 C5:0.5 A4:2 | F4:1 A4:1 C5:1 D5:1 | B4:2 G4:2 |
            A4:1 C5:1 F5:2 | D5:1 B4:1 G4:2 | E5:1 B4:1 G4:2 | C5:1.5 B4:0.5 A4:2 |
            A4:1 F4:1 C5:2 | D5:1 A4:1 F4:2 | G4:1 A4:0.5 B4:0.5 D5:2 | C5:4"""),
        "chords": "C Am F G C Am F G F G Em Am F Dm G C", "chord_beats": 4, "tonic": "C",
    },
    {
        "id": "last-train-home",
        "title": {"en": "Last Train Home", "ru": "Последний поезд (Last Train Home)"},
        "work": f"Last Train Home, {ORIGINAL}",
        "mood": "calm",
        "bpm": 84, "bar": 4, "pickup": 0, "passes": 1, "drums": False,
        "melody": melody("""
            G4:3 E4:1 | D4:2 G4:2 | C5:3 B4:1 | A4:4 | E5:2 D5:1 C5:1 | B4:2 D5:2 | C5:1.5 A4:0.5 F4:2 | G4:4 |
            A4:2 C5:1 E5:1 | B4:3 G4:1 | A4:1.5 C5:0.5 F5:2 | E5:3 C5:1 | D5:2 A4:1 F4:1 | G4:1 B4:1 D5:2 | C5:2 A4:2 | G4:4"""),
        "chords": "C G Am F C G F G Am Em F C Dm G F C", "chord_beats": 4, "tonic": "C",
    },
]

# set -> (songs, what SOURCES.md says the melodies are, why each may be given away)
SETS = {
    "christmas": (CHRISTMAS, "a public-domain composition", "composed before 1900; the composer died over 100 years ago, or the tune is traditional"),
    "travel": (TRAVEL, "a melody written for this site", "ours, released with the recording"),
}

INTRO_BARS = 2


def arrange(s: dict) -> tuple[dict[str, list[list[float]]], float]:
    """Notes per part ([start_s, dur_s, midi, vel]) and the song's length in seconds."""
    spb = 60.0 / s["bpm"]
    tr = s.get("transpose", 0)
    bar = s["bar"]
    mel = s["melody"]
    pickup = s["pickup"]
    chords = s["chords"].split()
    cb = s["chord_beats"]
    parts: dict[str, list[list[float]]] = {k: [] for k in ("lead", "bell", "pad", "bass", "drum")}

    def chord_block(at_beat: float, sym: str, beats: float, vel: int) -> None:
        bass, voicing = chord_notes(sym)
        t, d = at_beat * spb, beats * spb
        for v in voicing:
            parts["pad"].append([t, d * 0.98, v + tr, vel])
        # bass: root on the downbeat, fifth halfway through a long chord
        if beats >= 3:
            half = beats / 2
            parts["bass"].append([t, half * spb * 0.9, bass + tr, 100])
            parts["bass"].append([t + half * spb, half * spb * 0.9, bass + 7 + tr if bass + 7 < 55 else bass - 5 + tr, 90])
        else:
            parts["bass"].append([t, d * 0.9, bass + tr, 100])

    # intro: the tonic, then the dominant-ish last chord of the song, INTRO_BARS bars
    intro = INTRO_BARS * bar
    chord_block(0, s["tonic"], bar, 70)
    chord_block(bar, chords[-2] if len(chords) > 1 else s["tonic"], bar - pickup, 70)
    beat = float(intro - pickup)
    for p in range(s["passes"]):
        start = beat
        for name, beats in mel:
            note = midi(name) + tr
            parts["lead"].append([beat * spb, beats * spb * 0.92, note, 104 if p else 96])
            if p >= 1 or s["passes"] == 1:
                parts["bell"].append([beat * spb, min(beats, 1) * spb * 0.8, note + 12, 70])
            beat += beats
        # chords under this pass: they start on the first downbeat after the pickup
        cstart = start + pickup
        for i, sym in enumerate(chords):
            chord_block(cstart + i * cb, sym, cb, 66 if p == 0 else 76)
        if s["drums"] and p >= 1 if s["passes"] > 2 else s["drums"]:
            drum_beats(parts, cstart, len(chords) * cb, bar, spb, light=p == 0)
    # ending: the tonic held two bars
    end = beat + pickup
    chord_block(end, s["tonic"], bar * 2, 80)
    parts["lead"].append([end * spb, bar * 2 * spb, midi(s["tonic"] + "4") + tr, 90])
    return parts, (end + bar * 2) * spb


def drum_beats(parts: dict, at: float, beats: float, bar: int, spb: float, light: bool) -> None:
    b = 0.0
    while b < beats - 1e-6:
        t = (at + b) * spb
        in_bar = round(b % bar, 3)
        if not light and in_bar == 0:
            parts["drum"].append([t, 0.2, 36, 100])  # kick on the one
        if bar == 4 and in_bar == 2 and not light:
            parts["drum"].append([t, 0.2, 36, 90])
        if (bar == 4 and in_bar in (1, 3)) or (bar == 3 and in_bar in (1, 2)):
            parts["drum"].append([t, 0.2, 39 if light else 38, 70 if light else 85])  # clap, then snare
        parts["drum"].append([t, 0.1, 42, 60])  # sleigh-bell-ish closed hat on every 8th
        parts["drum"].append([t + spb / 2, 0.1, 42, 45])
        b += 1


def toml_track(name: str, instrument: str, preset: int, notes: list, gain: float, params: str = "", stages: str = "") -> str:
    rows = ",\n  ".join(f"[{a:.4f}, {d:.4f}, {int(n)}, {int(v)}]" for a, d, n, v in notes)
    p = f"params = {{ {params} }}\n" if params else ""
    return f'[[track]]\nname = "{name}"\ninstrument = "{instrument}"\npreset = {preset}\n{p}gain_db = {gain}\nnotes = [\n  {rows}\n]\n{stages}\n'


def config(s: dict, wav: Path) -> tuple[str, float]:
    parts, length = arrange(s)
    calm = s["mood"] == "calm"
    room = '\n  [[track.stage]]\n  plugin = "reverb"\n  params = { Size = %s, Decay = %s, Mix = %s }\n'
    out = [f'out = "{wav}"\nsample_rate = 48000\ntail_s = 2.5\n']
    # lead: a soft pluck (music-box like) for the tune; calm songs get the glass pad instead
    out.append(toml_track("lead", "pad", 4 if calm else 6, parts["lead"], -2.0 if calm else 0.0,
                          "Attack = 0.03, Release = 0.9" if calm else "", room % (0.9, 0.75, 0.32)))
    if parts["bell"]:
        out.append(toml_track("bell", "wave", 0, parts["bell"], -16.0,
                              "Attack = 0.002, Decay = 0.35, Sustain = 0.0, Release = 0.5", room % (1.0, 0.8, 0.4)))
    out.append(toml_track("pad", "pad", 2 if calm else 1, parts["pad"], -13.0 if calm else -15.0, "", room % (1.0, 0.8, 0.35)))
    out.append(toml_track("bass", "wave", 3, parts["bass"], -8.0, "Attack = 0.005, Decay = 0.5, Sustain = 0.5, Release = 0.2"))
    if parts["drum"]:
        out.append(toml_track("drum", "drum", 0, parts["drum"], -10.0, "", room % (0.5, 0.4, 0.12)))
    out.append('[[master]]\nplugin = "limiter"\nparams = { Input = 6.0, Ceiling = -1.0 }\n')
    return "".join(out), length


def lufs(wav: Path) -> float:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(wav), "-af", "ebur128", "-f", "null", "-"],
                       capture_output=True, text=True)
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)
    return float(m[-1])


def main(name: str) -> None:
    songs, melodies, why = SETS[name]
    out = AUDIO / name
    out.mkdir(parents=True, exist_ok=True)
    listed = []
    with tempfile.TemporaryDirectory() as tmp:
        for s in songs:
            wav = Path(tmp) / f"{s['id']}.wav"
            text, length = config(s, wav)
            cfg = Path(tmp) / f"{s['id']}.toml"
            cfg.write_text(text)
            subprocess.run(["sdsp-chain", str(cfg)], check=True, capture_output=True)
            # one loudness for every track (-14 LUFS, streaming level), then AAC
            gain = -14.0 - lufs(wav)
            m4a = out / f"{s['id']}.m4a"
            subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav), "-t", f"{length + 2.0:.2f}",
                            "-af", f"volume={gain:.2f}dB,alimiter=limit=0.89:level=false,afade=t=out:st={length + 0.5:.2f}:d=1.5",
                            "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-movflags", "+faststart", str(m4a)], check=True)
            dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(m4a)],
                                       capture_output=True, text=True, check=True).stdout)
            listed.append({"id": s["id"], "set": name, "title": s["title"], "file": f"/audio/{name}/{s['id']}.m4a", "mood": s["mood"],
                           "bpm": s["bpm"], "seconds": round(dur, 1), "work": s["work"]})
            print(f"{s['id']}: {dur:.1f} s, {m4a.stat().st_size // 1024} KB, gain {gain:+.1f} dB", file=sys.stderr)
    others = [t for t in json.loads(LIST.read_text()) if t["set"] != name]
    LIST.write_text(json.dumps(others + listed, ensure_ascii=False, indent=2) + "\n")
    lines = [f"# {name.capitalize()} tracks: sources and licence", "",
             f"Each file here is our own arrangement and recording of {melodies}, rendered by",
             "`scripts/site-music/render.py` with the SuperDuper DSP synths (wave, pad, drum). No third-party",
             "recording or sample is used. The recordings are dedicated to the public domain under CC0 1.0",
             "(https://creativecommons.org/publicdomain/zero/1.0/): use them anywhere, no credit needed.", "",
             "| File | Composition | Why it is free to use |", "|---|---|---|"]
    for t in listed:
        lines.append(f"| {t['id']}.m4a | {t['work']} | {why} |")
    (out / "SOURCES.md").write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    main(sys.argv[1])
