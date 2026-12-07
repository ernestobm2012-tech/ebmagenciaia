import json,subprocess,os,sys
from concurrent.futures import ThreadPoolExecutor
os.makedirs('seg',exist_ok=True)
M={m['text']:m['t'] for m in json.load(open('marks.json'))}
def dur(f): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
keys=[f'S{i:02d}' for i in range(1,23)]
LEAD=0.3; TAIL=0.5
plan=[]
for i,k in enumerate(keys):
    a=0.9 if i==0 else M[k]
    b=(M['END']+0.4) if k=='S22' else M[keys[i+1]]
    w=b-a; d=dur(f'voz/{k}.mp3'); need=LEAD+d+TAIL
    pad=max(0,need-w); plan.append((k,a,w,pad,d))
    print(k,f'win {w:.2f} voz {d:.2f} pad {pad:.2f}')
def enc(p):
    k,a,w,pad,d=p
    fo=min(0.25,w/4)
    vf=(f"[0:v]scale=1920:1080:flags=lanczos,fps=30,setsar=1[v];"
        f"[1:v]format=rgba,fade=in:st=0:d=0.25:alpha=1[c];"
        f"[v][c]overlay=0:0,tpad=stop_mode=clone:stop_duration={pad:.3f},format=yuv420p[o]")
    subprocess.run(['ffmpeg','-y','-v','error','-ss',f'{a:.3f}','-t',f'{w:.3f}','-i','rec/raw.webm','-loop','1','-t',f'{w+pad:.3f}','-i',f'caps/{k}.png',
      '-filter_complex',vf,'-map','[o]','-an','-c:v','libx264','-preset','veryfast','-crf','18','-r','30',f'seg/{k}.mp4'],check=True)
    return k
with ThreadPoolExecutor(4) as ex: list(ex.map(enc,plan))
json.dump(plan,open('plan.json','w'))
