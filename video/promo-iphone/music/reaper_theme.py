"""Short-film theme variants rendered by REAPER from Rustam's own project, so every knob, effect,
send, sidechain and the master chain stay exactly as he set them.

A variant = a copy of the project with: the voice tracks muted (always), the 2015 guitar muted (short
films start on the theme), a time window, and optional instrument swaps: a track's first instrument
is replaced by another track's first instrument WITH ITS STATE (his tuned Kubyz, Pad, Piano, Wave),
while the track's own effect chain after it stays. The copy sits next to the project (its media paths
are relative), is rendered headless (`REAPER -renderproject`) and deleted.

python3 reaper_theme.py <project.rpp> <out-dir> [--from 75.07 --to 92.75] [--only NAME]
"""

import argparse
import pathlib
import re
import subprocess

REAPER = "/Applications/REAPER.app/Contents/MacOS/REAPER"
VOICE = ["Голос", "Lead Vocals", "Backing Vocals", "кубыз-вокодер", "договаривает"]
GUITAR_2015 = ["Гитара 2015"]
# variant → list of (target track word, source track word): the source's first instrument, with its knobs
VARIANTS = {
    "project": [],
    "kubyz": [("Кубыз · перебор", "Кубыз договаривает")],
    "pad": [("Кубыз · перебор", "Аккорды Андрея")],
}


def tracks(s):
    """Split the project into (head, [track chunks], tail) on top-level <TRACK blocks."""
    parts = re.split(r"(?=\n  <TRACK)", s)
    return parts[0], parts[1:]


def name_of(chunk):
    m = re.search(r'NAME "([^"]*)"', chunk)
    return m.group(1) if m else ""


def first_instrument(chunk):
    """(start, end) of the first instrument plugin block (<CLAP "CLAPi: …" … >), by indentation."""
    m = re.search(r'\n( *)<CLAP "CLAPi:', chunk)
    if not m:
        return None
    indent = m.group(1)
    end = chunk.index(f"\n{indent}>", m.end()) + len(indent) + 2
    return m.start() + 1, end


def mute(chunk):
    return re.sub(r"\n(\s*)MUTESOLO \d", r"\n\1MUTESOLO 1", chunk, count=1)


def variant(src, name, swaps, a, b, out_file):
    head, chunks = tracks(src)
    by_word = lambda w: next(i for i, c in enumerate(chunks) if w in name_of(c))
    for target, source in swaps:
        ti, si = by_word(target), by_word(source)
        t0, t1 = first_instrument(chunks[ti])
        s0, s1 = first_instrument(chunks[si])
        chunks[ti] = chunks[ti][:t0] + chunks[si][s0:s1] + chunks[ti][t1:]
        print(f"  {name}: {name_of(chunks[ti])[:40]} ← instrument of {name_of(chunks[si])[:40]}")
    chunks = [mute(c) if any(w in name_of(c) for w in VOICE + GUITAR_2015) else c for c in chunks]
    s = head + "".join(chunks)
    s = re.sub(r'RENDER_FILE "[^"]*"', f'RENDER_FILE "{out_file}"', s)
    s = re.sub(r"RENDER_RANGE [^\n]*", f"RENDER_RANGE 0 {a} {b} 0 1000", s)
    return s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("rpp")
    ap.add_argument("out")
    ap.add_argument("--from", dest="a", type=float, default=75.07)
    ap.add_argument("--to", dest="b", type=float, default=94.5)
    ap.add_argument("--only")
    o = ap.parse_args()
    rpp, out = pathlib.Path(o.rpp).expanduser(), pathlib.Path(o.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    src = rpp.read_text(encoding="utf-8")
    for name, swaps in VARIANTS.items():
        if o.only and name != o.only:
            continue
        copy = rpp.with_name(f"_promo-theme-{name}.rpp")
        dest = out / f"reaper-{name}.mp3"
        copy.write_text(variant(src, name, swaps, o.a, o.b, dest), encoding="utf-8")
        try:
            subprocess.run([REAPER, "-renderproject", str(copy)], check=True, capture_output=True, timeout=900)
        finally:
            copy.unlink(missing_ok=True)
        print(name, dest, dest.exists())


if __name__ == "__main__":
    main()
