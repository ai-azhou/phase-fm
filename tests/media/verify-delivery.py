"""Inspect actual double-S exports. FFmpeg and FFprobe must be on PATH."""
import hashlib, json, runpy, subprocess as sp, sys
from pathlib import Path
import numpy as np

root=Path(__file__).resolve().parents[2]
out=root/'tests/shots/QA-delivery'
out.mkdir(exist_ok=True)
helpers=runpy.run_path(str(root/'tests/media/long-inspect.py'))
read_audio=helpers['read_audio']
cue_test=helpers['cue_test']
rate=12000
# The default cast and custom mix use the same beats, with different actors.
# Check these expected times independently of the runtime's score().
grades='BABBBBBSSB'
gold_shots={
    'solo':(38.75, ('accessory','face','mid','full')),
    'trio':(63.60, ('left','right','group','wide'))
}

def reveal_checks(diff,neutral,mean,fps):
    moments=[(7.55,'tower'),(12.8,'first'),(90.1,'results')]
    mono=[]
    times=np.arange(len(diff))/fps
    for name,(hit,shots) in gold_shots.items():
        moments.append((hit,name+'Gold'))
        moments.extend((hit+2.5+5*i,label) for i,label in enumerate(shots))
        # Each S has a short, exposed monochrome frame before the warm light.
        # A blank frame must not satisfy this check.
        flash=(times>=hit-.31)&(times<=hit-.06)&(neutral<3.8)&(mean>5)
        assert flash.any(),('missing monochrome flash',name,hit)
        mono.extend(times[flash].round(6).tolist())
    cuts={}
    for s,label in sorted(moments):
        k=round(s*fps);left=k-round(.055*fps)
        best=left+int(np.argmax(diff[left:k+round(.055*fps)+1]))
        cuts[label]=[round(best/fps,5),round(diff[best],3)]
        if label not in ('tower','first','results'):
            assert diff[best]>6 and abs(best-s*fps)<=1.51,(label,cuts[label])
    return cuts,mono

