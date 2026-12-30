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
   L("In nineteen seventy-one, a man jumped out of a passenger jet, at night, with two hundred thousand dollars.", S("tail", stairs=True, figure=True, jump=True), ["JUMPED"], [("wind", 0.0), ("boom", 0.75)], shake=[0.75]),
   L("He has never been found.", S("below", stairs=True), ["NEVER"], [("stinger", 0.2)]),
   L("November twenty-fourth. He buys a one-way ticket from Portland to Seattle, under the name Dan Cooper.", P("c_ticket"), ["COOPER"], [("slide", 0.2)]),
   L("Business suit. Black tie. He takes a seat near the back.", C("aisle"), ["BACK"], [("jet", 0.0)]),
   L("Soon after takeoff, he hands a flight attendant a note. She puts it away without reading it.", C("seat", attendant=True), ["NOTE"]),
   L("He tells her she'd better read it. He has a bomb.", P("c_note"), ["BOMB"], [("stinger", 0.6)], shake=[0.6]),
   L("He wants two hundred thousand dollars and parachutes, waiting in Seattle.", P("c_money"), ["PARACHUTES"]),
   L("The airline pays. On the ground in Seattle, he lets all thirty-six passengers go.", T("wide"), ["THIRTY-SIX"], [("engine", 0.0)]),
   L("Then he orders the plane back into the air, heading south, into the night.", S("side"), ["SOUTH"], [("jet", 0.0)]),
   L("Somewhere over southwest Washington, he lowers the rear stairs.", C("rear", open=True, empty=True, gone=True), ["STAIRS"], [("wind", 0.1)]),
   L("And jumps.", S("stairs", stairs=True, figure=True, jump=True), ["JUMPS"], [("boom", 0.4)], flash=[0.4], shake=[0.4], pause=0.5),
   L("The FBI investigated for decades. More than a hundred suspects. No answer.", P("c_unknown"), ["NO"]),
   L("In nineteen eighty, an eight-year-old boy digging on a Columbia River beach found five thousand eight hundred dollars, buried in the sand.", R("wide"), ["THOUSAND"], cuts=[(0.62, R("close"))]),
   L("The serial numbers matched the ransom.", P("c_serial"), ["MATCHED"], [("stinger", 0.4)], shake=[0.4]),
   L("The rest of the money has never turned up. In twenty sixteen, the FBI stopped actively investigating.", P("c_file"), ["SIXTEEN"]),
   L("Nobody knows who he was.", S("below", stairs=True), ["NOBODY"], pause=0.6),
  ],
  endcard="DID HE\nSURVIVE?", endsub="Alive or dead? Tell me in the comments", endsay="Did he survive the jump? Tell me in the comments."),
]

for i, e in enumerate(CASES, 1):
    d = {"part": i, "voice": "am_fenrir", "series": "UNSOLVED", "badge": f"CASE {i}", "recon": "TRUE CASE · DRAMATISED RECONSTRUCTION",
         "tension": [0.35, 0.9], **e}
    d["title"] = e["title"][:100]
    json.dump(d, open(os.path.join(HERE, f"case-{i:02d}.json"), "w"), indent=1)
print(len(CASES), "cases")
