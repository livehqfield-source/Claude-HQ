#!/usr/bin/env python3
"""The D.B. Cooper case (Midnight Archives / UNSOLVED) in 12 parts, one a day 2-13 Jan 2027 (owner's choice, 31 Dec).
A real, unsolved 1971 hijacking, told only with facts from public sources (see jobs/midnight-unsolved.md). Where sources
disagree it is left out. No suspect is named. Crew, passengers and the boy who found the money are not named.
Every part opens with a one-line recap so a stranger can follow it. Writes cooper-NN.json."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
C = lambda cam, **k: {"set": "cabin", "cam": cam, **k}
S = lambda cam, **k: {"set": "sky", "cam": cam, **k}
T = lambda cam, **k: {"set": "tarmac", "cam": cam, **k}
R = lambda cam, **k: {"set": "river", "cam": cam, **k}
F = lambda cam, **k: {"set": "forest", "cam": cam, **k}
P = lambda photo, **k: {"set": "photo", "cam": "photo", "photo": photo, "flat": True, **k}

def L(say, shot, hot=(), sfx=(), flash=(), shake=(), cuts=None, pause=None):
    d = {"say": say, "shot": shot, "hot": list(hot), "sfx": [dict(type=t, at=a) for t, a in sfx], "flash": list(flash), "shake": list(shake)}
    if cuts: d["cuts"] = [{"at": a, "shot": s} for a, s in cuts]
    if pause is not None: d["pause"] = pause
    return d

def nxt(n): return dict(endcard=f"PART {n + 1}\nTOMORROW", endsub="Follow so you don't miss the next part", endsay=f"Part {n + 1} tomorrow. Follow so you don't miss it.")

PARTS = [
 dict(title="He Bought a One-Way Ticket. Then He Handed the Flight Attendant a Note.", hook="November 24, 1971. A man calling himself Dan Cooper boards Flight 305 from Portland to Seattle, and hands a flight attendant a note.",
  lines=[
   L("This is a true story. And nobody knows how it ends.", S("below", stairs=True), ["TRUE"], [("wind", 0.0)]),
   L("November twenty-fourth, nineteen seventy-one. The day before Thanksgiving.", C("aisle"), ["THANKSGIVING"], [("jet", 0.0)]),
   L("In Portland, a man buys a one-way ticket to Seattle. He gives his name as Dan Cooper.", P("c_ticket"), ["COOPER"], [("slide", 0.2)]),
   L("Business suit. Black tie. Dark glasses. He takes a seat near the back.", C("seat"), ["BACK"]),
   L("Flight three oh five takes off at ten to three in the afternoon.", C("aisle"), ["THREE"], [("jet", 0.0)]),
   L("Soon after, he hands a flight attendant a note. She slips it into her pocket, unread.", C("seat", attendant=True), ["NOTE"]),
   L("He tells her she'd better read it.", C("over", attendant=True), ["READ"], pause=0.4),
   L("It says he has a bomb.", P("c_note"), ["BOMB"], [("stinger", 0.3)], shake=[0.3], pause=0.5),
  ]),
 dict(title="He Opened His Briefcase Just Enough for Her to See Inside", hook="The hijacker of Flight 305 shows a flight attendant his briefcase and makes his demands: $200,000 and four parachutes.",
  lines=[
   L("Part one. A man calling himself Dan Cooper hijacked Flight three oh five with a note.", P("c_note"), ["COOPER"]),
   L("He has the flight attendant sit down beside him.", C("seat", attendant=True), ["BESIDE"], [("jet", 0.0)]),
   L("Then he opens his briefcase, just enough for her to see inside.", P("c_briefcase"), ["BRIEFCASE"], [("click", 0.5)]),
   L("The crew takes the threat seriously.", C("over", attendant=True), ["SERIOUSLY"], [("stinger", 0.5)], shake=[0.5]),
   L("He wants two hundred thousand dollars, in twenty-dollar bills.", P("c_money"), ["TWENTY-DOLLAR"]),
   L("Four parachutes.", P("c_chutes"), ["PARACHUTES"]),
   L("And a fuel truck waiting in Seattle.", T("wide"), ["FUEL"], [("engine", 0.0)]),
   L("The airline's president agrees. Pay him. Do what he says.", C("aisle"), ["PAY"], pause=0.4),
  ]),
 dict(title="The FBI Photographed Every Single Bill Before Handing Over the Ransom", hook="While Flight 305 circles Seattle, the FBI gathers 10,000 twenty-dollar bills and records every serial number on microfilm.",
  lines=[
   L("So far: a hijacker with a bomb wants two hundred thousand dollars and four parachutes.", P("c_briefcase"), ["BOMB"]),
   L("While it's gathered, Flight three oh five circles over Puget Sound.", S("side"), ["CIRCLES"], [("jet", 0.0)]),
   L("The FBI collects ten thousand twenty-dollar bills.", P("c_money"), ["THOUSAND"]),
   L("And before handing them over, they photograph every serial number onto microfilm.", P("c_film"), ["MICROFILM"], [("camera", 0.6)]),
   L("Every single bill, recorded. If one is ever spent, they'll know.", P("c_film"), ["KNOW"], [("stinger", 0.6)]),
   L("Four parachutes are rushed to the airport.", P("c_chutes"), ["PARACHUTES"]),
   L("At five thirty-nine in the evening, Flight three oh five lands in Seattle.", T("wide"), ["SEATTLE"], [("engine", 0.0)], pause=0.4),
  ]),
 dict(title="He Let Every Passenger Off the Plane. Then He Kept the Plane.", hook="In Seattle the ransom is carried aboard, and all 36 passengers are released. The hijacker keeps the crew and the plane.",
  lines=[
   L("Part three. The money and four parachutes are waiting in Seattle.", P("c_money"), ["SEATTLE"]),
   L("The plane stops on the tarmac, away from the terminal.", T("wide"), ["TARMAC"], [("engine", 0.0)]),
   L("A flight attendant makes trip after trip down the rear stairs, carrying the money and the parachutes up to him.", T("walk"), ["MONEY"]),
   L("Then Cooper keeps his word.", C("over", attendant=True), ["WORD"]),
   L("All thirty-six passengers walk off the plane.", T("walk"), ["THIRTY-SIX"], [("steps", 0.2)]),
   L("But the crew stays aboard.", C("empty"), ["CREW"], [("stinger", 0.3)]),
   L("The fuel truck pulls up. And Cooper starts telling the pilots exactly how to fly.", P("c_orders"), ["EXACTLY"], pause=0.4),
  ]),
 dict(title="He Told the Pilots Exactly How to Fly. Every Order Had One Purpose.", hook="The hijacker's flight orders: below 10,000 feet, gear down, flaps at 15, cabin unpressurized. Destination: Mexico City, via Reno.",
  lines=[
   L("Part four. Cooper let the passengers go, and kept the plane.", T("walk"), ["PLANE"]),
   L("Fly toward Mexico City, he says, with a fuel stop in Reno.", P("c_map", x=False), ["RENO"]),
   L("Stay below ten thousand feet.", P("c_orders"), ["TEN"]),
   L("Landing gear down. Flaps at fifteen degrees. Fly as slow as the plane safely can.", P("c_orders"), ["SLOW"]),
   L("Keep the cabin unpressurized.", P("c_orders"), ["UNPRESSURIZED"]),
   L("Every order makes one thing possible.", C("rear"), ["ONE"], [("stinger", 0.4)]),
   L("Opening a door in mid-air.", C("rear", open=True, empty=True, gone=True), ["DOOR"], [("wind", 0.0)], shake=[0.3], pause=0.4),
  ]),
 dict(title="He Said He Would Lower the Stairs Himself. In Mid-Air.", hook="The airline refused to take off with the rear stairs down. The hijacker said he'd lower them in flight. Around 8 p.m., a warning light came on.",
  lines=[
   L("Part five. Cooper's orders all point to one thing: a door, open in flight.", P("c_orders"), ["DOOR"]),
   L("He wants to take off with the rear stairs down. The airline refuses.", C("rear"), ["REFUSES"]),
   L("Cooper doesn't argue. He says he'll lower them himself, in flight.", C("seat"), ["HIMSELF"]),
   L("Flight three oh five takes off again, heading south into the dark.", S("side"), ["SOUTH"], [("jet", 0.0)]),
   L("He sends the flight attendant up to the cockpit.", C("empty"), ["COCKPIT"]),
   L("Now he's alone in the cabin.", C("rear", empty=True), ["ALONE"], [("stinger", 0.4)]),
   L("Around eight p.m., a warning light comes on in the cockpit.", P("c_light"), ["LIGHT"], [("buzz", 0.3)]),
   L("The rear stairs are open.", S("tail", stairs=True), ["OPEN"], [("wind", 0.0)], shake=[0.4], pause=0.4),
  ]),
 dict(title="At 8:13 p.m. the Tail of the Plane Suddenly Jolted Upward", hook="Over southwest Washington at about 8:13 p.m., the crew of Flight 305 felt the tail bob upward. They believed it was the moment he jumped.",
  lines=[
   L("Part six. Cooper is alone at the back of the plane, and the rear stairs are open.", C("rear", open=True, empty=True), ["OPEN"]),
   L("The crew can't see him. They can only feel the plane.", C("rear", open=True, empty=True, gone=True), ["FEEL"], [("wind", 0.0)]),
   L("Wind roars up the open stairway.", S("stairs", stairs=True), ["WIND"], [("wind", 0.0)]),
   L("At about eight thirteen p.m., over the forests of southwest Washington,", S("side", stairs=True), ["EIGHT"], [("jet", 0.0)]),
   L("the tail of the plane suddenly bobs upward.", S("tail", stairs=True), ["UPWARD"], [("boom", 0.3)], shake=[0.3]),
   L("The crew feels the pressure change. They believe that's the moment he jumped.", S("stairs", stairs=True, figure=True, jump=True), ["JUMPED"], [("boom", 0.75)], flash=[0.75], shake=[0.75]),
   L("Below him: darkness, terrible weather, and miles of forest.", F("canopy"), ["FOREST"], pause=0.4),
  ]),
 dict(title="They Landed in Reno With the Stairs Still Down. He Was Gone.", hook="Flight 305 landed in Reno with its rear stairs down. The hijacker, the $200,000 and two of the four parachutes were gone.",
  lines=[
   L("Part seven. At eight thirteen, the tail jolted. The crew believed he'd jumped.", S("tail", stairs=True), ["JUMPED"]),
   L("But nobody in the cockpit knows for sure.", C("rear", open=True, empty=True, gone=True), ["SURE"], [("wind", 0.0)]),
   L("They keep flying, all the way to Reno.", P("c_map", x=False), ["RENO"], [("jet", 0.0)]),
   L("The plane lands with the rear stairs still down.", T("wide"), ["DOWN"], [("engine", 0.0)]),
   L("Agents go aboard. The cabin is empty.", C("empty", gone=True), ["EMPTY"], [("stinger", 0.6)], shake=[0.6]),
   L("No Cooper. No money. Two of the four parachutes are gone.", P("c_chutes"), ["GONE"]),
   L("He left almost nothing behind. Cigarette butts. A hair. And a black clip-on tie.", P("c_tie"), ["TIE"], pause=0.4),
  ]),
 dict(title="Hundreds of Searchers Combed the Forest for Months. Nothing.", hook="Searchers combed the forests near Ariel and Lake Merwin, Washington, for months. No body, no parachute, no money.",
  lines=[
   L("Part eight. The hijacker vanished somewhere over southwest Washington.", P("c_map"), ["VANISHED"]),
   L("Investigators work out roughly where he must have jumped.", P("c_map"), ["WHERE"]),
   L("The forests near Ariel, Washington, and Lake Merwin.", F("canopy"), ["FORESTS"]),
   L("Hundreds of searchers comb the woods for months.", F("search", searchers=True), ["HUNDREDS"], [("steps", 0.2)]),
   L("No body. No parachute. No money.", F("search"), ["NO"], [("stinger", 0.5)]),
   L("Meanwhile, a news report gets his name wrong. It calls him D.B. Cooper.", P("c_unknown"), ["D.B."]),
   L("He never used that name. But it sticks.", P("c_unknown"), ["STICKS"], pause=0.4),
  ]),
 dict(title="The Reserve Parachute He Took Was a Dummy", hook="Years later the FBI revealed the hijacker took the older main parachute and a dummy reserve. An agent said he probably never got his chute open.",
  lines=[
   L("Part nine. Months of searching. No trace of D.B. Cooper.", F("search"), ["TRACE"]),
   L("In two thousand seven, the FBI revealed something about the parachutes he took.", P("c_chutes"), ["PARACHUTES"]),
   L("Of the two main chutes, he picked the older one.", P("c_chutes"), ["OLDER"]),
   L("And his reserve was a dummy. Not meant for a real jump.", P("c_chutes"), ["DUMMY"], [("stinger", 0.4)], shake=[0.4]),
   L("The FBI said the chute he used could not be steered.", S("stairs", stairs=True), ["STEERED"], [("wind", 0.0)]),
   L("An agent on the case said he probably never even got his chute open.", S("below", stairs=True), ["NEVER"]),
   L("But if he died that night, where is he?", F("canopy"), ["WHERE"], pause=0.5),
  ]),
 dict(title="Seven Years Later, a Hunter Found a Piece of the Plane in the Woods", hook="In 1978 a deer hunter found a rear-stair instruction placard from a Boeing 727 near Castle Rock, Washington. In 1980 a boy found $5,800 of the ransom.",
  lines=[
   L("Part ten. The FBI thinks D.B. Cooper may never have opened his parachute.", P("c_chutes"), ["PARACHUTE"]),
   L("November nineteen seventy-eight. A deer hunter is walking through the woods near Castle Rock, Washington.", F("hunter", hunter=True, sign=True), ["HUNTER"], [("steps", 0.3)]),
   L("He finds a sign on the ground.", F("sign", sign=True), ["SIGN"]),
   L("It's the instruction placard from the rear stairs of a Boeing seven twenty-seven. Investigators link it to Flight three oh five.", P("c_placard"), ["STAIRS"], [("stinger", 0.7)]),
   L("Then in nineteen eighty, an eight-year-old boy digging on a Columbia River beach finds five thousand eight hundred dollars.", R("wide"), ["THOUSAND"], cuts=[(0.6, R("close"))]),
   L("The serial numbers match the ransom.", P("c_serial"), ["MATCH"], [("stinger", 0.3)], shake=[0.3]),
   L("How did it get there? Nobody has ever been able to say.", R("river", nokid=True), ["NOBODY"], pause=0.4),
  ]),
 dict(title="The FBI Stopped Looking in 2016. Nobody Knows Who He Was.", hook="Copycat hijackings led to the 'Cooper vane'. The FBI got a partial DNA profile from his tie, then ended its active investigation in 2016.",
  lines=[
   L("A hijacking. A jump into the dark. A sign in the woods. Money on a riverbank.", S("tail", stairs=True), ["JUMP"], [("wind", 0.0)]),
   L("The rest of the money has never turned up.", P("c_money"), ["NEVER"]),
   L("In nineteen seventy-two, copycat hijackers tried the same escape.", S("stairs", stairs=True), ["COPYCAT"], [("jet", 0.0)]),
   L("So Boeing seven twenty-sevens were fitted with a small device that keeps the rear stairs shut in flight. It's called the Cooper vane.", P("c_vane"), ["VANE"]),
   L("In the two thousands, the FBI got a partial DNA profile from his tie.", P("c_tie"), ["DNA"]),
   L("In twenty sixteen, the FBI stopped actively investigating.", P("c_file"), ["SIXTEEN"], [("stinger", 0.5)]),
   L("More than a hundred suspects over the years. No answer.", P("c_unknown"), ["ANSWER"]),
   L("Nobody knows who he was.", S("below", stairs=True), ["NOBODY"], pause=0.6),
  ], final=True, endcard="DID HE\nSURVIVE?", endsub="Alive or dead? Tell me in the comments", endsay="Did he survive the jump? Tell me in the comments."),
]

for i, e in enumerate(PARTS, 1):
    d = {"part": i, "voice": "am_fenrir", "series": "THE D.B. COOPER CASE", "badge": f"PART {i}", "recon": "TRUE CASE · DRAMATISED RECONSTRUCTION",
         "tension": [0.5, 1.0], "music": "intense", **nxt(i), **e}
    d["title"] = (e["title"] + f" (D.B. Cooper Part {i})")[:100]
    json.dump(d, open(os.path.join(HERE, f"cooper-{i:02d}.json"), "w"), indent=1)
print(len(PARTS), "parts")
