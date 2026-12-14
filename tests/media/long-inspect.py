"""Inspect the two outputs of long.mjs in sequence, with bounded decoder concurrency."""
import json
import re
import subprocess as sp
from pathlib import Path

import numpy as np
from scipy.signal import correlate

root = Path(__file__).resolve().parents[2]
out = root / 'tests/shots/QA-long'
starts = [12.8 + i * 24.85 for i in range(10)]


def read_audio(path, sr=12000):
    data = sp.check_output([
        'ffmpeg', '-v', 'error', '-threads', '1', '-i', path, '-vn', '-ac', '1',
        '-ar', str(sr), '-f', 'f32le', '-',
    ])
    return np.frombuffer(data, dtype='<f4')


def cue_test(mix, stem, start, sr=12000):
    # Match the exact sound in a +/- 120 ms window, retaining the music bed.
    shift = min(round(.12*sr), round(start*sr))
    pos = round(start*sr) - shift
    x = mix[pos:pos+len(stem)+shift*2]
    y = correlate(x, stem, mode='valid', method='fft')
    peak = int(np.argmax(y))
    corr = float(y[peak] / (np.linalg.norm(stem) * np.linalg.norm(x[peak:peak+len(stem)])))
    return dict(t=round(start, 5),lagMs=round((peak-shift)*1000/sr, 4),correlation=round(corr, 5))


def inspect(profile, expected, fps):
    print(profile, 'inspecting', flush=True)
    film = out / (profile+'.mp4')
    info = json.loads(sp.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-show_format', '-count_packets', '-of', 'json', film,
    ]))
    (out / (profile + '.ffprobe.json')).write_text(json.dumps(info, indent=2))
    v, a = info['streams']
    assert (v['width'], v['height']) == expected
    assert v['codec_name'] == 'h264' and v['pix_fmt'] == 'yuv420p' and v['avg_frame_rate'] == f'{fps}/1'
    assert int(v['nb_frames']) == int(v['nb_read_packets']) == round(264.8 * fps)
    assert a['codec_name']=='aac' and a['profile']=='LC' and a['channels']==2 and int(a['sample_rate'])==48000
    assert float(a['start_time'])==float(v['start_time'])==0
    assert abs(float(a['duration'])-float(v['duration']))<=1024/48000
    assert abs(float(v['duration'])-264.8)<.00001
    data = sp.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'packet=pts_time,flags',
        '-of', 'csv=p=0', film,
    ]).decode().strip().splitlines()
    times = sorted((float(row.split(',')[0]), 'K' in row) for row in data)
    offset = max(abs(t - i/fps) for i,(t,_) in enumerate(times))
    keys = [t for t,key in times if key]
    assert offset < 1e-5 and keys[0] == 0
    print(profile, 'verified frame timestamps and audio/video metadata', flush=True)
    # The small grayscale pass evaluates actual decoded frames, not just packet metadata.
    # One thumbnail per card, plus the cover and settlement, for visual confirmation.
    requested = [0.47] + [t + 2.65 for t in starts] + [263.86]
    indices = sorted(round(t*fps) for t in requested)
    clause = '+'.join('eq(n,'+str(i)+')' for i in indices)
    graph = ("[0:v]split[check][samples];"
        "[check]scale=w=192:h=108:flags=fast_bilinear,format=gray,"
        "blackdetect=d=0.18:pix_th=0.03,freezedetect=n=-64dB:d=0.4[mon];"
        "[samples]select='"+clause+"',scale=w=416:h=234:flags=bicubic,tile=3x4[board]")
    monitor = sp.run([
        'ffmpeg', '-hide_banner', '-xerror', '-nostats', '-threads', '2', '-i', film,
        '-filter_complex_threads', '1', '-filter_complex', graph,
        '-map', '[mon]', '-fps_mode', 'passthrough', '-f', 'null', '-',
        '-map', '[board]', '-frames:v', '1', '-q:v', '2', '-update', '1', '-y', out / (profile+'.jpg'),
    ], stderr=sp.PIPE, text=True)
    (out / (profile + '.ffmpeg.log')).write_text(monitor.stderr)
    monitor.check_returncode()
    anomalies = [s for s in monitor.stderr.splitlines() if re.search(r'black_start|freeze_start',s)]
    counter = re.findall(r'frame=\s*([0-9]+)',monitor.stderr)
    print(profile, 'decoded',counter, 'black/frozen', anomalies[:6], flush=True)
    mix = read_audio(film)
    cues = {}
    for name, points in [('s', starts),('phase',[s+1.86 for s in starts]),('shot',[s+k-.11 for s in starts for k in [4.3,9.3,14.3,19.3]]),('exit',[s+24.30+(.30 if i<9 else 0) for i,s in enumerate(starts)]),('end',[261.3])]:
        stem = read_audio(root/'public'/'score'/(name+'.mp3'))
        if name=='end': stem=stem[:12000*2]
        cues[name] = [cue_test(mix,stem,t) for t in points]
    metrics = {
        'decodedFrames': int(counter[-1]) if counter else None,
        'maxTimeErrorUs': round(offset*1e6,5), 'keyframes': len(keys), 'firstKey': keys[0], 'lastKey': keys[-1],
        'largestGopSeconds': round(float(np.max(np.diff(keys))),4),
        'anomalies': anomalies, 'contactSeconds': [round(i/fps,5) for i in indices],
        'audio': cues,
    }
    (out / (profile+'.metrics.json')).write_text(json.dumps(metrics,indent=2))
    assert metrics['decodedFrames'] == round(264.8 * fps), 'Full decode frame count'
    for warning in anomalies:
        times = re.search(r'black_start:([.\d]+).*black_end:([.\d]+)', warning)
        assert times and 1.25 <= float(times[1]) <= float(times[2]) <= 1.62, warning
    print(profile, 'metrics', {k:v for k,v in metrics.items() if k not in ['audio','anomalies']}, flush=True)
    for name, events in cues.items():
        diffs = [o['lagMs'] for o in events]
        assert max(abs(x) for x in diffs) <= 1.0, (name, diffs)
        print(name,len(events),min(diffs),max(diffs),'ms', min(o['correlation'] for o in events),'min correlation',flush=True)


if __name__=='__main__':
    inspect('standard', (1536,864), 30)
    inspect('high', (1920,1080), 60)
