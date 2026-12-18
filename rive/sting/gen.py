#!/usr/bin/env python3
"""Write sting.rml — the Life2Film logo sting as a Rive file.

The mark (two thick rings and the play triangle) draws itself in about 1.6 s and
then holds; the held frame is the end card. Two view model properties the host
sets:

    still   (boolean)  Reduce Motion — show the final frame, no motion
    replay  (trigger)  play the sting again from the start

Geometry comes from the brand mark, not from here: superduper-site-kit
`brand/life2film/mark/mark-rings.svg` (431x429, centre 215,214.5, outer ring's
middle radius 198.6). Every length below is in units of that radius (R).

Build with `../build.sh` (rive --verify, inspect problems == 0, --once, a
screenshot), never by hand. Edit this file, not the .rml. Stdlib only.
"""
from __future__ import annotations

import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
SIZE = 400                      # artboard, points
CENTRE = SIZE / 2
R = 170.0                       # outer ring's middle radius here; outer edge 1.0815 R = 184 < 200
THICK = 0.163                   # both rings, of R
INNER = 0.68                    # inner ring's middle radius, of R
FPS = 60
DURATION = 96                   # 1.6 s, then the last frame holds

# The outer ring's three arcs, degrees clockwise from 3 o'clock.
ARCS = [(-81.7, 16.9), (33.0, 146.8), (163.5, 262.0)]

# The brand sweep: from START to END in units of R from the centre; stops (position, AARRGGBB).
SWEEP_START, SWEEP_END = (1.167, -1.165), (-1.082, 1.084)
STOPS = [
    (0.0, "FF00F0E0"), (0.0794, "FF00F0E0"), (0.1703, "FF00B9FF"), (0.2091, "FF00B9FF"),
    (0.3089, "FF007AFF"), (0.3515, "FF007AFF"), (0.5969, "FFFF4DAA"), (0.6454, "FFFF4DAA"),
    (0.8732, "FFFFB700"), (1.0, "FFFEFF00"),
]
# The wheel's p2, for the play triangle (same as rive/wheel/gen.py's centre_mark).
P2 = [(0.0, "FF00F2E0"), (0.1, "FF017AFF"), (0.5, "FFFA3FA5"), (0.9, "FFFFA61D"), (1.0, "FFFEFF00")]

# The play triangle of the mark: 0.571 R tall, 0.509 R across, its box centred 0.07 R right
# of the rings' centre (mark-rings.svg: x 178.4..279.5, y 157.7..271.0).
TRI_W, TRI_H, TRI_DX = 0.571 * R, 0.509 * R, 0.07 * R

# Timing, frames at 60 fps.
INNER_ON = (0, 30)              # 0 → 0.5 s
ARC_FIRST, ARC_STAGGER, ARC_LAST_END = 15, 7.2, 60   # 0.25 s, 0.12 s, 1.0 s
ARC_LEN = ARC_LAST_END - (ARC_FIRST + 2 * ARC_STAGGER)
SWEEP_DEG = 40
POP = (54, 69, 78)              # 0.9 s scale 0, 1.15 s 1.15, 1.3 s 1

EASE_OUT = (0.0, 0.0, 0.58, 1.0)
EASE_OUT_BACK = (0.34, 1.3, 0.64, 1.0)
EASE_IO = (0.42, 0.0, 0.58, 1.0)

# ids — one namespace for the whole document
ARTBOARD, STYLE, MACHINE, LAYER = "0:2", "0:5", "0:3", "0:4"
ST_STING, ST_STILL, ST_RESTART = "0:6", "0:7", "0:8"
ANIM_STING, ANIM_STILL, ANIM_RESTART = "0:20", "0:21", "0:22"
INNER_SHAPE, INNER_TRIM = "0:30", "0:31"
ARC_SHAPE = ["0:40", "0:42", "0:44"]
ARC_TRIM = ["0:41", "0:43", "0:45"]
TRIANGLE = "0:50"
VM, VM_INSTANCE, VM_STILL, VM_REPLAY = "0:100", "0:101", "0:102", "0:103"

BOOL_KEY, TRIGGER_KEY = 634, 686  # BindableProperty{Boolean,Trigger}.propertyValue


def arc_fraction(deg: float) -> float:
    """A Rive ellipse path starts at 12 o'clock and runs clockwise; 3 o'clock is 0.25."""
    return (deg + 90.0) / 360.0


def arc_trim(i: int) -> tuple[float, float]:
    a, b = ARCS[i]
    return round(arc_fraction(a), 5), round(arc_fraction(b), 5)


def brand_gradient() -> str:
    (sx, sy), (ex, ey) = SWEEP_START, SWEEP_END
    stops = "".join(f'\n          <GradientStop colorValue="{c}" position="{p}"/>' for p, c in STOPS)
    return (
        f'<LinearGradient startX="{sx * R:.2f}" startY="{sy * R:.2f}" endX="{ex * R:.2f}" endY="{ey * R:.2f}" name="Gradient">'
        f"{stops}\n        </LinearGradient>"
    )


