"""Build the 60 s narration and its bilingual captions.

Run with python3 voice.py from this directory. Requires NumPy, SciPy and
pyopenjtalk-plus 0.4.1.post11. The voice model itself is not bundled.
Voice: HTS Voice "Mei" by MMDAgent Project Team, Nagoya Institute of
Technology, CC BY 3.0. Japanese speech has been synthesized, timed,
filtered and mixed with original ambient sounds.
Safety references
https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html
https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/bicycle/rule.html
"""
from pathlib import Path
import json
import wave
import numpy as np
from scipy import signal
import pyopenjtalk as tts

# Caption times use the 20 fps picture timeline. These are lessons written for
# the movie. They are never passed to a recognition algorithm.
CUES = [
    [0, 4, '前に歩行者がいます。速度を落としましょう。', 'Someone is walking ahead. Slow down.'],
    [4, 9, '向こうから自転車です。追い越さずに待ちましょう。', 'A cyclist is coming. Wait behind the pedestrian.'],
    [9, 13.7, '赤信号です。停止線の手前で止まりましょう。', 'Red light. Stop before the line.'],
    [13.7, 19.75, '横断歩道に人がいます。渡り終わるまで待ちます。', 'Someone is crossing. Wait until they are across.'],
    [19.75, 24, '青信号でも、左右と周りの安全を確かめます。', 'Even on green, look both ways and check around you.'],
    [24, 28, '駅前の商店街は、人でいっぱいです。', 'The shopping street by the station is busy.'],
    [28, 33, '混んでいるときは、自転車を降りて押して歩きます。', 'In a crowd, get off and walk your bike.'],
    [33, 36.8, '歩道の中央から車道寄りを徐行します。', 'On this sidewalk, ride slowly on the half by the road.'],
    [36.8, 41, '歩行者の通行を妨げるときは、一時停止です。', 'Stop if you would get in a pedestrian’s way.'],
    [41, 43.7, '前から、自転車が来ます。', 'A cyclist is coming toward you.'],
    [43.7, 48, 'すれ違うときは、十分に間を空けましょう。', 'Give each other plenty of space as you pass.'],
    [48, 52, '狭い道の先に、ふたりの歩行者がいます。', 'Two people are walking ahead on this narrow path.'],
    [52, 57, '十分な幅がないときは、手前で止まって待ちます。', 'If there is too little room, stop and wait well back.'],
    [57, 60, '誰もが安心して、道を使える社会へ。', 'Safer streets for everyone.'],
]
# A few extra pauses for the spoken version.
PAUSES = {3: '横断歩道に人がいます。渡り終わるまで、待ちます。',
          6: '混んでいるときは、自転車を降りて、押して歩きます。',
          7: '歩道の中央から車道寄りを、徐行します。'}
SR = 48000
LENGTH = SR * 60

def rms(y):
    return np.sqrt(np.mean(y**2))

def filt(y, band):
    return signal.sosfilt(signal.butter(2, band, 'bandpass', fs=SR, output='sos'), y)

def speech(idx, text, slot):
    # Keep the original rendering rate whenever the slot permits it.
    speed = 1.00 if idx != 13 else 1.10
    for attempt in range(4):
        raw, rate = tts.tts(text, speed=speed, half_tone=-1.4)
        assert rate == SR
        raw /= np.max(np.abs(raw))
        nz = np.flatnonzero(np.abs(raw) > .0025)
        raw = raw[max(0, nz[0] - 1440):min(len(raw), nz[-1] + 2881)]
        if len(raw) <= slot:
            break
        speed *= len(raw) / slot * 1.01
    assert speed < 1.2 and len(raw) <= slot
    y = filt(raw, (85, 10200))
    # Gentle dynamic compression with a smoothed energy envelope.
    env = signal.sosfiltfilt(signal.butter(2, 11, fs=SR, output='sos'), y*y)
    y *= (1 + np.maximum(env, 0) / .023) ** -.29
    y *= .148 / rms(y)
    y[:480] *= np.linspace(0, 1, 480)
    y[-960:] *= np.linspace(1, 0, 960)
    return y, speed

def bed():
    """Low, non-verbal outdoor ambience and a quiet original outro chord."""
    random = np.random.default_rng(24)
    t = np.arange(LENGTH) / SR
    times = np.array([0, 1, 4.7, 8.9, 9.3, 13.7, 23.8, 24.5, 32.8, 33.15,
                      39.5, 40.8, 41.4, 47.95, 48.3, 53, 56.5, 57.2, 60.0])
    breeze = np.interp(t, times, [0,.009,.002,.002,.010,.003,.003,.004,.004,.008,
                                  .004,.004,.008,.006,.005,.002,.002,0,0])
    noise = filt(random.normal(size=LENGTH), (135, 1300))
    air = noise / rms(noise) * breeze * (.98 + .1 * np.sin(4.3*t))
    for at, width, volume in [(5.3,.50,.009), (12.7,1.3,.011), (35.6,1.35,.012)]:
        # Filtered air passing alongside the rider, with no artificial alerts.
        near = np.exp(-((t - at) / width) ** 2)
        gust = filt(random.normal(size=LENGTH), (340, 2350))
        air += volume * near * gust / rms(gust)
    for onset, hz in [(56.70,196.0), (56.86,293.665), (57.03,369.994), (57.22,493.883)]:
        dt = np.maximum(0, t - onset)
        w = 2 * np.pi * hz * dt
        air += .026 * np.minimum(1, dt/.09)**2 * np.exp(-1.15*dt) * (
            np.sin(w) + .2*np.sin(2*w) + .07*np.sin(3*w))
    air[-SR//2:] *= np.linspace(1,0,SR//2)
    return air

def main():
    assert all(a[1] == b[0] for a,b in zip(CUES, CUES[1:]))
    assert CUES[0][0]==0 and CUES[-1][1]==60 and len(CUES)==14
    mix = bed()
    for i, (start, end, ja, en) in enumerate(CUES):
        assert len(ja) <= 26 and len(en) <= 60
        lead = .24 if i==0 else (.03 if i==13 else .12)
        tail = .12 if i != 13 else .08
        begin = round((start+lead)*SR)
        slot = round((end-tail)*SR)-begin
        narration = PAUSES.get(i,ja)
        assert narration.replace('、','')==ja.replace('、','')
        v, speed = speech(i, narration, slot)
        mix[begin:begin+len(v)] += v
        print(f'{i:2d}  {begin/SR:5.2f}–{(begin+len(v))/SR:5.2f}  {speed:.3f}x  {tts.g2p(narration, kana=True)}')
    mix = .825 * np.tanh(mix/.825)
    assert len(mix) == LENGTH and np.isfinite(mix).all() and np.max(np.abs(mix)) < .83
    Path('cues.json').write_text(json.dumps(CUES, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    with wave.open('voice.wav', 'wb') as dst:
        dst.setparams((1,2,SR,LENGTH,'NONE','not compressed'))
        dst.writeframes(np.rint(mix*32767).astype('<i2').tobytes())

if __name__ == '__main__':
    main()
