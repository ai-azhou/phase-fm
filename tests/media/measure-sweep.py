"""Check the first five types of handoff on the actual, encoded film.
Only the reference ten-draw layout has the gold display on that bank of TVs.
The 80% figure is a proxy for visual dwell, not a measurement of camera angle.
"""
from pathlib import Path
import subprocess as sp
import json,sys
import numpy as np
from scipy import ndimage

def follow(rgb):
    h,w,_=rgb.shape
    r,g,b=rgb.astype('int16').transpose(2,0,1)
    y,x=np.mgrid[:h,:w]
    mask=(r>180)&(g>42)&(r-b>85)&(g>b*.96)&(y>h*.55)&(y<h*.96)
    labels,count=ndimage.label(mask)
    if not count:return 0,None
    area=np.bincount(labels.ravel())[1:]
    k=area.argmax()+1
    return int(area[k-1]),round(float(x[labels==k].mean()),2)
def read(path,fps,t,h):
    span=round(fps*.35)
    f0=int(t*fps+1.e-4)-span
    clip=sp.check_output(['ffmpeg','-v','error','-threads','2','-ss',str(max(0,f0-.22)/fps),'-i',str(path),
      '-an','-vf',f'scale=480:{h}:flags=area','-frames:v',str(span*2+1),'-pix_fmt','rgb24','-f','rawvideo','-'])
    return f0,np.frombuffer(clip,'uint8').reshape(-1,h,480,3)
def run(path,fps,times,h=270):
    report=[]
    for entry,t in times:
        f0,frames=read(path,fps,t,h)
        values=np.array([follow(frame) for frame in frames],dtype=object)
        area=values[:,0].astype(int)
        peak=area.max()
        assert peak>250
        idx=np.flatnonzero(area>=peak*.8)
        positions=[(f0+int(k),values[k,1]) for k in range(len(area)) if area[k]>=peak*.8]
        mid=int(t*fps+.0001)-f0
        means=np.abs(np.diff(frames.astype('int16')[:,:,120:360],axis=0)).mean(axis=(1,2,3))
        result={'transition':entry,'seconds':round(t,5),'fps':fps,'peakPixels':int(peak),'n':len(idx),'ms':round(len(idx)/fps*1000,2),
          'positions':positions,'passX':list(values[mid-1:mid+2,1]),'frameChange':np.round(means[mid-1:mid+1],3).tolist()}
        print(entry,fps,result['ms'],result['passX'],result['frameChange'],flush=True)
        report.append(result)
    return report
if __name__=='__main__':
    root=Path(__file__).resolve().parents[2]
    out=root/'tests/shots/QA-delivery'
    out.mkdir(exist_ok=True)
    times=[('B → A',16.45),('A → B',19.90),('B → B',23.35),('B → B',26.80),('B → B',30.25),('B → GLB',33.70),('GLB → B',37.15),('B → S',40.70),('S → B',65.45)]
    for name,dest,fps in [('high','desktop',60),('mobile','mobile',30),('wk','webkit',30),('sw','software',30)]:
        path=root/'tests'/'shots'/('deliver-'+name)/(dest+'.mp4')
        if not path.exists():continue
        if len(sys.argv)>1 and name not in sys.argv[1:]:continue
        results=run(path,fps,times)
        (out/(name+'-sweep.json')).write_text(json.dumps(results,indent=2,ensure_ascii=False))
        for item in results:
            x=item['passX']
            assert x[0]>x[1]>x[2],item
            assert min(item['frameChange'])>6. and 15<item['ms']<142,item
