#!/usr/bin/env python3
"""UNSOLVED (Midnight Archives): real cases, told accurately as standalone Shorts. Writes case-NN.json.
Rules for this series: every fact checked against a public source (listed per case); where sources disagree, leave it
out or say so; no gore; no living victims named; never accuse anyone the authorities haven't charged; visuals are a
labelled reconstruction and people stay faceless."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
C = lambda cam, **k: {"set": "cabin", "cam": cam, **k}
S = lambda cam, **k: {"set": "sky", "cam": cam, **k}
T = lambda cam, **k: {"set": "tarmac", "cam": cam, **k}
R = lambda cam, **k: {"set": "river", "cam": cam, **k}
P = lambda photo, **k: {"set": "photo", "cam": "photo", "photo": photo, "flat": True, **k}

def L(say, shot, hot=(), sfx=(), flash=(), shake=(), cuts=None, pause=None):
    d = {"say": say, "shot": shot, "hot": list(hot), "sfx": [dict(type=t, at=a) for t, a in sfx], "flash": list(flash), "shake": list(shake)}
    if cuts: d["cuts"] = [{"at": a, "shot": s} for a, s in cuts]
    if pause is not None: d["pause"] = pause
    return d

CASES = [
 dict(title="He Jumped Out of a Plane With $200,000. The FBI Never Found Him.",
  hook="In 1971 a man hijacked a passenger jet, jumped out at night with $200,000, and was never identified.",
  sources=["https://www.fbi.gov/news/stories/2006/november/dbcooper_112406",
           "https://www.fbi.gov/seattle/press-releases/2016/update-on-investigation-of-1971-hijacking-by-d.b.-cooper",
           "https://www.kiro7.com/news/local/46-years-ago-today-boy-finds-5800-d-b-coopers-ransom-money-near-columbia-river/RYDDPLUW4BEBZNY3GJGAREXYOU/"],
  lines=[
   L("In nineteen seventy-one, a man jumped out of a passenger jet with two hundred thousand dollars.", S("tail", stairs=True, figure=True, jump=True), ["JUMPED"], [("wind", 0.0), ("boom", 0.7)], shake=[0.7]),
   L("He has never been found.", S("below", stairs=True), ["NEVER"], [("stinger", 0.2)]),
   L("He bought a one-way ticket, Portland to Seattle, as Dan Cooper.", P("c_ticket"), ["COOPER"], [("slide", 0.2)]),
   L("After takeoff, he handed a flight attendant a note. He had a bomb.", C("seat", attendant=True), ["BOMB"], [("jet", 0.0), ("stinger", 0.8)], shake=[0.8], cuts=[(0.62, P("c_note"))]),
   L("He wanted two hundred thousand dollars and parachutes.", P("c_money"), ["PARACHUTES"]),
   L("In Seattle, he let the passengers go, and sent the plane back into the night.", T("wide"), ["NIGHT"], [("engine", 0.0)], cuts=[(0.55, S("side"))]),
   L("Over southwest Washington, he lowered the rear stairs.", C("rear", open=True, empty=True, gone=True), ["STAIRS"], [("wind", 0.1)]),
   L("And jumped.", S("stairs", stairs=True, figure=True, jump=True), ["JUMPED"], [("boom", 0.4)], flash=[0.4], shake=[0.4], pause=0.4),
   L("In nineteen eighty, a boy digging on a Columbia River beach found five thousand eight hundred dollars.", R("wide"), ["THOUSAND"], cuts=[(0.6, R("close"))]),
   L("The serial numbers matched.", P("c_serial"), ["MATCHED"], [("stinger", 0.3)], shake=[0.3]),
   L("The rest was never found. Nobody knows who he was.", P("c_file"), ["NOBODY"], pause=0.5),
  ],
  endcard="DID HE\nSURVIVE?", endsub="Alive or dead? Tell me in the comments", endsay="Did he survive the jump? Comment below."),
]

for i, e in enumerate(CASES, 1):
    d = {"part": i, "voice": "am_fenrir", "series": "UNSOLVED", "badge": f"CASE {i}", "recon": "TRUE CASE · DRAMATISED RECONSTRUCTION",
         "tension": [0.5, 1.0], "music": "intense", **e}
    d["title"] = e["title"][:100]
    json.dump(d, open(os.path.join(HERE, f"case-{i:02d}.json"), "w"), indent=1)
print(len(CASES), "cases")
