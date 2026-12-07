# /// script
# requires-python = ">=3.11"
# ///
"""Snapshot the theme's tracks from the REAPER project that is open now, through its MCP.

Runs total-reaper-mcp's own server over stdio (its venv has `mcp`) and calls `run_lua` with
reaper_snapshot.lua: per theme track the instrument and FX chain with every parameter
(name, normalized, formatted), sends with channels (the kick's sidechain), plus the master chain.
reaper_arrangement.lua adds regions, markers, the tempo map, and per track every envelope with
its points and every item (position, length, take name: the chord, «kick», «дробь кубыза»).
Nothing is rendered and the project is not changed.

    uv run reaper_snapshot.py            # writes ../assets/reaper-snapshot.json (gitignored)
"""

import json
import subprocess
import sys
from pathlib import Path

MCP = Path.home() / "Music/1music/tools/total-reaper-mcp"
HERE = Path(__file__).parent

CLIENT = """
import asyncio, json, sys
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
async def main():
    p = StdioServerParameters(command=sys.executable, args=["-m", "server.app", "--profile", "dsl-production"])
    async with stdio_client(p) as (r, w), ClientSession(r, w) as s:
        await s.initialize()
        res = await s.call_tool("run_lua", {"code": sys.stdin.read()})
        print(res.content[0].text)
asyncio.run(main())
"""


def run_lua(name: str) -> dict:
    out = subprocess.run(
        [str(MCP / ".venv/bin/python"), "-c", CLIENT],
        input=(HERE / name).read_text(),
        capture_output=True,
        text=True,
        cwd=MCP,
        timeout=170,
        check=True,
    )
    reply = json.loads(out.stdout)
    if not reply.get("ok") or not reply["result"].get("tracks"):
        sys.exit(f"no project open in REAPER, or the bridge failed: {out.stdout[:300]}")
    return reply["result"]


def main() -> None:
    snap = run_lua("reaper_snapshot.lua")
    arr = run_lua("reaper_arrangement.lua")
    snap["regions"], snap["markers"], snap["tempo"] = (
        arr["regions"],
        arr["markers"],
        arr["tempo"],
    )
    notes = run_lua("reaper_notes.lua")["tracks"]
    # by track index: unmuted MIDI notes [start_s, dur_s, pitch, vel] and audio item starts
    snap["notes"] = {
        str(t["i"]): {"name": t["name"], "notes": t["notes"], "starts": t["starts"]}
        for t in notes
        if t["notes"] or t["starts"]
    }
    # every track: level, folder, envelopes with points, items [pos, len, vol, mute, take, note]
    snap["arrangement"] = [
        {k: t[k] for k in ("i", "name", "vol", "mute", "depth", "env", "items")}
        for t in arr["tracks"]
    ]
    snap["project"] = Path(snap["project"]).name
    chains = [t["fx"] for t in snap["tracks"]] + [snap["master"]]
    for f in (f for fx in chains for f in fx):
        f["params"] = {
            p[0]: {"norm": round(p[1], 6), "text": p[2]} for p in f["params"]
        }
    snap["tracks"].sort(key=lambda t: t["i"])
    path = (
        HERE.parent / "assets/reaper-snapshot.json"
    )  # gitignored: unreleased song, family names
    path.write_text(json.dumps(snap, ensure_ascii=False, indent=1) + "\n")
    print(path, len(snap["tracks"]), "tracks")


if __name__ == "__main__":
    main()
