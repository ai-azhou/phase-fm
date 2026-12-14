"""Regenerate the local timing proof without importing any player assets."""
from pathlib import Path
import subprocess
import numpy as np
from studio import SR, frames, put, read, sec, tape


def audition(order='basaab'):
    seconds = dict(
        intro=10.85, beat=41.4, menu=13.8, a=2.89, b=2.76, s=4.18,
        ui=.187, exit=1.16, shot=.54, end=3.5, phase=1.810, onair=1.102, level=1.143,
    )
    stems = {}
    for name, length in seconds.items():
        track = read(name)
        if track.shape != (frames(length), 2) or not np.isfinite(track).all():
            raise ValueError(f'Invalid stereo length or samples in {name}.mp3')
        if name in ['menu', 'beat'] and np.max(np.abs(track[-1]-track[0])) > .02:
            raise ValueError(f'Check the loop boundary of {name}.mp3')
        stems[name] = track
    duration = 12 + sum(24.85 if grade == 's' else 3.45 for grade in order)
    out = tape(duration + 3.5)
    put(out, 0, stems['intro'])
    target = frames(duration + .24 - 6.65)
    repeats = 1 + target // len(stems['beat'])
    bed = np.tile(stems['beat'], (repeats, 1))[:target]
    bed[-frames(.56):] *= np.linspace(1, 0, frames(.56))[:, None]
    put(out, 6.65, bed, .85)
    now, radio = 12, 0
    for i,grade in enumerate(order):
        offset=(.3 if grade=='s' else .2) if i else 0
        entry=stems[grade][frames(offset):].copy()
        if offset:entry[:frames(.027)]*=np.linspace(0,1,frames(.027))[:,None]
        put(out, now+offset, entry)
        if grade == 's':
            put(out, now + 1.86, stems['phase'])
            for cut in [4.3, 9.3, 14.3, 19.3]:
                put(out, now + cut - .11, stems['shot'], .85)
        elif grade == 'a':
            put(out, now + 1.61, stems['level' if radio % 2 else 'onair'])
            radio += 1
        now += 24.30 if grade == 's' else 2.90
        advance=(.3 if order[i+1]=='s' else .2) if i<len(order)-1 else 0
        if grade=='s':put(out, now+advance-.35,stems['ui'],.37)
        put(out, now+advance, stems['exit'], .9)
        now += .55
    put(out, duration, stems['end'])
    print('duration', sec(out), 'peak before soft limit', np.max(np.abs(out)), 'rms', np.sqrt(np.mean(out*out)))
    hot = np.abs(out) > .84
    out[hot] = np.sign(out[hot]) * (.84 + .14 * np.tanh((np.abs(out[hot])-.84) / .14))
    scratch = Path(__file__).resolve().parent / '.listen'
    scratch.mkdir(exist_ok=True)
    subprocess.run([
        'ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2',
        '-i', '-', '-c:a', 'pcm_s16le', str(scratch/'review.wav'),
    ], input=out.astype('<f').tobytes(), check=True)


if __name__ == '__main__':
    audition()
