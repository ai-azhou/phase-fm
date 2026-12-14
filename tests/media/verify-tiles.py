"""Check that seeking to a non-key frame yields the same picture as continuous
play, then compare the actual time each result tile reaches half its final light.
Run after verify-delivery.py. Test outputs live in tests/shots/QA-delivery."""
import numpy as np
from pathlib import Path
import hashlib, json, subprocess as sp, sys
root=Path(__file__).resolve().parents[2]
out=root/'tests/shots/QA-delivery'
data={}
def read(path,at,frames=None):
    args=['ffmpeg','-v','error','-threads','3','-xerror','-ss',str(at),'-i',str(path),'-an','-vf','scale=320:180:flags=area','-pix_fmt','rgb24']
    if frames:args+=['-frames:v',str(frames)]
    return np.frombuffer(sp.check_output([*args,'-f','rawvideo','-']),np.uint8).reshape(-1,180,320,3)
for p in sys.argv[1:] or ['high','mobile','wk','sw','magpie','mix']:
    movie=next((root/'tests/shots'/('deliver-'+p)).glob('*.mp4'),None)
    if not movie:continue
    file=out/(p+'.json')
    stats=json.loads(file.read_text())
    assert stats['sha256']==hashlib.sha256(movie.read_bytes()).hexdigest(),p
    fps=round(float(stats['video']['r_frame_rate'].split('/')[0]))
    end=round(float(stats['video']['duration'])-3.5,4)
    start=round(end-.3,4)
    a=read(movie,start)
    assert len(a)==round(3.8*fps)
    decoded=read(movie,start-3.4,round(4.1*fps))
    assert (decoded[round(3.4*fps):]==a[:round(.7*fps)]).all(), 'seek mismatch '+p
    t=np.arange(len(a))/fps-.3
    phases=[]
    for j in range(10):
        x,y=round((308+326*(j%5))/6), round((431 if j<5 else 679)/6)
        patch=a[:,y-16:y+16,x-22:x+22].mean((1,2,3))
        before=patch[abs(t-(.128+j*.13))<.045].mean()
        settled=patch[-fps:].mean()
        first=np.where((patch>before+(settled-before)*.5)&(t>.1+j*.13))[0][0]
        phases.append(round(end+t[first],5))
    assert all(.078<d<.17 for d in np.diff(phases)),p
    stats['observedHalfLightTime']=phases
    stats['matchingSeekStart']=start
    file.write_text(json.dumps(stats,indent=2))
    data[p]=phases
    print(p,phases,flush=True)
if 'high' in data:
    for p in ['mobile','wk','sw','magpie']:
        if p not in data: continue
        ms=np.max(abs(np.array(data['high'])-np.array(data[p])))*1000
        print(p,'maximum difference (ms)',round(ms,3))
        assert ms<=33.34
