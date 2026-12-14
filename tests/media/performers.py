"""Cut the in-game 60 fps stress test into a two-character performance reel.
Use frame-aligned trims only. Keep the actual transition between the two
solo cards, including the dimmed wide shot, pass over the tower and reveal.
"""
from pathlib import Path
import json,sys,subprocess as sp,hashlib,tempfile,runpy
import numpy as np

app=Path(__file__).resolve().parents[2]
audio=app/'public/score'
source=app/'tests/shots/QA-long/high.mp4'
out=Path(sys.argv[1]) if len(sys.argv)>1 else app/'tests/shots/QA-long/performers'
out.mkdir(parents=True,exist_ok=True)
fps=60
sample_rate=48000
# end on the music grid, start on the original 60 Hz film clock
edit=[
    (3.45,37.61,'绫亮相'), (6.0375,37.65+5.50,'耳机'),
    (9.4875,37.65+10.11,'绫近景'),(11.2125,37.65+15.61,'调谐器'),
    (16.3875,37.65+22.84,'完整转场'), (18.975,62.5+4.44,'采样器'),
    (22.425,62.5+9.90,'莉希近景'), (24.15,62.5+16.27,'手势'),
    (27.6,12.80+14.52,'夜航电台'), (31.05,12.80+19.51,'全景')]
cuts=[]
for end,start,label in edit:
    first=cuts[-1]['to'] if cuts else 0
    cuts.append({'shot':label,'src':round(start*fps),'from':first,'to':round(end*fps)})
duration=cuts[-1]['to']/fps
mix=np.zeros((round(duration*sample_rate),2))
def stem(name,begin,gain,offset=0,tail=.024):
    data=sp.check_output(['ffmpeg','-loglevel','error','-i',str(audio/(name+'.mp3')),'-ar',str(sample_rate),'-ac','2','-f','f32le','-'])
    v=np.frombuffer(data,'<f4').reshape(-1,2)
    i=round(begin*sample_rate)
    v=v[round(offset*sample_rate):][:len(mix)-i].copy()
    n=min(len(v)//2,round(tail*sample_rate))
    v[:192]*=np.linspace(0,1,192)[:,None]
    v[-n:]*=np.linspace(1,0,n)[:,None]
    mix[i:i+len(v)]+=v*gain
stem('beat',0,.81,0,.89)
stem('s',.04,1.03)
stem('phase',1.90,.92)
for j in [1,2,3,4,5,6,7,8,9]:stem('shot',cuts[j]['from']/fps-.11,.93)
part=cuts[4]
mark=part['from']/fps+62.50-part['src']/fps
stem('ui',mark-.60,.41)
stem('exit',mark-.25,.97)
stem('s',mark+.30,1.05,.30)
stem('phase',mark+1.86,1.0)
stem('end',27.59,.9,0,.53)
mix[-int(.4*sample_rate):]*=np.linspace(1,0,int(.4*sample_rate))[:,None]
mix=np.tanh(mix*1.3)
mix*=.934/max(.02,np.abs(mix).max())
dest=out/'reel.mp4'
with tempfile.TemporaryDirectory(dir=out) as d:
    sound=Path(d)/'mix.pcm'
    mix.astype('<f4').tofile(sound)
    encode=sp.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pixel_format','yuv420p',
       '-video_size','1920x1080','-framerate','60','-i','pipe:0','-ar','48000','-ac','2','-f','f32le','-i',sound,
       '-vf','fade=t=out:st=30.72:d=0.33','-c:v','libx264','-preset','fast','-crf','14','-profile:v','high','-threads','8',
       '-pix_fmt','yuv420p','-g','120','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
       '-c:a','aac','-b:a','256k','-movflags','+faststart','-metadata','title=午夜调频 · 绫与莉希',dest],stdin=sp.PIPE)
    try:
        for shot in cuts:
            print(shot,flush=True)
            sp.run(['ffmpeg','-nostdin','-loglevel','error','-xerror','-ss',str(shot['src']/fps),'-threads','3',
                    '-i',source,'-an','-pix_fmt','yuv420p','-frames:v',str(shot['to']-shot['from']),
                    '-fps_mode','passthrough','-f','rawvideo','pipe:1'],stdout=encode.stdin,check=True)
    finally:
        encode.stdin.close()
        assert encode.wait()==0
def inspect(file):
    return json.loads(sp.check_output(['ffprobe','-loglevel','error','-count_packets','-show_streams','-of','json',file]))['streams']
v,a=inspect(dest)
assert v['r_frame_rate']=='60/1' and v['codec_name']=='h264' and int(v['nb_read_packets'])==round(duration*fps)
assert (v['width'],v['height'])==(1920,1080) and abs(float(v['duration'])-duration)<.0001
assert a['codec_name']=='aac' and int(a['sample_rate'])==48000 and abs(float(a['duration'])-duration)<.023
rgb=np.frombuffer(sp.check_output(['ffmpeg','-loglevel','error','-xerror','-i',dest,'-an','-vf','scale=128:72:flags=area','-pix_fmt','rgb24','-f','rawvideo','pipe:1']),np.uint8).reshape(-1,72,128,3)
assert len(rgb)==round(duration*fps)
black=np.where(rgb.mean((1,2,3))<2)[0]
assert not any(i<round(30.7*fps) for i in black)
sim=np.mean(abs(np.diff(rgb.astype('int16'),axis=0)),axis=(1,2,3))
assert not np.any(sim[:-21]==0)
select='+'.join('eq(n\\,'+str(round((k['from']+k['to'])/2))+')' for k in cuts)
sp.run(['ffmpeg','-y','-loglevel','error','-i',dest,'-an','-vf',f'select={select},scale=452:254:flags=lanczos,tile=2x5:padding=2:color=0x16161a',
        '-frames:v','1','-q:v','2','-update','1',out/'showcase-frames.jpg'],check=True)
sweep=runpy.run_path(str(app/'tests/media/measure-sweep.py'))['run'](dest,fps,[('S → S',mark+.3)])
sx=sweep[0]['passX']
assert sx[0]>sx[1]>sx[2]
(out/'showcase-sweep.json').write_text(json.dumps(sweep,indent=2,ensure_ascii=False))
summary={'fps':fps,'duration':duration,'decodedFrames':len(rgb),'audio':'AAC 48 kHz, stereo','cuts':cuts,
         'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sha256':hashlib.sha256(dest.read_bytes()).hexdigest()}
print('PASS',summary['decodedFrames'],duration,summary['sha256'],flush=True)
(out/'film-check.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
