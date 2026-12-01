# EPISODE CONFIG — "He pretended he wasn't in the play" (Philly Special, Super Bowl LII, Feb 4 2018)
# Eagles 15-12 Patriots, 4th & goal at the NE 1, just before halftime. Direct snap Clement -> pitch Burton
# -> pass to QB Nick Foles, uncovered in the right flat. Eagles lead 22-12 at the half, win 41-33.
#
# STATUS: VO done (vo/vo.wav, vo/words.json). Timeline (at=) is final.
# TODO once the clips are in clips/: fill SOURCES ids, HOOK/END start+caps (tools/tx.py --times),
#      every src= and the cx/cy/marks/spot/label coordinates (tools/sheet.py + tools/frames.py).
# Candidate sources (yt-dlp search, not downloaded: YouTube bot-check from the cloud container):
#   YDG3_ewrOWg  NFL         "Nick Foles Catches TD Pass on INSANE 4th Down Trick Play!" (37 s, broadcast + commentary)
#   _XmhBaUdges  Eagles      "Philly Special: The CRAZIEST Eagles Play From Super Bowl LII" (64 s, replays)
#   Ye6dVwDb_u0  NFL Films   "The Philly Special Stuns Belichick | NFL Turning Point" (40 min, mic'd up / sideline)
#   qW1xbhW2PEE  NFL         "Eagles vs. Patriots | Super Bowl LII Game Highlights" (18 min, score bug / context)

OUTPUT = "nfl-philly-special.mp4"
SOURCES = {
    "K": "clips/YDG3_ewrOWg.mp4",             # broadcast play + commentary (hook / ending)
    "R": "clips/_XmhBaUdges.mp4",             # replays, end-zone angle
    "F": "clips/Ye6dVwDb_u0.mp4",             # NFL Films: Foles/Pederson on sideline, Patriots bench
    "G": "clips/qW1xbhW2PEE.mp4",             # game highlights: score bug, celebrations
}
DEFAULT_SOURCE = "K"
VO_WORDS = "vo/words.json"
TEMPO = 1.0                                   # VO measured at 215 wpm -> no speed-up needed
GRADE = ""

# Hook: commentator on the catch ("...Foles... touchdown!"). Fill start + caps from tx/<K>.json.
HOOK = dict(file="K", start=0.0, dur=2.5,     # TODO start
            caps=[("Foles!", 0.1, 0.9), ("Touchdown!", 1.0, 2.3)])  # TODO exact words/times
# Ending: commentator reaction right after the TD.
END = dict(file="K", start=0.0, dur=3.5,      # TODO start
           caps=[("Philly", 0.1, 0.6), ("Special!", 0.6, 1.4)])     # TODO exact words/times

# SHOTS — VO phrases are final; src / coordinates are TODO (0.0 placeholders).
SHOTS = [
 dict(at=0, src=0.0, z=1.15, k=(1.0, 1.10), label=("*Uncovered*", .5, .16)),           # wide: Foles catch in end zone
 dict(at="VO", src=0.0, z=1.4, marks=[("circle", .5, .45, 95)], spot=(.5, .45),
      label=("*Decoy*", .5, .20)),                                                       # Foles walking off pre-snap
 dict(at="this might", src=0.0, file="F", z=1.15, k=(1.05, 1.15)),                       # Foles + Pederson sideline talk
 dict(at="super bowl history", src=0.0, file="G", z=1.1),                                # SB LII wide / stadium
 dict(at="because", src=0.0, file="G", k=(1.0, 1.55), anchor=(.8, .9)),                  # score bug 15-12
 dict(at="it was fourth", src=0.0, z=1.15, k=(1.0, 1.1), marks=[("circle", .8, .9, 120)],
      spot=(.8, .9)),                                                                    # down & distance "4th & goal"
 dict(at="and halftime", src=0.0, file="G", z=1.0),                                      # clock before half
 dict(at="so foles", src=0.0, z=1.3, k=(1.0, 1.1), marks=[("circle", .5, .45, 90)],
      spot=(.5, .45)),                                                                   # Foles steps toward the line
 dict(at="like he was", src=0.0, z=1.5, punch=["changing", "play#2"]),                   # Foles talking, pointing
 dict(at="the patriots", src=0.0, k=(1.0, 1.1), marks=[("tri", .4, .3), ("tri", .55, .3), ("tri", .7, .3)],
      label=("*Fooled*", .55, .05)),                                                     # NE defense set
 dict(at="so nobody", src=0.0, file="R", k=(1.0, 1.06), marks=[("circle", .8, .5, 85)]), # no one aligned on Foles
 dict(at="but he never", src=0.0, sp=0.6, z=1.3, k=(1.0, 1.1), marks=[("circle", .5, .5, 90)],
      spot=(.5, .5), flash="never"),                                                     # direct snap to Clement
 dict(at="instead", src=0.0, file="R", sp=0.6, z=1.2, k=(1.0, 1.15)),                    # Clement -> Burton pitch
 dict(at="who threw", src=0.0, file="R", sp=0.6, marks=[("circle", .6, .4, 90)],
      label=("*Wide Open*", .6, .12)),                                                   # Burton throws, Foles alone
 dict(at="END", src=0.0, file="G"),                                                      # Patriots bench / Belichick
 dict(at="END+1.7", src=0.0, file="G", k=(1.0, 1.06)),                                   # Eagles celebrate / 22-12
]
