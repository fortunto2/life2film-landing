# /// script
# requires-python = ">=3.11"
# ///
"""The Life2Film theme as an OpenSoundtrack style (soundtrack 0.2 format), written from the REAPER snapshot.

Everything is read from «Выше и дальше» as Rustam set it: chords from the items named by chord,
bass and kick rhythms per energy level (interlude = low, verse 1 = mid, chorus 1 = high), the synth
line's rhythms, each layer's instrument with his knobs and FX, track levels, the kick sidechain as
`pump`, the wind riser and the master. The result goes to assets/ (gitignored): it is lifted from an
unreleased song.

    uv run life2film_style.py <sdsp-chain>     # → ../assets/life2film.toml
    soundtrack realise ad-30 --theme t.json --style ../assets/life2film.toml

Until `soundtrack style-from-snapshot` exists (superduper-dsp v0.2c) this script is the bridge.
"""

import argparse
import bisect
import collections
import functools
import json
import math
import re
import subprocess

from theme import HERE, SNAP, chain_of, is_key_comp, values

OUT = SNAP.parent / "life2film.toml"
ROOT = {
    "Ab": 8,
    "Eb/G": 3,
    "Fm": 5,
    "Db": 1,
    "Cm": 0,
    "Eb": 3,
}  # pitch class of the chord root
# The theme is a pedal: his picking holds Eb3 Ab3 C4 while the bass walks G F Db C,
# so each chord item is the Ab triad over that bass (a slash degree), not Andrey's Fm/Db.
DEGREE = {
    "Ab": "I",
    "Eb/G": "I/7",
    "Fm": "I/6",
    "Db": "I/4",
    "Cm": "I/3",
    "Bbm": "I/2",
    "Eb": "I/5",
}
SLASH = {
    "Ab": "Ab",
    "Eb/G": "Ab/G",
    "Fm": "Ab/F",
    "Db": "Ab/Db",
    "Cm": "Ab/C",
    "Bbm": "Ab/Bb",
    "Eb": "Ab/Eb",
}
THEME = HERE / "life2film.theme.json"
# Regions are read through soundtrack's vocab (`soundtrack vocab`, after RU below): «Припев 1 · …» is (chorus, 1).
# What the style takes from where is said in role ids, never in his region names.
LEVELS = {"low": ("interlude", 1), "mid": ("verse", 1), "high": ("chorus", 1)}
SECTIONS = {  # style section role → the song's (role, number) it is drawn from
    "intro": ("interlude", 1),  # his Интро is the 2015 guitar, not the theme
    "verse": ("verse", 1),
    "pre": ("pre", 1),  # build plays like pre (vocab plays_like)
    "chorus": ("chorus", 1),
    "drop": ("chorus", 1),
    "hook": ("chorus", 1),
    "reveal": ("chorus", 2),
    "outro": ("final", 1),
}
LAYERS = {  # style layer → his track (start of its name)
    "arp": "Кубыз · перебор",
    "harmony": "Аккорды Андрея",
    "bass": "Бас 808",
    "counter": "Синт низ",
    "melody": "Синт верх",
}
TEXTURES = {
    "intro": ["arp"],
    "verse": ["arp", "counter"],
    "pre": ["arp"],  # build plays like pre
    "chorus": ["arp", "counter"],
    "drop": ["arp", "counter"],
    "hook": ["arp"],
    "reveal": ["arp"],
    "outro": ["arp"],
    "low": ["arp"],
    "mid": ["arp", "counter"],
    "high": ["arp", "counter"],
}


def toml_value(v):
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, str):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, dict):
        return (
            "{ "
            + ", ".join(
                f"{json.dumps(k, ensure_ascii=False)} = {toml_value(x)}"
                for k, x in v.items()
            )
            + " }"
        )
    if isinstance(v, list | tuple):
        return "[" + ", ".join(toml_value(x) for x in v) + "]"
    if isinstance(v, int):
        return str(v)
    return repr(round(float(v), 4))


