#!/usr/bin/env python3
"""Source of the Farmhouse part files (parts 11-15). Run to (re)write part-NN.json."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
E = lambda cam, **k: {"set": "exterior", "cam": cam, **k}
K = lambda cam, **k: {"set": "kitchen", "cam": cam, **k}
C = lambda cam="walk", **k: {"set": "corridor", "cam": cam, **k}
D = lambda cam, **k: {"set": "darkroom", "cam": cam, **k}
P = lambda photo, **k: {"set": "photo", "cam": "photo", "photo": photo, **k}
PH = lambda **k: {"set": "phone", "cam": "phone", "bars": 0, **k}
B = lambda cam, **k: {"set": "bedroom", "cam": cam, **k}
W = lambda cam, **k: {"set": "wall", "cam": cam, "day": True, **k}

def L(say, shot, hot=(), sfx=(), flash=(), shake=(), cuts=None, pause=None):
    d = {"say": say, "shot": shot, "hot": list(hot), "sfx": [dict(type=t, at=a) for t, a in sfx], "flash": list(flash), "shake": list(shake)}
    if cuts: d["cuts"] = [{"at": a, "shot": s} for a, s in cuts]
    if pause is not None: d["pause"] = pause
    return d

PARTS = {
 11: dict(thumb=[0, 0.8], title="The Kitchen Light Came On After 18 Years (Abandoned Farmhouse Part 11)",
  hook="The kitchen light came on. In a house that had no power for eighteen years.",
  endcard="PART 12\nTOMORROW", endsay="Part twelve, tomorrow.", tension=[0.35, 0.9],
  lines=[
   L("The kitchen light came on. In a house that had no power for eighteen years.", E("houseFromYard", kitchenLight="turnOn"), ["LIGHT", "EIGHTEEN"], [("boom", 0.25)], shake=[0.25]),
   L("We watched it from the barn doorway, through the fog. Yellow. Warm. Like somebody was home.", E("barnDoor", kitchenLight="on", lights=2), ["HOME"]),
   L("Theo said no. We are not going back in there. We find the road.", E("wide", kitchenLight="on", lights=3), ["ROAD"]),
   L("So we ran. Past the barn, through the wet grass, flashlights bouncing, nobody looking back.", E("run", thick=True), ["RAN"], [("run", 0.05)]),
   L("The fog got thicker. Then the ground turned to gravel. The road. We'd found the road.", E("road", thick=True, camOverride={"from": [0, 1.5, 44], "to": [0.1, 1.5, 38], "look": [0, 0.6, 26]}), ["ROAD"], [("steps", 0.0)]),
   L("Mara laughed. That broken kind of laugh, when you think it's over.", E("road", thick=True, camOverride={"from": [0.3, 1.6, 34], "to": [0.2, 1.6, 30], "look": [0, 1.0, 14]}), ["OVER"]),
   L("Then my light hit wood. Steps. A porch.", E("porch", thick=True, lights=1), ["PORCH"], [("stinger", 0.45)], shake=[0.45]),
   L("We were at the front door of the farmhouse. We ran in a straight line, and it brought us back.", E("door", lights=3), ["BACK"]),
   L("The door was open now. Warm light. The smell of birthday candles.", E("door", lights=2, doorOpen="opening", camOverride={"from": [0, 1.62, 6.6], "to": [0, 1.62, 5.6], "look": [0, 1.7, 2]}), ["CANDLES"], [("creak", 0.1)]),
   L("And from inside, in my mom's voice, someone called. Wes, honey. Dinner.", C("slow", warmEnd=True), ["WES", "DINNER"], [("stinger", 0.62)], shake=[0.62], pause=0.6),
  ]),
 12: dict(thumb=[5, 0.5], title="My Mom's Voice Called Me From Inside (Abandoned Farmhouse Part 12)",
  hook="My mom's voice called me from inside a house she has never been in.",
  endcard="PART 13\nTOMORROW", endsay="Part thirteen, tomorrow.", tension=[0.4, 0.95],
  lines=[
   L("My mom's voice called me from inside a house she has never been in.", E("door", doorOpen=True, lights=3), ["MOM'S", "NEVER"], [("boom", 0.05)]),
   L("Wes, honey. Dinner. Exactly how she says it. Every night of my life.", C("slow", warmEnd=True), ["DINNER"]),
   L("Theo grabbed my jacket with his good hand. Don't. It's using her. It learned her from the photos.", E("porch", doorOpen=True, lights=3, camOverride={"from": [0.6, 1.6, 7.4], "to": [0.9, 1.6, 8.6], "look": [0, 1.7, 4]}), ["USING", "HER"], [("whoosh", 0.3)]),
   L("Every picture, it knows you better. And it had a picture of my mom.", D("chalk", torches=1), ["BETTER", "MOM"]),
   L("Juny pointed her light at the kitchen window. The table was set. Five plates now.", E("kitchenWin", kitchenLight="on", lights=1), ["FIVE"], cuts=[(0.5, K("plates", plates=5, old=0))]),
   L("And there were people sitting at it. Four of them. Backs to us. Perfectly still.", K("backs", old=4, plates=5), ["FOUR", "STILL"], [("heartbeat", 0.1)]),
   L("Two boys, two girls. Their clothes were old. Like from eighteen years ago.", K("table", old=4, plates=5), ["OLD"]),
   L("The kids from the album. The ones who let it finish.", P("porch", caption="we let it finish"), ["FINISH"], [("stinger", 0.7)], shake=[0.7]),
   L("Then Theo's phone buzzed. One new photo.", PH(header="1 New Photo", photo="table", develop=0.12), ["BUZZED"], [("buzz", 0.15)]),
   L("That kitchen table, and four more people sitting at it. Us. Smiling. And the picture was still developing.", PH(header="1 New Photo", photo="table", develop="run", devFrom=0.15, devTo=0.6), ["US", "DEVELOPING"], [("stinger", 0.42)], shake=[0.42], pause=0.6),
  ]),
 13: dict(thumb=[9, 0.8], title="The Photo of Us Was Still Developing (Abandoned Farmhouse Part 13)",
  hook="The photo of us at that table was only half there. And every second, it got clearer.",
  endcard="PART 14\nTOMORROW", endsay="Part fourteen, tomorrow.", tension=[0.45, 1.0],
  lines=[
   L("The photo of us at that table was only half there. And every second, it got clearer.", P("table", develop="run", devFrom=0.35, devTo=0.62), ["HALF", "CLEARER"], [("boom", 0.02)]),
   L("First the plates. Then our jackets. Then our hands on the table, like we'd been sitting there for years.", K("plates", plates=4, old=0), ["YEARS"]),
   L("Mara whispered, my feet are cold. Like I'm not wearing shoes.", E("porch", doorOpen=True, lights=3, camOverride={"from": [0.5, 1.3, 8.4], "to": [0.4, 1.0, 8.0], "look": [0, 0.3, 6.5]}), ["COLD", "SHOES"]),
   L("In the photo, she wasn't.", PH(header="1 New Photo", photo="table", develop=0.78), ["WASN'T"], [("stinger", 0.15)], shake=[0.15], pause=0.5),
   L("Rule three. If a picture shows you home, you are home. When it finished, we'd be at that table. Forever.", D("chalk", torches=1), ["HOME", "FOREVER"]),
   L("Then Juny said the thing that saved us. Photos only develop in the dark.", D("wide", torches=0), ["DARK"]),
   L("The barn. The darkroom. That red light. That's where it finishes them.", E("barnFront", barnRed=True, lights=2), ["RED"]),
   L("And undeveloped pictures die in the light, Theo said. We just need light.", E("wide", kitchenLight="on", lights=3), ["LIGHT"]),
   L("So we ran for the barn. Four flashlights. Every one on full.", E("barnApproach", lights=3, barnRed=True), ["FULL"], [("run", 0.0)]),
   L("We were three steps away when the barn doors slammed shut. From the inside. And through the cracks, everything glowed red.", E("barnFront", lights=3, barnDoors="slam", slamAt=0.33, barnRed="afterSlam"), ["SLAMMED", "RED"], [("slam", 0.33)], shake=[0.33], pause=0.6),
  ]),
 14: dict(thumb=[3, 0.5], title="My Best Friend Was Inside the Photograph (Abandoned Farmhouse Part 14)",
  hook="We forced the barn doors open. And there were only three flashlights.",
  endcard="PART 15\nTOMORROW", endsub="The final part", endsay="Part fifteen, the final part, tomorrow.", tension=[0.5, 1.0],
  lines=[
   L("We forced the barn doors open. And there were only three flashlights.", D("enter", torches=3, theoPrint=False), ["THREE"], [("creak", 0.0), ("boom", 0.6)]),
   L("Theo was gone. One second he was right beside me. Then a flash. Then nothing.", D("wide", torches=3, theoPrint=False), ["GONE", "FLASH"], [("stinger", 0.72)], flash=[0.7]),
   L("Mara found him first. On the string. A fresh print, still wet.", D("theo", torches=2, theoDev=0.75), ["PRINT"]),
   L("Theo at the kitchen table. His cast on his wrist. And his hand pressed flat against the inside of the photo.", P("theo", develop=0.85), ["HAND", "INSIDE"], [("stinger", 0.6), ("heartbeat", 0.0)], shake=[0.6]),
   L("Juny ripped the black cloth off the windows. No moon. Just fog.", D("wide", torches=3), ["FOG"], [("whoosh", 0.05)]),
   L("So we made our own daylight. Three flashlights, three phone flashes, pointed at every string.", D("strings", torches=3), ["DAYLIGHT"], flash=[0.55, 0.68, 0.8]),
   L("And the photos started dying. Our faces bleaching out, going white, one after another. Hundreds of them.", D("strings", torches=3, bleach="run", exposure=1.15), ["WHITE"]),
   L("Every one except Theo's. His just stopped. Half finished.", D("theo", torches=2, bleach="done", theoDev=0.5), ["STOPPED"], [("boom", 0.35)]),
   L("Then from across the yard, Theo's voice, from the kitchen. Wes. Please. It's almost done with me.", E("houseFromYard", kitchenLight="on", lights=2), ["WES", "PLEASE"], [("stinger", 0.55)], shake=[0.55]),
   L("I told the girls to keep the lights on the photos. And I walked back into that house alone.", C("walk", warmEnd=True), ["ALONE"], [("steps", 0.35)], pause=0.6),
  ]),
 15: dict(thumb=[0, 0.5], title="This Is How We Got Out (Abandoned Farmhouse Part 15, Final)",
  hook="The camera was pointed at the only empty chair. Mine. The final part of The Abandoned Farmhouse.",
  endcard="THE END", endsub="Thanks for listening. Follow for the next story.", endsay="The end.", final=True, tension=[0.6, 0.2],
  lines=[
   L("The camera was on the kitchen table. Pointed at the only empty chair. Mine.", K("emptyChair", camera=True, old=4, theo=True, plates=6), ["MINE"], [("boom", 0.85)], shake=[0.85]),
   L("Theo sat across from it, frozen. Around him, the four kids from the album. Faces dark, wherever I pointed my light.", K("table", camera=True, old=4, theo=True, plates=6, torch=True), ["DARK"], cuts=[(0.5, K("theo", camera=True, old=4, theo=True, plates=6, torch=True))]),
   L("The camera clicked. Whirred. Waiting for me to sit down.", K("camera", camera=True, old=4, theo=True, plates=6), ["SIT"], [("camera", 0.03)]),
   L("I didn't sit. I held up Theo's phone. Forty photos it took of us. Each of us asleep in our own beds.", PH(header="40 Photos", photo="bed", develop=1, grid=True), ["BEDS"]),
   L("Rule three. If a picture shows you home, you are home.", PH(header="Theo", photo="bed", develop=1), ["HOME"], [("heartbeat", 0.0)]),
   L("I held Theo's photo right in front of his eyes. Then I turned the camera around, at the house, and pressed the button.", K("theo", camera=True, old=4, theo=True, plates=6, torch=True), ["BUTTON"], [("flash", 0.95)], cuts=[(0.55, K("camera", camera=True, old=4, theo=True, plates=6, camOverride={"from": [-1.3, 1.1, 0.6], "to": [-1.0, 1.05, 0.4], "look": [-0.4, 0.95, 0]}))], pause=0.15),
   L("The flash didn't stop. White, everywhere. Like the whole house was a photo left out in the sun.", K("table", camera=True, old=4, theo=True, plates=6, whiteout=True), ["WHITE"], [("stinger", 0.0)], shake=[0.0]),
   L("I woke up in my bed. Door closed. Three texts, same minute. Theo. Mara. Juny. We were all home.", B("wake", fadeIn="white"), ["HOME"], cuts=[(0.4, PH(header="", screen="text", bars=3, msgs=["Theo|you home??", "Mara|im in my bed. how", "Juny|we're home"], msgAt=[0.1, 0.35, 0.6]))]),
   L("We went back in daylight. The photo wall was empty, except one frame. The four kids from eighteen years ago, by the road. Smiling. Going home.", E("daylight", day=True, lights=0), ["HOME"], cuts=[(0.22, W("wall")), (0.5, P("road", day=True))]),
   L("I still close my bedroom door every night. Always.", B("door"), ["ALWAYS"], pause=0.9),
  ]),
}

for n, p in PARTS.items():
    d = {"part": n, "voice": "am_fenrir", **p}
    json.dump(d, open(os.path.join(HERE, f"part-{n}.json"), "w"), indent=1)
print("ok")
