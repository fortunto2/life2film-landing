local want = {[6]=1,[7]=1,[10]=1,[13]=1,[14]=1,[15]=1,[16]=1,[19]=1}
local function chain(tr, master)
  local fx = {}
  for f = 0, reaper.TrackFX_GetCount(tr) - 1 do
    local _, fname = reaper.TrackFX_GetFXName(tr, f, "")
    local _, preset = reaper.TrackFX_GetPreset(tr, f, "")
    local p = {}
    for i = 0, reaper.TrackFX_GetNumParams(tr, f) - 1 do
      local _, pn = reaper.TrackFX_GetParamName(tr, f, i, "")
      local _, fv = reaper.TrackFX_GetFormattedParamValue(tr, f, i, "")
      p[#p+1] = {pn, reaper.TrackFX_GetParamNormalized(tr, f, i), fv}
    end
    fx[#fx+1] = {name=fname, preset=preset, on=reaper.TrackFX_GetEnabled(tr, f), params=p}
  end
  return fx
end
local _, proj = reaper.EnumProjects(-1)
local out = {project = proj, tracks = {}, master = chain(reaper.GetMasterTrack(0))}
for i, _ in pairs(want) do
  local tr = reaper.GetTrack(0, i)
  local _, name = reaper.GetTrackName(tr)
  local rec = {i=i, name=name, vol=reaper.GetMediaTrackInfo_Value(tr,"D_VOL"), pan=reaper.GetMediaTrackInfo_Value(tr,"D_PAN"), nch=reaper.GetMediaTrackInfo_Value(tr,"I_NCHAN"), fx=chain(tr), sends={}}
  for s = 0, reaper.GetTrackNumSends(tr, 0) - 1 do
    local _, dn = reaper.GetTrackSendName(tr, s, "")
    rec.sends[#rec.sends+1] = {dst=dn, vol=reaper.GetTrackSendInfo_Value(tr,0,s,"D_VOL"), srcch=reaper.GetTrackSendInfo_Value(tr,0,s,"I_SRCCHAN"), dstch=reaper.GetTrackSendInfo_Value(tr,0,s,"I_DSTCHAN"), mode=reaper.GetTrackSendInfo_Value(tr,0,s,"I_SENDMODE")}
  end
  out.tracks[#out.tracks+1] = rec
end
return out
