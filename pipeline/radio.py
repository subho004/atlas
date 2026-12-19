"""Render Atlas's three original instrumental scores from note data and oscillators.

Run python pipeline/radio.py with the mesh environment and FFmpeg (libmp3lame).
No recordings, MIDI files, soundfonts, external samples or network calls.
"""
from functools import lru_cache
from math import tau
from pathlib import Path
from subprocess import run

import numpy as np
from numpy import exp, sin, tanh
from scipy.signal import butter, sosfilt

RATE = 44100
OUT = Path(__file__).resolve().parents[1] / "public" / "radio"


def band(samples, low, high):
    return sosfilt(butter(2, [low, high], fs=RATE, btype="band", output="sos"), samples)


@lru_cache(maxsize=48)
def drum(name, variation):
    # Swept membranes, a filtered noise burst and a loose wire rattle.
    t = np.arange(RATE * (2 if name == "lift" else 0.65)) / RATE
    noise = np.random.default_rng(variation).standard_normal(t.size)
    if name == "kick":
        body = sin(tau * (48*t + 2.6*(1-exp(-60*t)) + 0.47*(1-exp(-10*t))))
        sound = tanh(1.8 * body * exp(-10*t)) + 0.25*noise*exp(-500*t)
    elif name == "snare":
        skin = sin(tau * (182*t + 0.56*(1-exp(-150*t))))
        snap = 0.7*exp(-27*t) + 0.35*exp(-52*abs(t-0.016))
        sound = skin*exp(-34*t) + band(noise, 1200, 10800)*snap
    elif name == "rim":
        sound = (sin(tau*540*t) + 0.6*sin(tau*1330*t) + noise*0.4)*exp(-105*t)
    elif name == "lift":
        sound = band(noise, 570, 6600) * (t/2)**3
    else:
        decay = {"hat": 64, "brush": 15, "open": 10}[name]
        sound = band(noise, 6100, 14800) * exp(-t*decay)
    return sound * np.minimum(1, t * 1500) * np.minimum(1, (t[-1]-t)*120)


@lru_cache(maxsize=128)
def voice(kind, midi, seconds):
    t = np.arange(round(RATE * seconds)) / RATE
    p = tau * 440 * 2**((midi-69)/12) * t
    attack, release = 0.005, 0.065
    if kind == "pad":
        attack, release = 0.48, 1.05
        p += 0.14*sin(tau * 0.91*t)
        wave = (sin(p*0.997) + sin(p*1.002) + 0.53*sin(p*2.001) +
                0.23*sin(p*2.995) + 0.13*sin(p*4.003)) * (0.49 + 0.07*sin(4*t))
    elif kind == "string":
        p += 0.32 * (1-exp(-47*t)) + 0.09*sin(tau*4.7*t)
        wave = sum(weight * sin(n*p*(1+0.00005*n*n))*exp(-t*(1.26+0.77*n))
                   for n, weight in enumerate([1, 0.59, 0.29, 0.18, -0.22, -0.12, -0.06], 1))
        wave += 0.43*sin(p*1.002)*exp(-1.54*t)
    elif kind == "keys":
        mod = (0.20*exp(-2*t) + 0.66*exp(-26*t)) * sin(3.003*p)
        wave = (sin(p + mod) + 0.38*sin(1.003*p) + 0.12*sin(2*p)*exp(-7*t))*exp(-1.29*t)
    elif kind == "reed":
        attack, release = 0.045, 0.14
        p += 0.09*sin(tau*5.4*t) - 0.72*(1-exp(-47*t))
        wave = (sin(p) + 0.13*sin(2*p) + 0.11*sin(3*p)) * (0.72+0.09*sin(12*t))
    elif kind == "bass":
        p += 0.21*(1-exp(-42*t))
        wave = tanh(1.32*sin(p) + 0.45*sin(2*p)*exp(-5*t) + 0.3*sin(3*p)*exp(-19*t))
        wave *= exp(-1.05*t)
    elif kind == "pulse":
        bite = exp(-11*t)
        wave = tanh(1.6*sin(p) + (0.41+0.68*bite)*sin(2*p) + 0.44*bite*sin(4*p))
        wave *= 0.65 + bite*0.35
    else:  # Detuned lead with a bright, fast attack over a slower fundamental.
        p += 0.1*sin(29*t)
        wave = (sin(p + 0.42*sin(p*2.001)) + sin(p*1.005) + 0.38*sin(p*1.997) +
                0.42*sin(p*3.008)*exp(-13*t)) * exp(-2.7*t)
    gate = np.minimum(1, t/attack) * np.minimum(1, (t[-1]-t)/release)
    return (wave*gate).astype('f')


