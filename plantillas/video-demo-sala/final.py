import json,subprocess
plan=json.load(open('plan.json')); M={m['text']:m['t'] for m in json.load(open('marks.json'))}
open('seg/list.txt','w').write(''.join(f"file '{k}.mp4'\n" for k,*_ in plan))
subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i','seg/list.txt','-c','copy','main_v.mp4'],check=True)
IN=4.6; XI=0.5; OUT=4.5; XO=0.6
mstart=IN-XI; t=mstart; clips=[('INTRO',0.45)]
for k,a,w,pad,d in plan:
    off=(M[k]-a if k=='S01' else 0)+0.3
    clips.append((k,t+off)); t+=w+pad
mainlen=t-mstart; ostart=mstart+mainlen-XO; total=ostart+OUT
clips.append(('END',ostart+0.7))
print('main',round(mainlen,2),'total',round(total,2))
inp=[]; fl=[]
for i,(k,s) in enumerate(clips):
    inp+=['-i',f'voz/{k}.mp3']; ms=int(s*1000); fl.append(f'[{i+3}:a]adelay={ms}|{ms},volume=1.0[a{i}]')
n=len(clips)
fl.append(''.join(f'[a{i}]' for i in range(n))+f'amix=inputs={n}:normalize=0:dropout_transition=0,apad,atrim=0:{total:.3f},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[aud]')
fl.insert(0,f"[0:v]scale=1920:1080,fps=30,format=yuv420p,setsar=1[i];[1:v]fps=30,format=yuv420p,setsar=1[m];[2:v]scale=1920:1080,fps=30,format=yuv420p,setsar=1[o];"
  f"[i][m]xfade=transition=fade:duration={XI}:offset={IN-XI}[im];[im][o]xfade=transition=fade:duration={XO}:offset={ostart:.3f}[v]")
cmd=['ffmpeg','-y','-v','error','-loop','1','-t',str(IN),'-i','caps/intro.png','-i','main_v.mp4','-loop','1','-t',str(OUT),'-i','caps/outro.png']+inp+[
 '-filter_complex',';'.join(fl),'-map','[v]','-map','[aud]','-c:v','libx264','-profile:v','high','-level','4.1','-preset','medium','-crf','20','-pix_fmt','yuv420p',
 '-c:a','aac','-b:a','160k','-movflags','+faststart','Erase_una_vez_demo_voz_HD.mp4']
subprocess.run(cmd,check=True)
subprocess.run(['ffmpeg','-y','-v','error','-i','Erase_una_vez_demo_voz_HD.mp4','-vf','scale=1280:720','-c:v','libx264','-preset','medium','-crf','27','-c:a','aac','-b:a','128k','-movflags','+faststart','Erase_una_vez_demo_voz_ligero.mp4'],check=True)
json.dump(clips,open('voz_tiempos.json','w'),indent=1)
