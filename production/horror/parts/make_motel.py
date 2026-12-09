#!/usr/bin/env python3
"""Room 9 (Midnight Archives): 15 STANDALONE night-shift stories at the Lowmoor Motor Lodge, one a night 18 Dec - 1 Jan.
Each episode is a complete scare with its own twist (owner's choice after the 9 Dec channel review). Writes motel-NN.json."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
M = lambda cam, **k: {"set": "motel", "cam": cam, **k}      # exterior: neon sign, walkway, lot
D = lambda cam, **k: {"set": "desk", "cam": cam, **k}       # reception: bell, ledger, rotary phone, clock, key board
R = lambda cam, **k: {"set": "room", "cam": cam, **k}       # a motel room
P = lambda photo, **k: {"set": "photo", "cam": "photo", "photo": photo, **k}
PH = lambda **k: {"set": "phone", "cam": "phone", **k}
B = lambda cam, **k: {"set": "bedroom", "cam": cam, **k}

def L(say, shot, hot=(), sfx=(), flash=(), shake=(), cuts=None, pause=None):
    d = {"say": say, "shot": shot, "hot": list(hot), "sfx": [dict(type=t, at=a) for t, a in sfx], "flash": list(flash), "shake": list(shake)}
    if cuts: d["cuts"] = [{"at": a, "shot": s} for a, s in cuts]
    if pause is not None: d["pause"] = pause
    return d

END = dict(endcard="NIGHT SHIFT\nTOMORROW", endsub="Follow for the next night at the Lowmoor", endsay="Follow for tomorrow night's shift.")
EPS = [
 dict(title="A Guest Checked Into the Room That's Been Boarded Up Since 1987", hook="Rule one at the Lowmoor Motor Lodge: never rent Room 9. At 3:07 a.m. someone asked for it anyway.",
  lines=[
   L("Rule one at the Lowmoor Motor Lodge. Never rent Room Nine.", M("sign"), ["NINE"], [("boom", 0.1)]),
   L("I was nineteen, working the night shift, when the bell on the desk rang at three oh seven in the morning.", D("bell", clock="3:07"), ["BELL"], [("bell", 0.55)]),
   L("A man in a soaking wet coat. Hat pulled low. He wanted Room Nine.", D("guest", guest=True), ["NINE"], [("drip", 0.0)]),
   L("I told him it was closed. It's been boarded up since nineteen eighty-seven.", D("guest", guest=True), ["BOARDED"]),
   L("He didn't argue. He just slid a key across the counter.", P("key9", flat=True), ["KEY"], [("slide", 0.3)]),
   L("A brass key. Room Nine. The only copy, the one locked in the office safe.", D("safe"), ["SAFE"]),
   L("I looked down at it for one second. When I looked up, he was gone.", D("guest", guest=False), ["GONE"], [("stinger", 0.75)], shake=[0.75]),
   L("Wet footprints led out the door. Across the lot. Straight to Room Nine.", M("walkway", prints=True), ["NINE"]),
   L("Behind me, the safe door was hanging open.", D("safe", open=True), ["OPEN"], [("creak", 0.1)]),
   L("And in the ledger, in that same wet ink, he'd signed one line. I never left.", P("ledger", flat=True, ledger="I never left."), ["LEFT"], [("stinger", 0.55)], shake=[0.55], pause=0.7),
  ]),
 dict(title="The Phone Rang From Room 9. There's No Phone Line in Room 9.", hook="The desk phone lit up: Room 9. There is no phone line in Room 9.",
  lines=[
   L("At two in the morning the desk phone lit up. Room Nine.", D("phone", phoneLight=True), ["NINE"], [("ring", 0.2)]),
   L("There's no phone in Room Nine. There isn't even a line. I checked the wiring myself.", D("phone", phoneLight=True), ["LINE"]),
   L("I picked up anyway. Static. Then a voice, calm and slow.", D("phoneClose", phoneLight=True), ["VOICE"], [("static", 0.1)]),
   L("You're holding the phone in your left hand, it said. You're standing next to the key board.", D("keys"), ["LEFT"]),
   L("I was.", D("phoneClose"), [], pause=0.6),
   L("Now you're looking at the window, it said. Don't.", D("window"), ["DON'T"]),
   L("In the reflection, right behind my shoulder, someone was standing in a wet coat.", D("window", reflection=True), ["BEHIND"], [("stinger", 0.4)], shake=[0.4]),
   L("I spun around. Nobody. Just the office, and the buzzing sign.", D("wide"), ["NOBODY"]),
   L("I lifted the phone to hang up and the cord swung loose.", D("phoneClose", cut=True), ["CORD"]),
   L("It had been cut. Clean through. Long before the phone rang.", P("cord", flat=True), ["CUT"], [("stinger", 0.3)], shake=[0.3], pause=0.7),
  ]),
 dict(title="The Same Man Checked In Twice. One of Them Wasn't Him.", hook="A man checked into Room 4 at midnight. At 3:07 he checked in again, soaking wet, begging me not to let him in.",
  lines=[
   L("At midnight a man checked into Room Four. Grey suit, briefcase, tired eyes.", D("guest", guest=True, coat="suit"), ["FOUR"], [("bell", 0.05)]),
   L("At three oh seven, the bell rang again. Same man. Same suit. Soaked to the skin.", D("guest", guest=True), ["SAME"], [("bell", 0.15), ("drip", 0.3)]),
   L("He grabbed my arm. Whatever's in Room Four, he said, don't let it out.", D("guest", guest=True, close=True), ["DON'T"]),
   L("I called Room Four. Someone picked up on the first ring.", D("phoneClose"), ["FOUR"], [("ring", 0.05)]),
   L("It was his voice. Is he there, it whispered. Whatever you do, don't let him back in.", D("phoneClose"), ["HIM"]),
   L("I looked up. The wet man was gone. The office door was still locked.", D("wide"), ["GONE"], [("stinger", 0.4)], shake=[0.4]),
   L("In the morning Room Four was empty. Bed made. Two dents in the pillow.", R("bed"), ["TWO"]),
   L("The ledger had his signature twice. Same name. Same pen.", P("ledger", flat=True, ledger="H. Calder   H. Calder"), ["TWICE"]),
   L("Except the second one was written backwards. Like it was signed from the other side of the page.", P("ledger", flat=True, ledger="H. Calder   rebla C .H", mirror=True), ["BACKWARDS"], [("stinger", 0.5)], shake=[0.5], pause=0.7),
  ]),
 dict(title="Something Knocked Back From Inside the Motel Ice Machine", hook="Room 6 complained that the ice machine was knocking. So I knocked back.",
  lines=[
   L("Room Six called at one a.m. The ice machine outside their door was knocking.", M("ice"), ["KNOCKING"], [("knock", 0.6)]),
   L("I went out with a flashlight. The fog was so thick the neon sign looked red all the way through.", M("walkway"), ["FOG"]),
   L("Knock. Knock knock. Coming from inside the machine.", M("iceClose"), ["INSIDE"], [("knock", 0.0), ("knock", 0.3)]),
   L("I don't know why, but I knocked back. Twice.", M("iceClose"), ["TWICE"], [("knock", 0.5), ("knock", 0.65)]),
   L("It answered. Twice. Then it stopped.", M("iceClose"), [], [("knock", 0.25), ("knock", 0.4)]),
   L("And a voice from inside the ice said my name.", M("iceClose"), ["NAME"], [("stinger", 0.6)], shake=[0.6]),
   L("I ran back to the office and told Mrs Odell in the morning. She went very quiet.", D("wide", day=True), ["QUIET"]),
   L("That machine's been unplugged since nineteen eighty-seven, she said. We never got rid of it.", M("iceClose", unplugged=True), ["UNPLUGGED"]),
   L("I went to look. The plug was lying in the dirt. And the ice inside was fresh.", M("iceOpen", unplugged=True), ["FRESH"], [("stinger", 0.55)], shake=[0.55], pause=0.7),
  ]),
 dict(title="A Car Sat in the Motel Lot All Night. The Engine Was Running. Nobody Was Inside.", hook="Every night at 3:07 a car pulls into the lot, engine running, headlights on. Nobody ever gets out.",
  lines=[
   L("Every night at three oh seven, a car pulls into the lot. Engine running. Headlights on.", M("lot", car=True), ["CAR"], [("engine", 0.0)]),
   L("Nobody gets out. Nobody checks in. At dawn it's gone.", M("lot", car=True), ["NOBODY"]),
   L("On the fifth night I walked out to it.", M("lotWalk", car=True), ["FIFTH"], [("steps", 0.1)]),
   L("The windows were fogged from the inside. Like someone had been breathing in there for hours.", M("carClose", car=True), ["BREATHING"]),
   L("The driver's door was unlocked. The seat was empty. Still warm.", M("carClose", car=True), ["WARM"], [("creak", 0.05)]),
   L("On the dashboard, a motel key. Room Nine.", P("key9", flat=True), ["NINE"]),
   L("And a driver's license. My name. My face. Only older. Sixty, maybe.", P("license", flat=True), ["MY"], [("stinger", 0.3)], shake=[0.3]),
   L("The expiry date was a year I won't even be alive to see.", P("license", flat=True), ["EXPIRY"]),
   L("I haven't parked my car in that spot since. Some nights it's still there. Waiting.", M("lot", car=True), ["WAITING"], pause=0.7),
  ]),
 dict(title="The Security Camera Showed Me Walking to Room 9. I Was Sitting at the Desk.", hook="Camera three showed me get up from the desk and walk to Room 9. I was still sitting at the desk.",
  lines=[
   L("The office has one security monitor. Four little black and white squares.", D("monitor", cctv="desk"), ["MONITOR"], [("hum", 0.0)]),
   L("Camera three points at the front desk. At me.", D("monitor", cctv="desk"), ["ME"]),
   L("At three oh seven, the me on the screen stood up.", D("monitorClose", cctv="stand"), ["STOOD"], [("stinger", 0.4)]),
   L("I didn't. I was frozen in my chair.", D("desk"), ["FROZEN"]),
   L("On the screen, I walked out of the office. Across the lot. Up to Room Nine.", D("monitorClose", cctv="walk"), ["NINE"]),
   L("He tried the door. It opened for him.", D("monitorClose", cctv="door"), ["OPENED"], [("creak", 0.3)]),
   L("Then, right before he went inside, he turned around.", D("monitorClose", cctv="turn"), ["TURNED"]),
   L("He looked straight up into camera four. And he waved.", D("monitorClose", cctv="wave"), ["WAVED"], [("stinger", 0.6)], shake=[0.6]),
   L("Camera four doesn't point at Room Nine. Camera four points at me.", D("monitor", cctv="desk"), ["ME"], pause=0.7),
  ]),
 dict(title="Housekeeping Kept Folding Towels Into Shapes. Last Night It Was Me.", hook="Every morning there's a housekeeping cart outside Room 9. We don't have housekeeping on the night shift.",
  lines=[
   L("Every morning there's a housekeeping cart outside Room Nine.", M("cart", cart=True), ["NINE"]),
   L("We don't have housekeeping at night. We don't even have housekeeping on weekends.", M("cart", cart=True), ["HOUSEKEEPING"]),
   L("And on top of the cart, a towel. Folded into a shape.", P("towel", flat=True, towel="swan"), ["SHAPE"]),
   L("Monday it was a swan. Tuesday, a little boat.", P("towel", flat=True, towel="boat"), ["BOAT"]),
   L("Wednesday it was a box. Long and narrow, with a lid.", P("towel", flat=True, towel="coffin"), ["LID"], [("boom", 0.6)]),
   L("Thursday it was a little person, lying very still inside the box.", P("towel", flat=True, towel="coffin2"), ["STILL"]),
   L("Last night I stayed up to catch whoever was doing it. I watched the cart until sunrise.", D("window", day=True), ["WATCHED"]),
   L("Nobody came. But when I looked down, there was a towel on the counter in front of me.", D("counterTowel"), ["COUNTER"], [("stinger", 0.6)], shake=[0.6]),
   L("Folded into a little man. Wearing a name badge. Mine.", P("towel", flat=True, towel="badge"), ["MINE"], pause=0.7),
  ]),
 dict(title="The Guest Asked for a 3:07 a.m. Wake-Up Call. A Child Answered.", hook="Room 6 asked for a wake-up call at 3:07 a.m. When I called, a child picked up.",
  lines=[
   L("A woman in Room Six asked for a wake-up call. Three oh seven in the morning, exactly.", D("guest", guest=True, coat="woman"), ["THREE"]),
   L("At three oh seven, I dialled Room Six.", D("phoneClose"), ["SIX"], [("dial", 0.2)]),
   L("A little girl answered. Mommy won't wake up, she said. She's been sleeping a really long time.", D("phoneClose"), ["WON'T"]),
   L("I grabbed the master key and ran.", M("walkway"), ["RAN"], [("run", 0.0)]),
   L("Room Six was dark. The bed was made. The air smelled like nobody had breathed it in years.", R("dark"), ["YEARS"]),
   L("No woman. No girl. No luggage.", R("dark"), ["NO"]),
   L("Back at the desk, I checked the ledger. Room Six. Checked in tonight.", P("ledger", flat=True, ledger="Room 6 · M. Avery + 1"), ["TONIGHT"]),
   L("I turned back a page. Same name. Same room. Checked in, December nineteen eighty-seven.", P("ledger", flat=True, ledger="Dec 1987 · Room 6 · M. Avery + 1", old=True), ["1987"], [("stinger", 0.5)], shake=[0.5]),
   L("Next to it, someone had written: never checked out.", P("ledger", flat=True, ledger="never checked out", old=True), ["NEVER"], pause=0.7),
  ]),
 dict(title="Everything in the Motel's Lost and Found Belonged to Me", hook="The Lowmoor keeps a lost and found box. Everything in it is mine.",
  lines=[
   L("The Lowmoor keeps a lost and found box under the desk. Twenty years of forgotten things.", D("box"), ["LOST"]),
   L("I opened it on a slow night. On top was a toy car. Red, with one wheel missing.", P("toycar", flat=True), ["RED"]),
   L("I had that exact car when I was six. I lost it on a road trip.", P("toycar", flat=True), ["SIX"]),
   L("Under it, my first phone. The cracked one. My school ID. A birthday card from my grandmother.", P("lostfound", flat=True), ["MY"]),
   L("Everything I've ever lost was in that box.", D("box"), ["EVERYTHING"], [("boom", 0.6)]),
   L("At the very bottom was a jacket. Black, with a torn left pocket.", P("jacket", flat=True), ["JACKET"]),
   L("I was wearing that jacket. Right then. Torn pocket and all.", D("desk"), ["WEARING"], [("stinger", 0.4)], shake=[0.4]),
   L("I pulled the one from the box out. It was still warm.", P("jacket", flat=True), ["WARM"]),
   L("I don't know what I'm going to lose next. But I know where it'll end up.", D("box"), ["NEXT"], pause=0.7),
  ]),
 dict(title="Rule Two: Don't Look Up Until the Bell Rings Twice. It Only Rang Once.", hook="Rule two: when the bell rings at 3:07, don't look up until it rings again. Last night it only rang once.",
  lines=[
   L("Rule two at the Lowmoor. When the bell rings at three oh seven, don't look up until it rings again.", D("bell", clock="3:07"), ["DON'T"], [("bell", 0.6)]),
   L("Usually the second ring comes after a minute. Last night it didn't come.", D("counter"), ["DIDN'T"]),
   L("I kept my eyes on the ledger. Something was breathing on the other side of the counter.", D("counterLow"), ["BREATHING"], [("breath", 0.2)]),
   L("Slow. Wet. Patient.", D("counterLow"), ["PATIENT"]),
   L("Four o'clock. Five. My neck ached. I didn't look up.", D("clock", clock="5:12"), ["LOOK"]),
   L("At six, the sky started going grey. And the bell rang a second time.", D("bell", day=True), ["SECOND"], [("bell", 0.5)]),
   L("I looked up. Nobody there.", D("wide", day=True), ["NOBODY"]),
   L("But the wooden counter had two deep handprints pressed into it. Like someone had leaned there all night.", D("handprints", day=True), ["HANDPRINTS"], [("stinger", 0.4)], shake=[0.4]),
   L("Leaning in. Waiting for me to look.", D("handprints", day=True), ["WAITING"], pause=0.7),
  ]),
 dict(title="The Motel's Vacancy Sign Said No Vacancy. All 12 Rooms Were Empty.", hook="The Lowmoor's NO VACANCY sign has never lit up. Last night it did, and every room was empty.",
  lines=[
   L("The neon sign at the Lowmoor says Vacancy. The NO has never worked. Not once.", M("sign"), ["NO"], [("buzz", 0.0)]),
   L("Last night at three oh seven, it flickered on. No Vacancy.", M("sign", no=True), ["VACANCY"], [("buzz", 0.1), ("boom", 0.3)]),
   L("I checked the ledger. One guest. Room Two. That's it.", P("ledger", flat=True, ledger="Room 2 · P. Shaw"), ["ONE"]),
   L("But outside, every room light was on. All twelve.", M("allLit", allLit=True), ["TWELVE"]),
   L("I walked the row with my flashlight. Every curtain had a shadow behind it.", M("walkway", allLit=True, silhouettes=True), ["SHADOW"], [("steps", 0.1)]),
   L("Standing perfectly still. Facing the window. Facing me.", M("curtain", allLit=True, silhouettes=True), ["FACING"], [("stinger", 0.5)], shake=[0.5]),
   L("All except Room Nine. Room Nine was dark.", M("room9", allLit=True), ["DARK"]),
   L("Its window was the only one where the curtain was open.", M("room9", allLit=True, open9=True), ["OPEN"]),
   L("Like whoever lives there was out. Looking for a room.", M("sign", no=True), ["ROOM"], pause=0.7),
  ]),
 dict(title="Wet Footprints Came Out of the Motel's Empty Swimming Pool", hook="The Lowmoor's pool has been empty for years. Last night I heard someone swimming in it.",
  lines=[
   L("The Lowmoor's swimming pool has been drained for years. Dead leaves. A cracked blue floor.", M("pool"), ["DRAINED"]),
   L("At three oh seven, I heard splashing. Someone swimming laps.", M("pool"), ["SWIMMING"], [("splash", 0.4)]),
   L("I walked out with the flashlight. The pool was still empty.", M("poolLook"), ["EMPTY"], [("steps", 0.0)]),
   L("But the splashing didn't stop. Stroke. Stroke. Turn at the wall.", M("poolLook"), ["STROKE"], [("splash", 0.2), ("splash", 0.6)]),
   L("Then it stopped. And I heard someone climb the ladder.", M("ladder"), ["LADDER"], [("drip", 0.3)]),
   L("Wet footprints appeared on the dry concrete. One. Then another. Coming toward me.", M("prints", prints=True), ["TOWARD"], [("stinger", 0.6)], shake=[0.6]),
   L("I ran back into the office and locked the door.", D("door"), ["LOCKED"], [("slam", 0.5)]),
   L("The footprints stopped outside. Right at the glass.", D("doorPrints", prints=True), ["GLASS"]),
   L("In the morning they were still there. Pointing in. None of them pointing away.", M("prints", prints=True, day=True), ["AWAY"], pause=0.7),
  ]),
 dict(title="The Last Night Clerk Left a Note in the Desk Drawer", hook="In the desk drawer, I found the last night clerk's notebook. The last line was written to me.",
  lines=[
   L("In the back of the desk drawer, I found a notebook. The last night clerk's.", D("drawer"), ["NOTEBOOK"]),
   L("Most of it was boring. Guests. Weather. Then the handwriting changed.", P("notebook", flat=True, page=1), ["CHANGED"]),
   L("Three oh seven again. It knows my name now. It's practising my signature.", P("notebook", flat=True, page=2), ["SIGNATURE"]),
   L("The last page just said: if you're reading this, look at the clock.", P("notebook", flat=True, page=3), ["CLOCK"]),
   L("I looked up at the wall clock. Three oh seven.", D("clock", clock="3:07"), ["THREE"], [("boom", 0.4)]),
   L("The second hand stopped. Dead still.", D("clockClose", clock="3:07"), ["STOPPED"]),
   L("And somewhere behind me, very close, I heard ticking.", D("desk"), ["TICKING"], [("tick", 0.2)]),
   L("Like someone was standing there, holding a watch up to my ear.", D("desk"), ["EAR"], [("stinger", 0.4), ("tick", 0.6)], shake=[0.4], pause=0.7),
  ]),
 dict(title="I Finally Looked Inside Room 9", hook="There's a gap in the boards over Room 9's window. One night, I looked through it.",
  lines=[
   L("There's a gap in the plywood over Room Nine's window. About two fingers wide.", M("gap"), ["GAP"]),
   L("I told myself I'd never look through it. On my last week, I did.", M("gapClose"), ["LOOK"], [("steps", 0.0)]),
   L("A made bed. A rotary phone. A calendar on the wall, stuck on December nineteen eighty-seven.", R("room9"), ["1987"]),
   L("And a mirror, facing the window. Facing me.", R("mirror"), ["MIRROR"]),
   L("I could see my eye in it. My flashlight. My face.", R("mirror"), ["FACE"]),
   L("Then I noticed. In the mirror, I wasn't holding the flashlight.", R("mirror", reflectionKey=True), ["WASN'T"], [("stinger", 0.4)], shake=[0.4]),
   L("I was holding the brass key to Room Nine.", P("key9", flat=True), ["KEY"]),
   L("I looked down at my own hand. Flashlight.", R("mirror"), ["FLASHLIGHT"]),
   L("I looked back at the mirror. And my reflection was already unlocking the door.", R("mirror", reflectionKey=True), ["UNLOCKING"], [("creak", 0.5)], pause=0.7),
  ]),
 dict(title="Why I Quit the Night Shift at the Lowmoor Motor Lodge", hook="On my last night at the Lowmoor, I signed out of the ledger. Someone finished my signature.",
  lines=[
   L("My last night at the Lowmoor Motor Lodge. I had one job left. Sign out in the ledger.", D("desk"), ["LAST"]),
   L("I wrote my name. K. A. I.", P("ledger", flat=True, ledger="Kai"), ["NAME"], [("scratch", 0.3)]),
   L("At three oh seven, the bell rang. I didn't look up. It rang again. I still didn't look up.", D("bell", clock="3:07"), ["DIDN'T"], [("bell", 0.15), ("bell", 0.55)]),
   L("When I finally looked down, my signature had kept going. In that old, wet ink.", P("ledger", flat=True, ledger="Kai  see you at 3:07"), ["KEPT"], [("stinger", 0.4)]),
   L("See you at three oh seven.", P("ledger", flat=True, ledger="Kai  see you at 3:07"), ["SEE"]),
   L("I left the keys on the counter and drove. I didn't stop until the sun came up.", M("drive"), ["DROVE"], [("engine", 0.0)]),
   L("In the rear-view mirror, the sign flickered. And for the first time, all of it lit up. No Vacancy.", M("sign", no=True), ["NO"], [("buzz", 0.2)]),
   L("And in Room Nine, a light came on.", M("room9", lit9=True), ["NINE"], [("boom", 0.2)]),
   L("Somebody took my shift. If you ever stop at the Lowmoor, don't rent Room Nine.", M("sign"), ["NINE"], pause=0.9),
  ], final=True, endcard="ROOM 9", endsub="Thanks for staying the night. Follow for the next story.", endsay="Don't rent Room Nine."),
]

for i, e in enumerate(EPS, 1):
    d = {"part": i, "voice": "am_fenrir", "series": "ROOM 9", "badge": f"NIGHT {i}", "tension": [0.4, 1.0], **END, **e}
    d["title"] = e["title"][:100]
    json.dump(d, open(os.path.join(HERE, f"motel-{i:02d}.json"), "w"), indent=1)
print(len(EPS), "episodes")