class Session:
    def __init__(self, bpm, bars):
        self.beat = 60 / bpm
        self.rng = np.random.default_rng(bpm)
        self.bus = np.zeros((round(bars*4*self.beat*RATE), 2), dtype="f")
        self.kit = np.zeros_like(self.bus)
        self.duck = np.ones(len(self.bus), dtype="f")

    def add(self, bus, at, sample, level, pan):
        # Fold tails into the beginning so no note, delay or room decays at the seam.
        start = round(at*self.beat*RATE) % len(bus)
        end = min(len(sample), len(bus)-start)
        pair = sample[:, None] * (level*np.sqrt([1-pan, 1+pan]))
        bus[start:start+end] += pair[:end]
        if end < len(sample):
            bus[:len(sample)-end] += pair[end:]

    def note(self, at, kind, pitch, duration, level, pan=0, echo=0):
        sample = voice(kind, pitch, duration * self.beat)
        self.add(self.bus, at, sample, level, pan)
        if echo:
            self.add(self.bus, at+0.75, sample, level*echo, 0.62)
            self.add(self.bus, at+1.5, sample, level*echo*0.41, -0.62)

    def hit(self, at, name, level, pan=0):
        self.add(self.kit, at, drum(name, self.rng.integers(6)), level, pan)
        if name == "kick":
            i = round(at*self.beat*RATE)
            part = self.duck[i:i+RATE//3]
            part *= 1 - min(0.62, level)*exp(-np.arange(len(part))/(RATE*0.12))

    def chord(self, at, kind, notes, beats, level):
        for i, pitch in enumerate(notes):
            self.note(at+i*0.009, kind, pitch, beats, level, (-0.48, 0.32, -0.16, 0.44)[i])

    def write(self, name, room, trim):
        # A decorrelated stereo room response, convolved periodically.
        t = np.arange(round(room*RATE)) / RATE
        for channel in self.bus.T:
            impulse = band(self.rng.normal(size=t.size), 190, 5900) * exp(-6*t/room)
            impulse[:750] = 0
            impulse *= 0.255 / np.linalg.norm(impulse)
            wet = np.fft.irfft(np.fft.rfft(channel) * np.fft.rfft(impulse, len(channel)))
            channel += wet
        self.bus *= self.duck[:, None]
        self.bus += self.kit
        mix = trim*tanh(self.bus * (0.205 / np.std(self.bus)))
        # Ease into zero over 2 ms on both sides to suppress MP3 edge clicks.
        fade = sin(np.linspace(0, tau/4, 96))[:, None]**2
        mix[:len(fade)] *= fade
        mix[-len(fade):] *= fade[::-1]
        if not np.isfinite(mix).all() or np.max(abs(mix)) >= 1:
            raise ValueError(f"Invalid master for {name}")
        path = OUT / (name + ".mp3")
        run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "2",
             "-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", "128k", "-write_xing", "1",
             str(path)], input=mix.astype("<f4").tobytes(), check=True)
        print(name, len(mix)/RATE, "seconds,", path.stat().st_size, "bytes", flush=True)
        voice.cache_clear()


def canopy():
    song = Session(80, 32)
    # D major. Each chord spans two bars. The high voice answers across the stream.
    harmony = [(38, 57, 61, 64, 66), (35, 54, 57, 61, 62), (31, 55, 59, 62, 69),
               (33, 57, 59, 64, 66), (42, 54, 57, 61, 64), (40, 55, 59, 62, 66)]
    order = [0, 1, 2, 3, 4, 1, 5, 3, 2, 0, 5, 1, 2, 4, 5, 3]
    answers = [(76, 81, 78), (73, 74, 69), (71, 74, 81), (83, 81, 76),
               (73, 76, 81), (78, 74, 71)]
    for bar, index in enumerate(order):
        at = bar*8
        root, *chord = harmony[index]
        song.chord(at, "pad", chord, 9.25, 0.17)
        song.note(at, "pad", root+12, 9, 0.23)
        song.note(at, "bass", root, 3.75, 0.35)
        song.note(at+4, "bass", root+7, 3.25, 0.21)
        for offset, n in [(0, 0), (0.76, 2), (2.49, 1), (4.04, 3), (5.5, 2), (7.24, 1)]:
            if bar in (3, 8, 9, 15) and n == 1:
                continue
            song.note(at+offset, "string", chord[n]+12, 2.95, song.rng.uniform(0.21, 0.29), -0.23, 0.36)
        if 9 <= bar < 13:
            for offset, n in [(1.25, 1), (2.75, 0), (5.25, 2)]:
                song.note(at+offset, "keys", chord[n]+24, 1.95, 0.11, 0.4, 0.36)
        if bar % 4 != 0:
            for offset, pitch in zip([2, 3.52, 6], answers[index]):
                song.note(at+offset, "reed", pitch-12, 1.53, 0.24, 0.28, 0.36)
        if 2 <= bar < 14 and bar != 8:
            for beat in [0, 3.5, 5]:
                song.hit(at+beat, "kick", 0.18)
            for beat in [1.5, 3.25, 4.5, 6.75]:
                song.hit(at+beat, "brush", 0.052, 0.43)
            song.hit(at+6, "rim", 0.096, -0.39)
    song.write("canopy", 2.6, 0.74)


