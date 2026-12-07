-- MIDI notes of every track in project seconds [start, dur, pitch, vel], and audio item starts per track.
local out = {tracks = {}}
for i = 0, reaper.CountTracks(0) - 1 do
  local tr = reaper.GetTrack(0, i)
  local _, name = reaper.GetTrackName(tr)
  local notes, starts = {}, {}
  for it = 0, reaper.CountTrackMediaItems(tr) - 1 do
    local item = reaper.GetTrackMediaItem(tr, it)
    local take = reaper.GetActiveTake(item)
    local ipos = reaper.GetMediaItemInfo_Value(item, "D_POSITION")
    local iend = ipos + reaper.GetMediaItemInfo_Value(item, "D_LENGTH")
    local muted = reaper.GetMediaItemInfo_Value(item, "B_MUTE") > 0
    if take and not muted and reaper.TakeIsMIDI(take) then
      local _, n = reaper.MIDI_CountEvts(take)
      for k = 0, n - 1 do
        local _, _, mute, sp, ep, _, pitch, vel = reaper.MIDI_GetNote(take, k)
        local a = reaper.MIDI_GetProjTimeFromPPQPos(take, sp)
        local b = math.min(reaper.MIDI_GetProjTimeFromPPQPos(take, ep), iend)
        if not mute and a >= ipos - 0.001 and a < iend then
          notes[#notes+1] = {math.floor(a*10000+0.5)/10000, math.floor((b-a)*10000+0.5)/10000, pitch, vel}
        end
      end
    elseif take and not muted then
      starts[#starts+1] = math.floor(ipos*10000+0.5)/10000
    end
  end
  out.tracks[#out.tracks+1] = {i = i, name = name, notes = notes, starts = starts}
end
return out
