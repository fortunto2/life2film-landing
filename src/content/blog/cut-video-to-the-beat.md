---
title: "Beat cut: cut your video to the beat, free in the browser"
description: "Beat cut online: drop up to 10 clips and a song, get a montage cut on the beat, nothing uploaded. Plus CapCut, Filmora, GoPro Quik compared, and how to cut to the beat by hand."
date: 2026-07-31
updated: 2026-12-24
source: wiki/cut-video-to-the-beat.md
---

**Which tools cut video to the beat automatically?** CapCut (Auto Cut) and Filmora (Auto Beat
Sync) take the clips you hand them and a song, and cut them to the beat on the timeline for you to fix.
GoPro Quik does the same for the clips you pick. Life2Film, an iPhone app, also picks the moments: it
goes through a whole camera roll, on the phone; in a browser, the free
[auto montage](/tools/auto-montage/) takes up to 10 clips and a song and cuts the best moments onto
its beats, nothing uploaded. To find a song's tempo and every beat first, the free
[BPM detector](/tools/bpm-detector/) runs in the browser. The rest of this page is how to do it by
hand. *Updated 24 Dec 2026.* More on the automatic route: [Auto beat sync](/blog/auto-beat-sync-apps/).

Two montages of the same holiday, same clips, same song. One feels like a film. The other feels like
a slideshow. The usual difference is not colour grading or transitions. It is whether the cuts land
with the music or across it.

## What the ear is actually catching

Music is organised in bars, and bars have a strong first beat, the downbeat. When a shot changes on
that beat, the change reads as intentional, because two things you were already tracking resolve at
the same moment. When it lands a third of a second early, nothing is obviously wrong, and the whole
thing still feels amateur. The eye does not notice the offset; the body does.

This is why a cut placed on a downbeat can carry a mediocre shot, and why a beautiful shot cut at a
random moment still feels loose.

Two more rules worth knowing before any tool gets involved:

- **Cut on motion, not before it.** If someone is about to jump, cut as they leave the ground, not
  while they crouch. The movement carries across the edit.
- **Match the cutting rate to the section.** A verse can hold four-second shots. A chorus usually
  wants one or two. Keeping one rhythm throughout is the single most common reason a montage drags.

## Doing it by hand

Any editor with a waveform will do: CapCut, InShot, iMovie, LumaFusion, Premiere.

1. Drop the track on the timeline first, before any video. The music is the structure; the footage
   fills it.
2. Zoom in until you can see individual peaks. In most dance and pop tracks the kick drum shows up as
   an obvious spike, roughly every half second at 120 BPM.
3. Play through once and tap a marker on the strong beats. Do not mark every beat. Mark the ones
   that start a bar. You want fewer, stronger anchors.
4. Trim clips so each ends on a marker. Adjust the start, not the end, when a clip is slightly long:
   the ending is what the viewer feels.
5. Watch it once with your eyes closed. If the cuts are wrong you will hear the mismatch even without
   seeing it.

For a one-minute montage this is about twenty minutes of work, and it is worth doing manually at
least once. After that you know what the automatic tools are supposed to be doing, and you can tell
when they got it wrong.

If step three is the part you want to skip, the [BPM detector](/tools/bpm-detector/) gives you the
tempo and the time of every beat, and exports the grid as markers for Resolve, Premiere, Final Cut
or Audacity. You still choose the shots; you just stop tapping.

## What the automatic tools do

Beat detection is a solved signal-processing problem. The software computes an onset envelope (how
sharply energy rises across the spectrum, moment to moment), finds the periodicity in those onsets to
estimate tempo, then picks which of those onsets are downbeats. Good implementations also track tempo
drift, which matters for live recordings and anything not made to a click.

What tools do with that information differs, and it is where they separate:

| Approach | What you get |
|---|---|
| **Snap to grid** (Canva, most templates) | Cuts every N beats regardless of content. Rhythmically correct, visually monotonous |
| **Snap on edit** (Bitcut, beat markers in CapCut) | You choose clips, trims re-snap to the nearest beat. Precise, still your selection |
| **Analyse then place** (Beatleap, Life2Film) | The tool ranks the footage and decides which moment goes on which beat |

The third is harder and fails more interestingly. A tool that both selects and places has to decide
what a good moment is, which is a judgement call, and it will sometimes disagree with you about your
own footage.

## Where automation actually helps

Not with a carefully planned three-shot sequence. Do that by hand, you will be faster.

It helps at volume. Forty clips from a weekend, several hundred from a trip. Marking beats by hand
scales linearly with clip count; beat detection does not. The realistic workflow is to let a tool
place the cuts, watch once, then fix the two or three that are wrong. Twenty minutes becomes two,
and the tedious part is the part you handed over.

It also helps when the music is not steady. Live recordings drift, and a fixed grid drifts away from
them audibly by the second chorus. Detection that tracks tempo follows the drift; a human marking
peaks by hand at 2 a.m. does not.

## Trying it

In [Life2Film](/), pick a track and the edits land on its beats. Tempo and beat positions come from
analysing the audio on the phone. It does not reliably know which beat starts a bar (in our August
2026 test its downbeat guess was usually wrong), so when the downbeat matters, check those cuts. If
you disagree with a placement, change the length or the track and it re-cuts. Films up to a minute
are free, as is a film of a year; other longer films need Pro.

Worth knowing either way: once you have marked beats by hand a few times, you stop being able to
un-hear a montage that ignores them.

To skip the manual part, the guide to [editing video with an AI agent](/guides/edit-video-with-ai-agents/)
asks for a beat-matched cut in plain words, and [how the automatic apps place cuts](/blog/auto-beat-sync-apps/)
compares CapCut, Filmora and the rest.

## Questions

### Which tools cut video clips to the beat of music automatically?

On a phone: CapCut (Auto Cut and beat templates), GoPro Quik, Splice and [Life2Film](/), which picks the
moments as well as the cut points. On a desktop: Premiere Pro's Remix and Beat Edit, DaVinci Resolve with
markers from a beat script, Filmora's Auto Beat Sync. In the browser with nothing uploaded:
[the automatic montage tool](/tools/auto-montage/) here takes several clips and a song and cuts them on
its beats. The comparison is in [how the automatic apps place cuts](/blog/auto-beat-sync-apps/).

### How do I find the beats of a song first?

The free [BPM and beat detector](/tools/bpm-detector/) reads the tempo and every beat from an audio
file in the browser. Mark those times in your editor, or skip the marking and use the
[automatic montage](/tools/auto-montage/).

### Cut on the beat, or just before it?

On it for picture changes; one or two frames early when the shot carries a motion that should hit
the beat, because the eye registers the cut a little after it happens.

## Ready to copy

The same methods as prompts and skills in the SuperDuperAI library:

- [Beat-sync cutting: cut on the beat, not on every beat](https://superduperai.co/library/beat-sync-cut-not-every-beat/)
- [Beat times and downbeats from a song in Node, with life2film-engine](https://superduperai.co/library/beat-times-and-downbeats-from-a-song-with-node/)
