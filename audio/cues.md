# Air Transat Flight 236 - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed lean (`render_cache.py` + `lean_mix.py` + ffmpeg limiter) to avoid OOM on a busy VM.
Voice = `voice/voice.wav` (avocado_v2:vdc_3756, speed 135), gain only. Music +3 dB standard section targets (ducked -3 dB under speech), SFX events -6 dB under naive level, ambience beds unreduced.

## Master
- mix.wav: **-14.0 LUFS** integrated, true peak **-1.4 dBFS** (ffmpeg ebur128 verified; ceiling spec -1.2 dBTP), 48 kHz stereo 24-bit, exactly 66.891 s.
- Premaster -19.7 LUFS / TP -1.9; master gain +6.2 dB into ffmpeg alimiter (limit 0.84). Stems at +6.2 dB pre-limiter gain.
- Voice stem reference -19.89 LUFS before master gain.

## Music cues
| time s | cue |
|---|---|
| 0.00 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'everyone lived.' |
| 4.50 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.50 | full band: theme A3-A4 (cymbal) under Toronto for Lisbon, 306 aboard |
| 10.75 | action march: wrong part, pipes crack, strange gauges, cross-feed, luckily/unluckily (theme repeats) |
| 33.55 | action: snare roll crescendo into the dead stop as the right engine stops |
| 34.52 | DEAD STOP on the right engine stopping - music silent through the left falling silent |
| 38.10 | warm return: pad Bb - F7, soft low brass, vibes for the 65-mile glide |
| 42.00 | analogy: music-box theme A1 over the bicycle-downhill analogy |
| 46.65 | windmill + masks + S-turns: march returns, 6 whistlers, theme A1-A4 |
| 53.93 | DEAD STOP on touchdown - held breath as locked tyres shred |
| 57.80 | all 306 survived: warm pad returns, longest passenger glide |
| 61.50 | callback: computers warn, Azores Glider takes off golden, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 66.40 | final Bb chord on landed on empty, rings out to the end |

## SFX cues
| time s | frame | cue | what | kind | naive LU | applied LU | measured rel voice |
|---|---|---|---|---|---|---|---|
| 0.00 | 0 | amb_farm | Atlantic/island air: breeze, birds (hook-setting-action) | bed | -29 | -29.0 | -29.0 |
| 34.52 | 1036 | amb_blast | engine-out ocean rumble bed (both engines silent, gentle) | bed | -18 | -18.0 | -18.0 |
| 37.97 | 1139 | amb_farm2 | warm air returns (glide-bicycle-masks-survived-callback) | bed | -30 | -30.0 | -30.0 |
| 3.90 | 117 | bell_knock | runway clank as the silent jet arrives (hook) | event | -8 | -14.0 | -14.0 |
| 4.11 | 123 | family_murmur | airport murmur, passengers boarding in Toronto | event | -10 | -16.0 | -16.1 |
| 11.47 | 344 | warning_clank | wrong part: pipe clank + rigging rattle in the hangar | event | -7 | -13.0 | -13.0 |
| 28.78 | 863 | release_clank | luckily: island runway whoosh + brass clink | event | -10 | -16.0 | -16.0 |
| 37.97 | 1139 | exploded_hit | glider begins: air whoosh + cable clink | event | -6 | -12.0 | -12.0 |
| 53.93 | 1618 | house_wreck | touchdown: tyre strain whoosh + soft thud | event | -5 | -11.0 | -11.0 |
| 26.76 | 803 | doors_smash | cross-feed: fuel rushing straight to the leak | event | -5 | -11.0 | -11.0 |
| 51.54 | 1546 | fall_whistle | S-turns: sideways air whoosh over Lajes | event | -6 | -12.0 | -12.0 |
| 49.10 | 1473 | cat_bell | oxygen masks falling (gentle cabin bell) | event | -16 | -22.0 | -22.0 |
| 61.37 | 1841 | chickens_gone | hangar murmur, computers learn to warn | event | -13 | -19.0 | -19.3 |
| 53.93 | 1618 | impact_boom | touchdown moment: soft thud, then quiet | event | -12 | -18.0 | -18.0 |
| 41.90 | 1257 | squeeze_creak | bicycle creak at the top of the hill | event | -9 | -15.0 | -15.0 |
| 44.42 | 1333 | hands_strain | bike coasts downhill: soft whoosh + chain creak | event | -10 | -16.0 | -16.0 |
| 57.71 | 1731 | empty_swell | relief swell as all 306 survived | event | -10 | -16.0 | -16.0 |
| 58.94 | 1768 | empty_pop | survived: pop + relief | event | -5 | -11.0 | -11.0 |
| 46.54 | 1396 | survived_clank | windmill drops: quiet brass clanks | event | -11 | -17.0 | -17.0 |
| 64.61 | 1938 | crater_steps | runway steps as the Azores Glider is honoured | event | -16 | -22.0 | -22.0 |
| 65.41 | 1962 | theatre_step | quiet runway step 2/3, Azores Glider | event | -16 | -22.0 | -22.0 |
| 66.21 | 1986 | theatre_step | quiet runway step 3/3, Azores Glider | event | -16 | -22.0 | -22.0 |
| 65.99 | 1980 | final_chime | soft triangle chime on the final chord | event | -12 | -18.0 | -18.0 |
