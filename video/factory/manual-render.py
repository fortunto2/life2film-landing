"""Render one captured recorder or tap session with the Life2Film Studio template."""
import json, os, subprocess, sys
from pathlib import Path

name = sys.argv[1]
rows = json.load(open('video/factory/manual.json'))[name]
work = Path('_work')
project = work/'studio'
assets = project/'assets'
def run(*args):
    subprocess.run(args, check=True)
def ff(*args):
    run('ffmpeg','-loglevel','error','-y',*args)
def duration(path):
    return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',path]))

film = json.load(open('video/creatives/bpm-detector-916.json'))
mark = film['layers'][0]
intro, outro = film['slides'][0], film['slides'][-1]
intro.pop('audio')
intro.pop('from')
intro.pop('pulse')
intro.pop('trust')
outro.pop('trust')
outro['url'] = 'life2film.com/tools/'+name
key = name+'-916'
film.update(id=key, status='draft', product='life2film-tools', title=rows[-1][0], hook=rows[0][0], slides=[])
for field in ('out','poster','qc'):
    film.pop(field,None)
voice = []
keys, words, cues = [], [], []
start = 0
for i,(label,line) in enumerate(rows):
    audio = work/f'{name}-{i}.wav'
    if name=='voice-recorder' and i==1:
        audio=work/'voice-recorder.result'
    speech=duration(audio)
    length=round(speech+.38,3)
    if i==5:length=max(length,3.6)
    voice.extend(['-i',audio])
    keys.append(dict(mark['keys'][0 if i==0 else -1 if i==5 else 2],t=start))
    cues.append(dict(sound='synth:whoosh',at=max(0,start-.25),gain=.18))
    for j,word in enumerate(line.split()):
        step=speech/len(line.split())
        words.append([word, round(start+.08+j*step,3),round(start+.08+(j+1)*step,3)])
    if i==0:
        slide=dict(intro,text=label)
    elif i==5:
        slide=outro
    else:
        source = [None,8,0,4,9] if name=='tap-tempo' else [None,3,0,1,3]
        inputs=['-loop','1','-i',work/f'{name}-{source[i]}.png']
        vf='scale=704:996:force_original_aspect_ratio=decrease,pad=704:996:(ow-iw)/2:(oh-ih)/2:0x090a25'
        if i==1 and name in ('screen-recorder','webcam-recorder'):
            inputs=['-stream_loop','-1','-i',work/f'{name}.result']
        if i==1 and name=='voice-recorder':
            inputs=['-i',audio]
            vf='showwavespic=s=680x300:colors=0x00f2e0,loop=loop=-1:size=1:start=0,pad=704:996:(ow-iw)/2:(oh-ih)/2:0x090a25'
        asset=f'assets/{name}-{i}.mp4'
        ff(*inputs,'-t',str(length+.3),'-an','-filter_complex',vf+',setsar=1,format=yuv420p','-r','25','-c:v','libx264',project/asset)
        slide={'type':'web','asset':asset,'from':0,'to':length,'text':label,'step':i}
    slide['dur']=length
    film['slides'].append(slide)
    start=round(start+length,3)
filters=[f"[{i}:a]aresample=48000,aformat=channel_layouts=mono,adelay=80,apad,atrim=duration={s['dur']}[a{i}]" for i,s in enumerate(film['slides'])]
filters.append(''.join(f'[a{i}]' for i in range(6))+'concat=n=6:v=0:a=1,highpass=f=70,lowpass=f=14000[a]')
ff(*voice,'-filter_complex',';'.join(filters),'-map','[a]',assets/f'{name}.wav')
mark['keys']=keys
film['layers']=[mark,{'kind':'captions','words':words,'from':film['slides'][0]['dur'],'to':start-length}]
film['audio'].update(voice=dict(file=f'assets/{name}.wav',text=' '.join(row[1] for row in rows),at=0,lang='en'),sfx=cues)
(project/'creatives'/f'{key}.json').write_text(json.dumps(film,indent=2))
studio = os.environ.get('STUDIO_BIN',str(Path.home()/'.cargo-target-tooldemo/debug/studio'))
run(studio,'render',project,key)
(project/'out'/f'{key}.mp4').replace(Path('video/out')/f'{key}.mp4')
run('python3','video/factory/factory.py','site',name)
