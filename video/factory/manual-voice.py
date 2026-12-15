import json,subprocess,os
from pathlib import Path
os.environ.update(HF_HUB_OFFLINE='1',UV_OFFLINE='1')
for name,rows in json.load(open('video/factory/manual.json')).items():
 for i,(_,line) in enumerate(rows):
  dst=Path(f'_work/{name}-{i}.wav')
  if not dst.exists():
   subprocess.run(['uv','run','../../solopreneur/solo-factory/skills/tts/scripts/tts_mlx.py','--raw','--seed','7','--describe','warm articulate female American English narrator, confident, conversational, natural pace','--text',line,'-o',dst],check=True)