# His project names regions in Russian; vocab is English only. This is the boundary
# between his words and the domain's: the first word of a region → its vocab name.
RU = {
    "Интро": "Intro",
    "Проигрыш": "Interlude",
    "Куплет": "Verse",
    "Пре": "Pre-chorus",
    "Нагнетание": "Build",
    "Припев": "Chorus",
    "Дроп": "Drop",
    "Брейк": "Break",
    "Диалог": "Dialogue",
    "Бридж": "Bridge",
    "Финал": "Final chorus",
    "Аутро": "Outro",
}


@functools.cache
def vocab_names():
    """Every name a role goes by (ru, en, aliases), lower case → role id."""
    roles = json.loads(
        subprocess.run(
            ["soundtrack", "vocab"], capture_output=True, check=True, text=True
        ).stdout
    )["roles"]
    return {
        n.lower(): r["id"] for r in roles for n in (r["id"], r["en"], *r["aliases"])
    }


def parse_region(name):
    """«Припев 1 · любой комментарий» → ("chorus", 1); a name vocab does not know → (None, 0)."""
    m = re.match(r"\s*(.+?)(?:\s+(\d+))?\s*(?:·|$)", name)
    if not m:
        return (None, 0)
    return (vocab_names().get(RU.get(m[1], m[1]).lower()), int(m[2] or 1))


