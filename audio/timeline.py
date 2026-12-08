# Air Transat Flight 236 picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 66.891 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.11, 2: 10.697, 3: 14.376, 4: 18.404, 5: 20.332, 6: 23.472, 7: 25.454, 8: 28.782, 9: 31.518, 10: 33.661, 11: 35.723, 12: 37.974, 13: 41.895, 14: 46.544, 15: 50.303, 16: 53.685, 17: 57.714, 18: 61.365, 19: 64.613}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting: Toronto airport
SETTING_END = SENT[2]                    # wrong-part sentence
HOOP = SENT[2]
SLIP = 11.473                            # "wrong" hydraulic part, pipe clank
BURST = 28.782                           # Luckily, an Azores runway
BURST_SENT = 31.518                      # Unluckily, tanks nearly empty
BLAST = SENT[12]                         # Captain Piche, a glider: glide begins
WALL = 53.934                            # touched down, tyres shred
GALLONS = 26.756                         # cross-feed opened, fuel rushing to the leak
WAVE = 51.541                            # circled once, S-turn whoosh
TEA = 49.105                             # oxygen masks fell (gentle)
WAKE = SENT[18]                          # computers learned to warn
SNAP = 53.934                            # touchdown thud, then quiet
DIED2 = SENT[19]
LUCKILY = 28.782
UNLUCKY = 31.518
VAT = SENT[13]                           # bicycle coasting downhill analogy
HOOPS = SENT[13]
STRAIN = 44.422                          # downhill: bike coasts
BALLOON = SENT[17]                       # all three hundred and six survived swell
POP = 58.944                             # survived pop of relief
AFTER = SENT[14]                         # windmill drops: march returns / consequence
CENTURY = SENT[19]
THEATRE = SENT[19]                       # The Azores Glider had landed on empty
STILL = SENT[19]
END = DUR

# music dropout: dead stop as the right engine stops, silent through
# the left falling silent, returning on Captain Piche the glider.
QUAKE = 34.52                            # right engine stopped
DROPOUT_START = QUAKE
RETURN = SENT[12]                        # Captain Robert Piche now flew a glider
CRASH = SNAP
BOWL_ANALOGY = SENT[13]
LAKE = SENT[18]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
