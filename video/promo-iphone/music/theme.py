# /// script
# requires-python = ">=3.11"
# dependencies = ["mido"]
# ///
"""The Life2Film theme, replayed on other instruments: short films start straight on the MIDI theme.

Notes come from Rustam's REAPER project through OpenSoundtrack (`soundtrack rpp import` then
`soundtrack midi`): exact pitches (Ab major; the importer labels the key C, a label only). A window of
bars is cut and rendered once per palette with sdsp-chain (SuperDuper instruments), no voice anywhere.

uv run theme.py <score.mid> <sdsp-chain> <out-dir> [--from 75.07 --to 92.75]
"""

import argparse
import pathlib
import subprocess

import mido

ROLES = {  # role → a word in the project's track name (Russian, as Rustam named them)
    "picking": "кубыз---перебор",
    "chords": "аккорды---целый-такт",
    "bass": "бас-808",
    "lead": "синт-верх",
    "drums": "барабаны",
}
PALETTES = {  # role → (instrument, preset, gain dB); None = the role sits out
    "kubyz": {
        "picking": ("kubyz", 1, -6),
        "chords": ("pad", 2, -14),
        "bass": ("wave", 11, -8),
        "lead": ("wind", 2, -10),
        "drums": ("drum", 0, -10),
    },
    "glass": {
        "picking": ("pad", 6, -6),
        "chords": ("pad", 4, -14),
        "bass": ("wave", 11, -8),
        "lead": ("wave", 3, -14),
        "drums": ("drum", 0, -10),
    },
    "cinema": {
        "picking": ("pad", 6, -8),
        "chords": ("pad", 7, -10),
        "bass": ("wave", 11, -10),
        "lead": ("pad", 3, -12),
        "drums": None,
    },
}


def tracks_in_seconds(path):
    m = mido.MidiFile(path)
    tempo_ev = sorted(
        (t, x.tempo) for tr in m.tracks for t, x in _abs(tr) if x.type == "set_tempo"
    ) or [(0, 500000)]

    def sec(tick):
        s, last_t, last_tempo = (
            0.0,
            0,
            tempo_ev[0][1] if tempo_ev[0][0] == 0 else 500000,
        )
        for t, tempo in tempo_ev:
            if t >= tick:
                break
            s += mido.tick2second(t - last_t, m.ticks_per_beat, last_tempo)
            last_t, last_tempo = t, tempo
        return s + mido.tick2second(tick - last_t, m.ticks_per_beat, last_tempo)

    out = {}
    for tr in m.tracks:
        name = next((x.name for x in tr if x.type == "track_name"), "")
        try:
            name = name.encode("latin-1").decode(
                "utf-8"
            )  # soundtrack writes UTF-8 bytes into a latin-1 meta
        except (UnicodeEncodeError, UnicodeDecodeError):
            pass
        on, notes = {}, []
        for t, x in _abs(tr):
            if x.type == "note_on" and x.velocity > 0:
                on[x.note] = (t, x.velocity)
            elif x.type in ("note_off", "note_on") and x.note in on:
                t0, v = on.pop(x.note)
                a = sec(t0)
                notes.append([a, sec(t) - a, x.note, v])
        if notes:
            out[name] = notes
    return out


def _abs(tr):
    t = 0
    for x in tr:
        t += x.time
        yield t, x


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mid")
    ap.add_argument("chain")
    ap.add_argument("out")
    ap.add_argument("--from", dest="a", type=float, default=75.07)
    ap.add_argument("--to", dest="b", type=float, default=92.75)
    o = ap.parse_args()
    out = pathlib.Path(o.out)
    out.mkdir(parents=True, exist_ok=True)
    tracks = tracks_in_seconds(o.mid)
    role_notes = {}
    for role, word in ROLES.items():
        name = next((n for n in tracks if word in n), None)
        if not name:
            print("no track for", role)
            continue
        role_notes[role] = [
            [round(s - o.a, 4), round(min(d, o.b - s), 4), n, v]
            for s, d, n, v in tracks[name]
            if o.a <= s < o.b
        ]
        print(f"{role:8s} {len(role_notes[role]):4d} notes  ← {name}")
    for pal, roles in PALETTES.items():
        toml = [
            f'out = "{out / f"theme-{pal}.wav"}"',
            "sample_rate = 48000",
            "tail_s = 2.5",
            "",
        ]
        for role, spec in roles.items():
            if not spec or role not in role_notes:
                continue
            inst, preset, gain = spec
            toml += [
                "[[track]]",
                f'name = "{role}"',
                f'instrument = "{inst}"',
                f"preset = {preset}",
                f"gain_db = {gain}",
                "notes = ["
                + ", ".join(f"[{s}, {d}, {n}, {v}]" for s, d, n, v in role_notes[role])
                + "]",
            ]
            if role in ("picking", "lead"):
                toml += ["  [[track.stage]]", '  plugin = "reverb"', ""]
            toml.append("")
        toml += [
            "[[master]]",
            'plugin = "limiter"',
            "params = { Input = 9.0, Ceiling = -1.0 }",
        ]
        cfg = out / f"theme-{pal}.toml"
        cfg.write_text("\n".join(toml))
        r = subprocess.run(
            [o.chain, str(cfg)], check=False, capture_output=True, text=True
        )
        print(
            pal,
            "ok" if r.returncode == 0 else "FAILED",
            (r.stderr or r.stdout).strip().splitlines()[-1:],
        )


if __name__ == "__main__":
    main()