def p2_gradient(r: float) -> str:
    stops = "".join(f'\n          <GradientStop colorValue="{c}" position="{p}"/>' for p, c in P2)
    return (
        f'<LinearGradient startX="{r:.1f}" startY="{-r:.1f}" endX="{-r:.1f}" endY="{r:.1f}" name="Gradient">'
        f"{stops}\n        </LinearGradient>"
    )


def ring_shape(name: str, sid: str, tid: str, radius: float, start: float, end: float) -> str:
    # Shapes stay unrotated so the brand sweep stays fixed on the artboard; the arcs
    # sweep in by the trim's offset instead.
    d = 2 * radius
    return f"""    <Shape x="{CENTRE}" y="{CENTRE}" name="{name}" id="{sid}">
      <Ellipse width="{d:.2f}" height="{d:.2f}" originX="0.5" originY="0.5" name="Path"/>
      <Stroke thickness="{THICK * R:.2f}" cap="round" join="round" name="Stroke">
        {brand_gradient()}
        <TrimPath start="{start}" end="{end}" offset="0" modeValue="1" name="Trim" id="{tid}"/>
      </Stroke>
    </Shape>"""


def play_triangle() -> str:
    # Rotated a quarter turn to point right, as in the wheel's centre_mark.
    return f"""    <Shape x="{CENTRE + TRI_DX:.2f}" y="{CENTRE}" rotation="{math.pi / 2:.6f}" name="Play" id="{TRIANGLE}">
      <Triangle width="{TRI_W:.2f}" height="{TRI_H:.2f}" originX="0.5" originY="0.5" name="Path"/>
      <Fill name="Fill">
        {p2_gradient(TRI_W / 2)}
      </Fill>
    </Shape>"""


def kf(keys: list[tuple]) -> str:
    """keys: [(frame, value[, ease])]; the ease shapes the segment the key starts."""
    out = []
    for n, k in enumerate(keys):
        f, v = int(k[0]), round(k[1], 5)
        ease = k[2] if len(k) > 2 else None
        if n == len(keys) - 1 or ease is None:
            out.append(f'          <KeyFrameDouble value="{v}" frame="{f}" interpolationType="linear"/>')
        else:
            x1, y1, x2, y2 = ease
            out.append(
                f'          <KeyFrameDouble value="{v}" frame="{f}" interpolationType="cubic">'
                f'<CubicEaseInterpolator x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"/></KeyFrameDouble>'
            )
    return "\n".join(out)


def keyed(obj: str, tracks: dict[str, list[tuple]]) -> str:
    props = "\n".join(
        f'        <KeyedProperty property="{p}">\n{kf(keys)}\n        </KeyedProperty>'
        for p, keys in tracks.items()
    )
    return f'      <KeyedObject objectId="{obj}">\n{props}\n      </KeyedObject>'


def sting_keys() -> str:
    a, b = INNER_ON
    out = [
        keyed(INNER_TRIM, {"end": [(a, 0, EASE_OUT), (b, 1)]}),
        keyed(INNER_SHAPE, {"opacity": [(a, 0, EASE_OUT), (a + 3, 1)]}),
    ]
    sweep = SWEEP_DEG / 360.0
    for i in range(3):
        t0 = round(ARC_FIRST + i * ARC_STAGGER)   # key frames are whole frames: 15, 22, 29
        t1 = round(t0 + ARC_LEN)
        start, end = arc_trim(i)
        out.append(keyed(ARC_TRIM[i], {
            # offset 1 - sweep → 1 is the same as -40° → 0°, kept positive.
            "offset": [(0, 1 - sweep), (t0, 1 - sweep, EASE_OUT), (t1, 1)],
            "end": [(0, start), (t0, start, EASE_OUT), (t1, end)],
        }))
        out.append(keyed(ARC_SHAPE[i], {"opacity": [(0, 0), (t0, 0, EASE_OUT), (t0 + 4, 1)]}))
    p0, p1, p2 = POP
    scale = [(0, 0), (p0, 0, EASE_OUT_BACK), (p1, 1.15, EASE_IO), (p2, 1)]
    out.append(keyed(TRIANGLE, {"scaleX": scale, "scaleY": scale}))
    return "\n".join(out)


def still_keys() -> str:
    """The final frame, keyed explicitly so a jump here from mid-sting lands on it."""
    out = [
        keyed(INNER_TRIM, {"end": [(0, 1)]}),
        keyed(INNER_SHAPE, {"opacity": [(0, 1)]}),
    ]
    for i in range(3):
        out.append(keyed(ARC_TRIM[i], {"offset": [(0, 1)], "end": [(0, arc_trim(i)[1])]}))
        out.append(keyed(ARC_SHAPE[i], {"opacity": [(0, 1)]}))
    out.append(keyed(TRIANGLE, {"scaleX": [(0, 1)], "scaleY": [(0, 1)]}))
    return "\n".join(out)