def afterglow():
    song = Session(120, 48)
    harmony = [(33, 55, 60, 64, 71), (36, 55, 59, 62, 64), (31, 55, 59, 62, 64),
               (38, 54, 60, 64, 69), (35, 54, 57, 62, 66), (40, 55, 59, 62, 67),
               (29, 53, 57, 60, 64), (38, 57, 60, 62, 67)]
    order = [0, 1, 2, 3, 0, 1, 5, 7, 0, 1, 2, 3, 4, 1, 5, 7,
             6, 1, 5, 2, 6, 1, 5, 7, 0, 1, 2, 3, 0, 1, 5, 7,
             0, 1, 2, 3, 4, 1, 5, 7, 6, 1, 5, 7, 0, 1, 2, 3]
    for bar, index in enumerate(order):
        at = 4*bar
        root, *chord = harmony[index]
        drop = 16 <= bar < 22
        song.chord(at, "pad", chord, 5.4, 0.115)
        if not drop:
            for n in range(4):
                if n == 3 and bar % 8 == 7:
                    continue
                song.hit(at+n, "kick", 0.83)
                song.hit(at+n+0.5, "open", 0.162, 0.32)
                song.note(at+n+0.5, "pulse", root, 0.48, 0.58)
                if n % 2:
                    song.hit(at+n+0.012, "snare", 0.55)
                if bar >= 4 and n != 2:
                    song.hit(at+n+0.252, "hat", 0.125, -0.34)
            for n in [1.24, 2.75, 3.25]:
                song.note(at+n, "pulse", root+(12 if n < 2 else 7), 0.22, 0.33)
        else:
            song.note(at, "bass", root, 3.5, 0.42)
        if 4 <= bar < 44:
            for i, n in enumerate(([0, 2, 3, 1], [2, 0, 1, 3])[bar % 2]):
                song.note(at+0.25+i, "keys", chord[n]+12, 0.78, 0.19, -0.3, 0.24)
        elif bar in (1, 3):
            song.note(at+1.25, "lead", chord[2]+12, 1.38, 0.19, 0.05, 0.28)
            song.note(at+2.75, "lead", chord[1]+12, 1.38, 0.14, 0.05, 0.28)
        if 7 <= bar < 16 or 22 <= bar < 40:
            line = ((0.5, 2), (1.25, 3), (2.5, 1), (3, 2)) if bar % 2 == 0 else ((0, 1), (2.75, 0))
            for offset, n in line:
                song.note(at+offset, "lead", chord[n]+12, 1.38, 0.245, 0.05, 0.28)
        if bar in (7, 15, 23, 39):
            song.hit(at, "lift", 0.143)
            for n in [3, 3.25, 3.5, 3.75]:
                song.hit(at+n, "snare", 0.19+(n-3)*0.35)
    song.write("afterglow", 0.86, 0.84)


def terrace():
    song = Session(90, 36)
    # A late backbeat, short comping stabs and a chromatic bass approach.
    harmony = [(38, 53, 60, 64, 69), (31, 53, 59, 64, 69), (36, 52, 59, 62, 67),
               (33, 55, 61, 65, 70), (40, 55, 62, 66, 71), (33, 55, 60, 64, 71),
               (29, 53, 57, 64, 67), (34, 56, 62, 67, 72)]
    order = [0, 1, 2, 3, 0, 1, 4, 5, 0, 1, 2, 3, 0, 1, 4, 5,
             6, 7, 4, 3, 6, 7, 4, 5, 0, 1, 2, 3, 0, 1, 4, 5, 6, 1, 2, 3]
    for bar, index in enumerate(order):
        at = 4*bar
        root, *chord = harmony[index]
        pickup = harmony[order[(bar+1) % len(order)]][0] - 1
        for offset, pitch, length in [(0, root, 1.09), (1.59, root+7, 0.38),
                                      (2.05, root+12, 0.88), (3.61, pickup, 0.35)]:
            song.note(at+offset, "bass", pitch, length, 0.59)
        for n, time in enumerate(([0.04, 1.61, 3.06], [0.61, 2.04])[bar % 2]):
            song.chord(at+time+song.rng.uniform(-0.013, 0.013), "keys", chord,
                       1.41 if n == 0 else 0.77, song.rng.uniform(0.17, 0.22))
        if 4 <= bar < 32:
            motif = [(0.59, 1), (1.03, 2), (2.61, 0)] if bar % 2 == 0 else [(0, 2), (1.6, 1)]
            if bar % 4 == 3:
                motif = [(0.03, 0), (1.61, 1), (2.1, 2), (3.05, 3)]
            for offset, n in motif:
                song.note(at+offset, "string" if 16 <= bar < 24 else "reed",
                          chord[n]+12, 1.12 if n == 0 else 0.67, 0.32, 0.19, 0.18)
        for n in range(4):
            song.hit(at+n+0.024, "brush", song.rng.uniform(0.07, 0.13), -0.43)
            song.hit(at+n+song.rng.uniform(0.59, 0.63), "hat", 0.103, 0.41)
        for n in [0, 1.59, 2.63]:
            song.hit(at+n, "kick", 0.49 if n == 0 else 0.31)
        for n in [1.049, 3.054]:
            song.hit(at+n, "rim" if bar < 8 or bar >= 32 else "snare", 0.29, -0.10)
    song.write("terrace", 1.38, 0.81)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    canopy()
    afterglow()
    terrace()
