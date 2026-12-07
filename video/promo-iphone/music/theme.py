# /// script
# requires-python = ">=3.11"
# ///
"""The Life2Film theme for short films, played by Rustam's own instruments with his own knobs.

Input is the REAPER snapshot (reaper_snapshot.py, read through the REAPER MCP, nothing rendered):
per track the instrument and FX chain with every parameter, its level, the kick that keys the
sidechain compressors, the master chain, and the MIDI notes. sdsp-chain renders the same plugins
headlessly with those values. What sdsp-chain cannot play (UADx, Space, Piano) is printed as
skipped, never dropped silently.

    uv run theme.py <sdsp-chain> [--from 71.52 --to 101.52] [--only project]

Palettes: `project` = the mix as he set it. The others give the picking line another of his own
instruments (with that instrument's knobs), the rest of the mix unchanged.
"""

import argparse
import json
import math
import re
import subprocess
from functools import cache
from pathlib import Path

HERE = Path(__file__).parent
SNAP = HERE.parent / "assets/reaper-snapshot.json"
OUT = HERE.parent / "assets/theme"

# tracks by the start of their name (as Rustam named them), so a copy with other indexes still works
THEME = {
    "Кубыз · перебор": "picking",
    "Аккорды Андрея": "chords",
    "Бас 808": "bass",
    "Саб 808": "sub",
    "Синт низ": "synth-low",
    "Синт верх": "synth-high",
}
KICK = "Бочка ·"  # its sends key the compressors and Soothe of the theme tracks
PICKING = "Кубыз · перебор"
PALETTES = {  # picking played by this track's instrument
    "project": None,
    "kubyz": "Синт верх",
    "pad": "Аккорды Андрея",
    "wave-sub": "Саб 808",
}

PLUGINS = {  # a word in the REAPER FX name → sdsp-chain key
    "Wave": "wave",
    "Kubyz": "kubyz",
    "Pad": "pad",
    "EQ": "eq",
    "Compressor": "compressor",
    "Saturator": "saturator",
    "Soothe": "soothe",
    "Delay": "delay",
    "Reverb": "reverb",
    "Mid/Side": "midside",
    "Limiter": "limiter",
    "Supermass": "supermass",
    "Vocoder": "vocoder",
    "Stretch": "stretch",
    "Morph": "morph",
    "Wind": "wind",
    "Space": "space",
}
INSTRUMENTS = {"wave", "kubyz", "pad"}
KEYED = {"compressor", "soothe"}  # stages his kick sidechain feeds
LA2A = {
    "Threshold": -20.0,
    "Ratio": 3.0,
    "Attack": 10.0,
    "Release": 500.0,
    "Detector": 1.0,
}


def sdsp_key(fx_name):
    m = re.match(r"(?:CLAPi?|VST3?|AU): SuperDuper ([\w/]+)", fx_name)
    return PLUGINS.get(m.group(1)) if m else None


@cache
def param_ranges(chain, key):
    """sdsp-chain's own table: lower-case name → (min, max)."""
    out = subprocess.run(
        [chain, "--params", key], capture_output=True, text=True, check=True
    ).stdout
    rows = re.finditer(
        r"^\s+\d+\s+(.+?)\s{2,}(-?[\d.]+)\s+(-?[\d.]+)\s+-?[\d.]+", out, re.MULTILINE
    )
    return {
        m.group(1).strip().lower(): (float(m.group(2)), float(m.group(3))) for m in rows
    }


def values(chain, key, params):
    """REAPER's normalized CLAP values → sdsp-chain real units: min + norm * (max - min).

    The displayed text is not used: some params show a frequency where the plugin stores a step."""
    ranges, out = param_ranges(chain, key), {}
    for name, p in params.items():
        r = ranges.get(name.lower())
        if r:
            out[name] = round(r[0] + p["norm"] * (r[1] - r[0]), 4)
    return out


def toml_table(d):
    return "{ " + ", ".join(f'"{k}" = {v}' for k, v in d.items()) + " }"


def chain_of(track, chain, skipped):
    """(instrument key, instrument params, [(stage key, params)]) from a snapshot track."""
    inst, stages = None, []
    for fx in track["fx"]:
        if not fx["on"]:
            continue
        key = sdsp_key(fx["name"])
        if (
            "LA-2A" in fx["name"]
        ):  # UADx, not ours: an RMS compressor in its place (studio-harness advice)
            stages.append(("compressor", dict(LA2A)))
            skipped.add(f"{track['name'][:24]}: LA-2A → compressor RMS")
            continue
        if key is None:
            skipped.add(f"{track['name'][:24]}: {fx['name'][:40]}")
        elif key in INSTRUMENTS and inst is None:
            inst = (key, values(chain, key, fx["params"]))
        elif key not in INSTRUMENTS:
            p = values(chain, key, fx["params"])
            if (
                key == "space"
            ):  # the chain's own Stereo layout; REAPER's layout index differs
                p.pop("Layout", None)
                p.pop("Monitor", None)
            stages.append((key, p))
    return inst, stages