class Song:
    def __init__(self, snap):
        self.s = snap
        self.beats = [p[0] for p in snap["tempo"]]  # one tempo point per beat
        self.downbeat = (
            self.beat_raw(self.region(("verse", 1))[0]) % 4
        )  # regions start on bar lines

    def beat_raw(self, t):
        b = self.beats
        i = max(0, min(bisect.bisect_right(b, t) - 1, len(b) - 2))
        return i + (t - b[i]) / (b[i + 1] - b[i])

    def beat(self, t):
        return self.beat_raw(t) - self.downbeat

    def region(self, section):
        """(start, end) of the song's section, a (role id, number) from vocab."""
        return next(
            (a, b) for a, b, n in self.s["regions"] if parse_region(n) == section
        )

    def track(self, prefix):
        return next(t for t in self.s["tracks"] if t["name"].startswith(prefix))

    def arr(self, prefix):
        return next(t for t in self.s["arrangement"] if t["name"].startswith(prefix))

    def rhythm(self, times, region, grid=4):
        """The bar pattern that repeats most in a region, positions in beats from the bar line."""
        a, b = self.region(region)
        bars = collections.defaultdict(set)
        for t in times:
            if a <= t < b:
                x = self.beat(t)
                pos = round((x % 4) * grid) / grid
                bars[int(x // 4) + (pos >= 4)].add(pos % 4)
        common = collections.Counter(
            tuple(sorted(v)) for v in bars.values()
        ).most_common(1)
        return list(common[0][0]) if common else []

    def chords(self, region):
        a, b = self.region(region)
        names = [
            it[4]
            for it in self.arr("Аккорды · целый")["items"]
            if a - 0.1 <= it[0] < b - 0.1
            and not it[3]  # item times are rounded to 10 ms
        ]
        degs = [DEGREE.get(n, "I") for n in names]
        groups = [degs[i : i + 4] for i in range(0, len(degs) - 3, 4)]
        return groups or [[degs[0]] * 4 if degs else ["I"] * 4]

    def melody_rhythms(self, prefix, region):
        a, b = self.region(region)
        bars = collections.defaultdict(list)
        for s, _, _, _ in self.s["notes"][str(self.track(prefix)["i"])]["notes"]:
            if a <= s < b:
                x = self.beat(s)
                bars[int(x // 4)].append(round((x % 4) * 4) / 4)
        out = []
        for on in bars.values():
            on = sorted(set(on))
            durs = [y - x for x, y in zip(on, [*on[1:], 4.0], strict=True)]
            if (
                on
                and on[0] == 0
                and all(d > 0 for d in durs)
                and tuple(durs) not in map(tuple, out)
            ):
                out.append(durs)
        return out[:4]


def voice(song, chain, prefix, skipped, keyed):
    t = song.track(prefix)
    inst, stages = chain_of(t, chain, skipped)
    v = {"instrument": inst[0]}
    params = dict(inst[1])
    if "Preset" in params:
        v["preset"] = int(params.pop("Preset"))
    v["params"] = params
    v["gain_db"] = round(20 * math.log10(max(t["vol"], 1e-4)), 2)
    pump = t["name"] in keyed
    if pump:
        v["pump"] = True
    v["fx"] = [
        {"plugin": k, "params": p}
        for k, p in stages
        if not (pump and is_key_comp(k, p))
    ]
    return v


def figure(song, prefix, region):
    """One bar of a line as [beat, tone, octave] over the bar's chord (tone 0/1/2 = root/third/fifth).

    Octave 0 is the chord root nearest at or below the bar's first note."""
    a, b = song.region(region)
    items = song.arr("Аккорды · целый")["items"]
    notes = song.s["notes"][str(song.track(prefix)["i"])]["notes"]
    for it in items:
        if not (a - 0.1 <= it[0] < b) or it[4] not in ROOT:
            continue
        bar = sorted(
            (round((song.beat(s) % 4) * 4) / 4, n)
            for s, _, n, _ in notes
            if it[0] - 0.01 <= s < it[0] + it[1] - 0.01
        )
        if not bar:
            continue
        root = ROOT[it[4]]
        base = bar[0][1] - (bar[0][1] - root) % 12
        out = []
        for beat, n in bar:
            iv = (n - base) % 12
            tone = {0: 0, 3: 1, 4: 1, 7: 2}.get(iv)
            if tone is None:
                continue
            octave = (n - base - iv) // 12
            out.append([beat, tone, octave])
        return out
    return []


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("chain")
    o = ap.parse_args()
    snap = json.loads(SNAP.read_text())
    song, skipped = Song(snap), set()
    kick = song.track("Бочка ·")
    keyed = {s["dst"] for s in kick["sends"]}
    kicks = snap["notes"][str(kick["i"])]["starts"]
    bass_on = [n[0] for n in snap["notes"][str(song.track("Бас 808")["i"])]["notes"]]

    L = [
        'name = "life2film"',
        (
            'description = "Life2Film theme (Rustam, «Выше и дальше»): Ab major, an Ab pedal over a walking bass (Ab/G Ab/F Ab/Db), the 2015 picking motif, '
            "kubyz bass with an 808 sub, Andrey's pad, kick pump, wind riser into the chorus\""
        ),
        "",
    ]
    L.append("[progressions.major]")
    L.append('default = [["I", "I/7", "I/6", "I/4"]]  # Ab over a walking bass G F Db')
    for role, reg in SECTIONS.items():
        L.append(f"{role} = {toml_value(song.chords(reg))}")
    L += [
        "",
        "[cadences]",
        'major = [["I/7", "I"]]  # the pedal resolves Ab/G → Ab, no Eb',
        "",
        "[borrowed]",
        "major = []",
        "",
        "[bass]",
    ]
    for lvl, reg in LEVELS.items():
        L.append(f"{lvl} = {toml_value(song.rhythm(bass_on, reg) or [0.0])}")
    L += [
        "approach = false",
        "",
        "[melody]",
        f"rhythms = {toml_value(song.melody_rhythms('Синт верх', ('chorus', 1)) or [[1.0, 1.0, 1.0, 1.0]])}",
        "",
    ]
    hats = {
        "low": [],
        "mid": [0.5, 1.5, 2.5, 3.5],
        "high": [0.5, 1.5, 2.5, 3.5],
    }  # «Хэт · яркий: на «и»»
    for lvl, reg in LEVELS.items():
        L.append(f"[drums.{lvl}]")
        L.append(f"kick = {toml_value(song.rhythm(kicks, reg, grid=8) or [0.0])}")
        if hats[lvl]:
            L.append(f"hat = {toml_value(hats[lvl])}")
        if lvl == "high":
            L.append("open = [3.5]")  # «Открытый хэт кубыз · и после 4»
        L.append("")
    arp = figure(song, "Кубыз · перебор", ("chorus", 1))
    if arp:
        L += ["[figures]", f"arp = {toml_value(arp)}  # his picking, one bar", ""]
    L.append("[textures]")
    L += [f"{k} = {toml_value(v)}" for k, v in TEXTURES.items()]
    L.append("")
    L += [
        "[palette.drums.any]",
        'instrument = "drum"',
        "preset = 0",
        f"gain_db = {round(20 * math.log10(kick['vol']), 2)}",
        "",
    ]
    for layer, prefix in LAYERS.items():
        v = voice(song, o.chain, prefix, skipped, keyed)
        if layer == "bass":  # «Саб 808 · под кубыз-басом (те же ноты)»
            sub = voice(song, o.chain, "Саб 808", skipped, keyed)
            sub.pop("pump", None)
            v["also"] = [sub]
        L.append(f"[palette.{layer}.any]")
        L += [f"{k} = {toml_value(x)}" for k, x in v.items()]
        L.append("")

    comp = next(
        f
        for f in song.track("Кубыз · перебор")["fx"]
        if f["on"] and "Compressor" in f["name"]
    )
    cp = values(o.chain, "compressor", comp["params"])
    pump = {
        k: cp[k]
        for k in ("Threshold", "Ratio", "Attack", "Release", "Range")
        if k in cp
    } | {"Key": 1.0}
    riser_t = song.track("Нагнетание · ветер")
    _, r_fx = chain_of(riser_t, o.chain, skipped)
    riser = {
        "instrument": "wind",
        "params": values(
            o.chain,
            "wind",
            next(f for f in riser_t["fx"] if "Wind" in f["name"])["params"],
        ),
        "gain_db": round(20 * math.log10(riser_t["vol"]), 2),
        "fx": [{"plugin": k, "params": p} for k, p in r_fx if k != "wind"],
    }
    riser["params"].pop("Preset", None)
    # his drop build: Space Distance/Spread envelopes rise over the pre and snap back on the chorus
    follow = {
        e["name"].split(" / ")[0]: [e["pts"][0][1], max(v for _, v in e["pts"])]
        for e in song.arr("Нагнетание · ветер")["env"]
        if "Space" in e["name"] and len(e["pts"]) > 1
    }
    for st in riser["fx"]:
        if st["plugin"] == "space" and follow:
            st["follow"] = follow
    master = []
    for f in snap["master"]:
        from theme import sdsp_key

        k = sdsp_key(f["name"]) if f["on"] else None
        if k:
            p = values(o.chain, k, f["params"])
            if k == "compressor":
                p["SC HPF"] = (
                    1.0  # b21472 stored 120 Hz; today's SC HPF is a 0..3 step, 1 = its default
                )
            master.append({"plugin": k, "params": p})
    L += [
        "[mix]",
        "lufs = -14.0",
        "riser_bars = 2  # «последние 2 такта пре»",
        f"pump = {toml_value(pump)}",
        f"riser = {toml_value(riser)}",
        f"master = {toml_value(master)}",
        "",
    ]
    OUT.write_text("\n".join(L))
    print(OUT)
    a, b = song.region(("chorus", 1))
    names = [
        it[4]
        for it in song.arr("Аккорды · целый")["items"]
        if a - 0.1 <= it[0] < b - 0.1 and not it[3]
    ]
    theme = {
        "name": "life2film",
        "key": "Ab",
        "mode": "major",
        "bpm": 68,
        "chords": [SLASH.get(n, "Ab") for n in names[:8]],
    }
    THEME.write_text(json.dumps(theme, ensure_ascii=False) + "\n")
    print(THEME, theme["chords"])
    for s in sorted(skipped):
        print("skipped:", s)


if __name__ == "__main__":
    main()
