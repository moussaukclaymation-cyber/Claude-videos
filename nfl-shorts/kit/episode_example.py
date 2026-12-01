# EPISODE CONFIG — reference episode 1: "He pretended to stop the clock" (Dan Marino fake spike, 1994)
# Copy this file as episode.py in a new episode folder and rewrite every value.
# Coordinates (cx, cy, marks, spot, label, anchor) are FRACTIONS of the source frame (0..1, from top-left).

OUTPUT = "nfl-marino-fake-spike.mp4"
SOURCES = {                                   # key -> downloaded clip
    "K": "clips/wSFk5ANZB8w.mp4",             # main game footage (4K remaster)
    "A2": "clips/02mhqOF0oi8.mp4",            # second upload with clearer commentary
}
DEFAULT_SOURCE = "K"
VO_WORDS = "vo/words.json"                    # whisper words of vo/vo.wav (BEFORE tempo)
TEMPO = 1.1                                   # VO speed-up applied in the mix (EN voice -> ~210-230 wpm)
GRADE = ""                                    # optional extra ffmpeg filter for the footage, e.g. "colorbalance=gm=-0.05"

# Original commentary BEFORE the VO (hook). caps = on-screen words, times relative to the hook start.
HOOK = dict(file="A2", start=19.95, dur=2.45,
            caps=[("Marino,", 0.03, 0.55), ("who", 0.57, 0.69), ("fires.", 0.69, 1.4), ("Touchdown!", 1.57, 2.4)])
# Original commentary AFTER the VO (ending). Starts right when the VO ends.
END = dict(file="K", start=47.05, dur=3.45,
           caps=[("They", 0.07, 0.31), ("catch", 0.31, 0.59), ("the", 0.59, 0.83), ("Jets", 0.83, 1.15),
                 ("napping!", 1.15, 1.9), ("They're", 2.05, 2.21), ("just", 2.21, 2.39), ("standing", 2.39, 2.93),
                 ("there!", 2.93, 3.35)])

# SHOTS — "at" = when the shot starts: 0 | "VO" (VO start) | "END" / "END+1.7" | a VO phrase ("the jets", "clock#2")
# src = start second in the source, sp = speed (<0.9 = interpolated slow-mo), cx/cy/z = 3:4 crop centre + zoom,
# k = push-in (start, end), anchor = push-in centre, punch = VO words that trigger step zooms,
# marks = ("circle", x, y, radius[, x_end, y_end]) / ("tri", x, y[, x_end, y_end]) (tip = top of the helmet),
# spot = spotlight centre, label = ("*Word*", x, y), flash = VO word for the red flash.
SHOTS = [
 dict(at=0, src=18.55, cx=.45, cy=.42, z=1.25, k=(1.0, 1.10), label=("*Fake Spike*", .45, .16)),
 dict(at="VO", src=95.4, cx=.40, cy=.45, z=1.4, marks=[("circle", .37, .43, 95)], spot=(.37, .43), label=("*Fake Spike*", .37, .20)),
 dict(at="this might", src=9.6, z=1.15, k=(1.05, 1.15)),
 dict(at="play in", src=24.0, z=1.1),
 dict(at="because", src=0.3, cx=.7125, z=1.0, k=(1.0, 1.55), anchor=(.86, .74)),
 dict(at="with less", src=4.5, cx=.72, cy=.6, z=1.15, k=(1.0, 1.1), marks=[("circle", .845, .855, 140)], spot=(.835, .855)),
 dict(at="and the clock", src=12.0, cx=.55, z=1.0),
 dict(at="so marino", src=91.4, cx=.45, z=1.15, k=(1.0, 1.1)),
 dict(at="yelled", src=95.9, cx=.40, cy=.45, z=1.5, punch=["clock#1", "clock#2", "clock#3"], marks=[("circle", .35, .40, 85)], spot=(.35, .40)),
 dict(at="the jets", src=15.15, cx=.6, cy=.42, z=1.0, k=(1.0, 1.1), marks=[("tri", .54, .23), ("tri", .73, .18), ("tri", .80, .39), ("tri", .63, .52)]),
 dict(at="so their", src=80.3, cx=.62, z=1.0, k=(1.0, 1.06), marks=[("tri", .44, .19, .73, .19), ("tri", .57, .29, .86, .29), ("tri", .60, .44, .88, .45), ("tri", .35, .23, .64, .23)], label=("*Relaxed*", .62, .02)),
 dict(at="but marino", src=99.95, sp=0.6, cx=.47, cy=.42, z=1.3, k=(1.0, 1.1), marks=[("circle", .47, .32, 90)], spot=(.47, .32), flash="never"),
 dict(at="instead", src=18.3, cx=.5, cy=.45, z=1.1, k=(1.0, 1.15), anchor=(.6, .5)),
 dict(at="whose", src=20.8, sp=0.6, cx=.66, z=1.0, k=(1.0, 1.04), marks=[("tri", .58, .36, .90, .21)], label=("*Frozen*", .74, .10)),
 dict(at="END", src=49.5, cx=.6, z=1.0),
 dict(at="END+1.7", src=132.6, z=1.0, k=(1.0, 1.06)),
]