def is_key_comp(key, params):
    """His kick-keyed compressor (Classic detector), not the LA-2A stand-in (RMS)."""
    return key == "compressor" and params.get("Detector", 0.0) == 0.0


def window(notes, a, b):
    return [
        [round(s - a, 4), round(min(d, b - s), 4), n, v]
        for s, d, n, v in notes
        if a <= s < b
    ]


def render(chain, snap, name, swap, a, b, skipped):
    by_name = {t["name"]: t for t in snap["tracks"]}

    def track(prefix):
        hits = [t for n, t in by_name.items() if n.startswith(prefix)]
        if len(hits) != 1:
            raise SystemExit(f"{len(hits)} tracks start with {prefix!r}")
        return hits[0]

    def notes(prefix):
        return snap["notes"].get(str(track(prefix)["i"]), {"notes": [], "starts": []})

    kick = [s - a for s in notes(KICK)["starts"] if a <= s < b]
    key_wav = OUT / "kick-key.wav"
    key_toml = OUT / "kick-key.toml"
    key_toml.write_text(
        f'out = "{key_wav}"\nsample_rate = 48000\ntail_s = 1.0\n[[track]]\nname = "kick"\ninstrument = "drum"\n'
        f"preset = 0\nnotes = [{', '.join(f'[{s:.4f}, 0.2, 36, 110]' for s in kick)}]\n"
    )
    subprocess.run([chain, str(key_toml)], capture_output=True, check=True)
    keyed = {s["dst"] for s in track(KICK)["sends"]}

    lines = [
        f'out = "{OUT / f"theme-{name}.wav"}"',
        "sample_rate = 48000",
        "tail_s = 3.0",
        "",
    ]
    for i, role in THEME.items():
        t = track(i)
        inst, stages = chain_of(t, chain, skipped)
        if i == PICKING and swap is not None:
            inst = chain_of(track(swap), chain, skipped)[0]
        ns = window(notes(i)["notes"], a, b)
        if not inst or not ns:
            continue
        lines += [
            "[[track]]",
            f'name = "{role}"',
            f'instrument = "{inst[0]}"',
            f"params = {toml_table(inst[1])}",
            f"gain_db = {20 * math.log10(max(t['vol'], 1e-4)):.2f}",
            "notes = [" + ", ".join(f"[{s}, {d}, {n}, {v}]" for s, d, n, v in ns) + "]",
            "",
        ]
        for key, params in stages:
            sc = (
                f'"{key_wav}"'
                if t["name"] in keyed and (key == "soothe" or is_key_comp(key, params))
                else '""'
            )
            lines += [
                "  [[track.stage]]",
                f'  plugin = "{key}"',
                f"  sidechain = {sc}",
                f"  params = {toml_table(params)}",
                "",
            ]
    kick_gain = 20 * math.log10(track(KICK)["vol"])
    lines += [
        "[[track]]",
        'name = "kick"',
        f'input = "{key_wav}"',
        f"gain_db = {kick_gain:.2f}",
        "",
    ]
    for fx in snap["master"]:
        key = sdsp_key(fx["name"]) if fx["on"] else None
        if key and key not in INSTRUMENTS:
            lines += [
                "[[master]]",
                f'plugin = "{key}"',
                f"params = {toml_table(values(chain, key, fx['params']))}",
                "",
            ]
    cfg = OUT / f"theme-{name}.toml"
    cfg.write_text("\n".join(lines))
    r = subprocess.run([chain, str(cfg)], capture_output=True, text=True, check=False)
    tail = (r.stderr or r.stdout).strip().splitlines()[-1:]
    print(f"{name:9s} {'ok' if r.returncode == 0 else 'FAILED'} {tail}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("chain")
    ap.add_argument(
        "--from", dest="a", type=float, default=71.52
    )  # the riser into chorus 1
    ap.add_argument("--to", dest="b", type=float, default=101.52)
    ap.add_argument("--only")
    o = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    snap = json.loads(SNAP.read_text())
    skipped = set()
    for name, swap in PALETTES.items():
        if not o.only or name == o.only:
            render(o.chain, snap, name, swap, o.a, o.b, skipped)
    for s in sorted(skipped):
        print("skipped (sdsp-chain has no such plugin):", s)


if __name__ == "__main__":
    main()
