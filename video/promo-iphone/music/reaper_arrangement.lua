local out = {regions = {}, markers = {}, tracks = {}, tempo = {}}
local _, nm, nr = reaper.CountProjectMarkers(0)
for k = 0, nm + nr - 1 do
  local _, isr, pos, rend, name, idx = reaper.EnumProjectMarkers(k)
  if isr then out.regions[#out.regions+1] = {pos, rend, name} else out.markers[#out.markers+1] = {pos, name} end
end
for k = 0, reaper.CountTempoTimeSigMarkers(0) - 1 do
  local _, pos, _, _, bpm, num, den = reaper.GetTempoTimeSigMarker(0, k)
  out.tempo[#out.tempo+1] = {pos, bpm, num, den}
end
for i = 0, reaper.CountTracks(0) - 1 do
  local tr = reaper.GetTrack(0, i)
  local _, name = reaper.GetTrackName(tr)
  local t = {i=i, name=name, vol=reaper.GetMediaTrackInfo_Value(tr,"D_VOL"), mute=reaper.GetMediaTrackInfo_Value(tr,"B_MUTE"),
    depth=reaper.GetMediaTrackInfo_Value(tr,"I_FOLDERDEPTH"), env={}, items={}}
  for e = 0, reaper.CountTrackEnvelopes(tr) - 1 do
    local env = reaper.GetTrackEnvelope(tr, e)
    local _, en = reaper.GetEnvelopeName(env, "")
    local pts = {}
    for p = 0, reaper.CountEnvelopePoints(env) - 1 do
      local _, tm, v = reaper.GetEnvelopePoint(env, p)
      pts[#pts+1] = {math.floor(tm*100+0.5)/100, math.floor(reaper.ScaleFromEnvelopeMode(reaper.GetEnvelopeScalingMode(env), v)*1000+0.5)/1000}
    end
    t.env[#t.env+1] = {name=en, pts=pts}
  end
  for it = 0, reaper.CountTrackMediaItems(tr) - 1 do
    local item = reaper.GetTrackMediaItem(tr, it)
    local take = reaper.GetActiveTake(item)
    local tn = take and select(2, reaper.GetSetMediaItemTakeInfo_String(take, "P_NAME", "", false)) or ""
    local _, note = reaper.GetSetMediaItemInfo_String(item, "P_NOTES", "", false)
    t.items[#t.items+1] = {math.floor(reaper.GetMediaItemInfo_Value(item,"D_POSITION")*100+0.5)/100,
      math.floor(reaper.GetMediaItemInfo_Value(item,"D_LENGTH")*100+0.5)/100,
      reaper.GetMediaItemInfo_Value(item,"D_VOL"), reaper.GetMediaItemInfo_Value(item,"B_MUTE"), tn, note}
  end
  out.tracks[#out.tracks+1] = t
end
return out