def picture(path,frames,fps):
    args=['ffmpeg','-v','error','-xerror','-threads','3','-i',str(path),'-an','-vf',
          'scale=128:72:flags=area','-pix_fmt','rgb24','-fps_mode','passthrough','-f','rawvideo','-']
    rgb=np.frombuffer(sp.check_output(args),np.uint8).reshape(-1,72,128,3)
    assert len(rgb)==frames, (frames,len(rgb))
    mean=rgb.mean((1,2,3))
    neutral=np.ptp(rgb,axis=3).mean((1,2))
    diff=np.zeros(frames)
    for i in range(1,frames,256):
        block=rgb[i:i+256].astype(np.int16)
        diff[i:i+len(block)]=np.abs(block-rgb[i-1:i-1+len(block)]).mean((1,2,3))
    dark=np.flatnonzero(mean<1.75)
    cuts,mono=reveal_checks(diff,neutral,mean,fps)
    stationary=int(max(np.diff(np.r_[0,np.flatnonzero(diff>.15),frames])))-1
    same=int(max(np.diff(np.r_[0,np.flatnonzero(diff>0),frames])))-1
    results={'exactRepeats':same,'decoded':frames,'motion':cuts,'mono':mono,'dark':list((dark/fps).round(5)),
             'maxQuiet':round(stationary/fps,6)}
    return results,rgb[::fps//30].copy()

def analyse(path,profile):
    probe=json.loads(sp.check_output(['ffprobe','-v','error','-count_packets','-show_streams','-show_format','-of','json',str(path)]))
    v=next(st for st in probe['streams'] if st['codec_type']=='video')
    a=next(st for st in probe['streams'] if st['codec_type']=='audio')
    fps=round(float(v['r_frame_rate'].split('/')[0])/float(v['r_frame_rate'].split('/')[1]))
    duration=float(v['duration'])
    frames=round(duration*fps)
    assert fps in (30,60) and v['codec_name']=='h264' and v['pix_fmt']=='yuv420p'
    assert (v['width'],v['height']) == ((1920,1080) if fps==60 else (1536,864))
    assert abs(duration-93.6)<.001
    assert a['sample_rate']=='48000' and a['channels']==2 and a['codec_name']=='aac'
    assert abs(float(a['duration'])-duration)<=.022
    assert float(a['start_time'])==float(v['start_time'])==0
    assert frames==int(v['nb_read_packets'])
    pts=sp.check_output(['ffprobe','-v','error','-select_streams','v','-show_entries','packet=pts_time','-of','csv=p=0',str(path)])
    pts=sorted(float(row) for row in pts.splitlines())
    drift=max(abs(t-j/fps) for j,t in enumerate(pts))
    print(profile,'video',v['width'],v['height'],fps,frames,'AAC',a['duration'],'seconds','PTS error',round(drift*1e6,4),'µs',flush=True)
    assert drift<1e-5
    image,rgb=picture(path,frames,fps)
    print(profile,json.dumps(image),flush=True)
    # The CRT reel is authored with an intentional shutter fade at each new
    # angle, before the emissive grade triplet. Reject unplanned black frames.
    cuts=[1.45,1.45+1.77,1.45+3.48,1.45+5.18,7.55]
    assert all(min(abs(t-s) for s in cuts)<.155 for t in image['dark'])
    assert image['exactRepeats'] < fps*.21
    mix=read_audio(path)
    audio_fingerprint=hashlib.sha256(mix.tobytes()).hexdigest()
    events=[('intro',.8)]
    t=12.8
    for i,g in enumerate(grades):
        events.append((g.lower(),t))
        if g=='S':
            events.append(('phase',t+1.86))
            events.extend(('shot',t+cut-.11) for cut in [4.3,9.3,14.3,19.3])
        if g=='A':
            events.append(('onair',t+1.61))
        t+=24.3 if g=='S' else 2.9
        advance=(.30 if grades[i+1]=='S' else .20) if i<9 else 0
        events.append(('exit',t+advance))
        t+=.55
    events.append(('end',t))
    assert len(events)==33 and abs(t-90.1)<1e-6
    cues=[]
    samples={n:read_audio(root/'public/score'/(n+'.mp3')) for n,t in events}
    for n,t in events:
        stem=samples[n][:int((1.26 if n=='onair' else 2.1)*rate)]
        test=cue_test(mix,stem,t)
        cues.append({'sound':n,**test})
    worst=max(cues,key=lambda c:abs(c['lagMs']))
    print(profile,'audio cues',len(cues),'largest lag',worst,'min correlation',min(c['correlation'] for c in cues),flush=True)
    result={'video':{k:v[k] for k in ('codec_name','profile','width','height','r_frame_rate','duration','pix_fmt','nb_read_packets','bit_rate')},
            'audio':{k:a[k] for k in ('codec_name','channels','duration','sample_rate','bit_rate')},
            'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'size':path.stat().st_size,'audioHash':audio_fingerprint,
            'maxPTSerror_us':round(drift*1e6,5),'frames':image,'cues':cues,'grades':grades}
    (out/(profile+'.json')).write_text(json.dumps(result,indent=2))
    return rgb

if __name__=='__main__':
    films={'high':'desktop','mobile':'mobile','mix':'custom','wk':'webkit','sw':'software','magpie':'preview'}
    ref=None
    for profile in sys.argv[1:] or films:
        movie=root/'tests'/'shots'/('deliver-'+profile)/(films[profile]+'.mp4')
        if not movie.is_file():continue
        rgb=analyse(movie,profile)
        if profile=='high':ref=rgb
        elif profile!='mix' and ref is not None:
            delta=np.abs(ref.astype(np.int16)-rgb).mean((1,2,3))
            metrics=dict(mean=round(delta.mean(),4),median=round(float(np.median(delta)),4),p99=round(float(np.percentile(delta,99)),4),
                         max=round(delta.max(),4),worstAt=round(delta.argmax()/30,5))
            (out/('difference-'+profile+'.json')).write_text(json.dumps(metrics))
            print(profile,'mean absolute channel diff on corresponding frames vs high',metrics,flush=True)