def condition(prop: str, kind: str, value: str | None = None) -> str:
    key = BOOL_KEY if kind == "Boolean" else TRIGGER_KEY
    right = (
        f'<TransitionValueBooleanComparator value="{value}"/>' if kind == "Boolean"
        else "<TransitionValueTriggerComparator/>"
    )
    return f"""            <TransitionViewModelCondition opValue="equal">
              <TransitionPropertyViewModelComparator>
                <BindableProperty{kind}>
                  <DataBindContext sourcePathIds="{VM}-{prop}" propertyKey="{key}"/>
                </BindableProperty{kind}>
              </TransitionPropertyViewModelComparator>
              {right}
            </TransitionViewModelCondition>"""


def still(value: str) -> str:
    return condition(VM_STILL, "Boolean", value)


def replay() -> str:
    return condition(VM_REPLAY, "Trigger")


def document() -> str:
    shapes = [ring_shape("Inner ring", INNER_SHAPE, INNER_TRIM, INNER * R, 0, 1)]
    for i in range(3):
        start, end = arc_trim(i)
        shapes.append(ring_shape(f"Arc {i + 1}", ARC_SHAPE[i], ARC_TRIM[i], R, start, end))
    shapes.append(play_triangle())
    shapes_xml = "\n".join(shapes)
    return f"""<Rive version="1" kind="fragment">
  <Artboard defaultStateMachineId="{MACHINE}" viewModelId="{VM}" viewModelInstanceId="{VM_INSTANCE}" styleId="{STYLE}" width="{SIZE}" height="{SIZE}" name="Sting" id="{ARTBOARD}">
    <LayoutComponentStyle name="Artboard Style" id="{STYLE}"/>
    <StateMachine name="Main" id="{MACHINE}">
      <StateMachineLayer name="Motion" id="{LAYER}">
        <AnyState x="320" y="-120"/>
        <ExitState x="480" y="-120"/>
        <EntryState x="0" y="0">
          <StateTransition stateToId="{ST_STILL}">
{still("true")}
          </StateTransition>
          <StateTransition stateToId="{ST_STING}"/>
        </EntryState>
        <AnimationState x="160" y="0" animationId="{ANIM_STING}" id="{ST_STING}">
          <StateTransition stateToId="{ST_STILL}">
{still("true")}
          </StateTransition>
          <StateTransition stateToId="{ST_RESTART}">
{replay()}
          </StateTransition>
        </AnimationState>
        <AnimationState x="320" y="0" animationId="{ANIM_STILL}" id="{ST_STILL}">
          <StateTransition stateToId="{ST_STING}">
{replay()}
{still("false")}
          </StateTransition>
        </AnimationState>
        <AnimationState x="160" y="160" animationId="{ANIM_RESTART}" id="{ST_RESTART}">
          <StateTransition stateToId="{ST_STING}" enableExitTime="true" exitTimeIsPercetange="true" exitTime="100"/>
        </AnimationState>
      </StateMachineLayer>
    </StateMachine>

{shapes_xml}

    <LinearAnimation fps="{FPS}" duration="{DURATION}" name="Sting" id="{ANIM_STING}">
{sting_keys()}
    </LinearAnimation>
    <LinearAnimation fps="{FPS}" duration="1" name="Still" id="{ANIM_STILL}">
{still_keys()}
    </LinearAnimation>
    <LinearAnimation fps="{FPS}" duration="1" name="Restart" id="{ANIM_RESTART}"/>
  </Artboard>

  <ViewModel defaultInstanceId="{VM_INSTANCE}" name="Sting" id="{VM}">
    <ViewModelPropertyBoolean name="still" id="{VM_STILL}"/>
    <ViewModelPropertyTrigger name="replay" id="{VM_REPLAY}"/>
    <ViewModelInstance exports="true" name="Default" id="{VM_INSTANCE}">
      <ViewModelInstanceBoolean propertyValue="false" viewModelPropertyId="{VM_STILL}"/>
      <ViewModelInstanceTrigger viewModelPropertyId="{VM_REPLAY}"/>
    </ViewModelInstance>
  </ViewModel>
</Rive>
"""


if __name__ == "__main__":
    (HERE / "sting.rml").write_text(document(), encoding="utf-8")
    (HERE / "rive.yaml").write_text("name: sting\n", encoding="utf-8")
    print(f"wrote {HERE / 'sting.rml'} ({len(ARCS)} arcs, {DURATION / FPS:.1f}s then hold)")
