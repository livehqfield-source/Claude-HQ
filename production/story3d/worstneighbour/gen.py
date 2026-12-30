# Generates ep02..ep12 for The Worst Neighbour Ever. Sam narrates (default voice).
import json, os
D = os.path.dirname(os.path.abspath(__file__))
def c(i, pose, x, z, rot=0, **o): return [i, pose, x, z, rot] + ([o] if o else [])
def B(say, cam="wide", cast=None, **k):
    b = {"cam": cam, "say": say}
    if cast is not None: b["cast"] = cast
    for kk, v in k.items():
        if kk == "set_": b["set"] = v
        else: b[kk] = v
    return b
def title(n, fin=False): return {"type": "title", "text": "THE WORST NEIGHBOUR EVER", "sub": f"EPISODE {n}" + (" · FINALE" if fin else "")}
def card(kicker, t, lines, color=None, at=0.6, paper=False):
    p = {"type": "card", "at": at, "kicker": kicker, "title": t, "lines": lines}
    if color: p["color"] = color
    if paper: p["paper"] = True
    return p
NUM = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"]
def end(n, who="jenkins", pose="laugh"):
    return {"set": "lane", "time": "day", "cam": "end", "crowd": 0, "cast": [[who, pose, 0, 0, 0]], "say": f"Follow for episode {NUM[n]}, tomorrow.", "panel": {"type": "end", "next": n}}
S, J = (-1.6, 1.4), (1.4, 1.4)
def sam(p, rot="jenkins", x=S[0], z=S[1], **o): return c("sam", p, x, z, rot, **o)
def jen(p, rot="sam", x=J[0], z=J[1], **o): return c("jenkins", p, x, z, rot, **o)
EP = {}

EP[2] = ("My Neighbour's Garden Gnomes Are MOVING On Their Own (Ep 2)",
 "Every morning, Mr Jenkins's garden gnomes are a little bit closer to Sam's window. Episode 2 of The Worst Neighbour Ever.", [
 B("Day one. One gnome. On my lawn. Staring at my window.", "push:sam", [sam("shock", 20, -2.6, 0.6)], set_="lane", time="day", props=[["gnome", -2.0, 2.0, -15]], panel=title(2), sfx=[["sting", 0.5]]),
 B("Day two. *Three* gnomes. On my porch.", "side", [sam("scared", 30, -4.6, 1.2)], props=[["gnomes:3", -6.4, -0.6, 0]], sfx=[["boing", 1.4]]),
 B("Day three. *Seven*. And they'd brought *friends*.", "wide", [sam("shock", 160, -4.2, 2.0)], props=[["gnomes:7", -5.4, -0.2, 0], ["gnome:#7a5cff", -3.0, 0.6, 30]], sfx=[["sting", 0.8]]),
 B("Mr Jenkins! Your gnomes keep coming into my yard!", "over:jenkins>sam", [sam("point"), jen("idle")]),
 B("Gnomes wander, lad. Like cats. Very *curious* little fellows.", "close:jenkins", [jen("proud"), sam("idle")], by="jenkins", lower=["MR JENKINS", "GNOME OWNER (ALLEGEDLY)"]),
 B("They're made of *concrete*. They don't wander.", "close:sam", [sam("facepalm"), jen("proud")]),
 B("So that night, I set up a camera.", "push:sam", [c("sam", "phone", 0.4, -0.6, 0)], set_="bedroom", time="night"),
 B("Two a.m. Nothing. Three a.m. Nothing. Three thirty-three...", "wide", [c("sam", "sit", 0.4, -0.6, 0)], fx=[["flash", 2.6]], sfx=[["alarm", 2.6]], panel=card("CAMERA 1 · LIVE", "03:33:00", ["SIGNAL LOST"], color="#e62e3d", at=0.4)),
 B("...the camera went *dead*. And the gnomes were *gone*.", "side", [sam("shock", 180, -1.6, 2.6)], set_="lane", time="dawn", sfx=[["sting", 1.0]]),
 B("Ah! Morning, lad! Lost something?", "over:sam>jenkins", [sam("shock", "jenkins", -0.9, 2.2), jen("happy", x=1.0, z=2.2)], by="jenkins", sfx=[["boing", 0.1]]),
 B("Your gnomes. Where are they?", "close:sam", [sam("point", x=-0.9, z=2.2), jen("idle", x=1.0, z=2.2)]),
 B("Those aren't *my* gnomes. Mine are in the garage. Charging.", "close:jenkins", [jen("think", x=1.0, z=2.2), sam("idle", x=-0.9, z=2.2)], by="jenkins"),
 B("...Charging?", "push:sam", [sam("shock", x=-0.9, z=2.2), jen("idle", x=1.0, z=2.2)], sfx=[["scratch", 0.3]]),
 B("Then his garage door opened. Just a crack. And something inside... *beeped*.", "side", [sam("sneak", 90, 4.6, 2.6)], fx=[["glowat", 0.8, "7.5,0.3,-2.3", "#ff3030", 3.0]], sfx=[["alarm", 1.2]]),
 B("That night I locked every door. Every window.", "push:sam", [c("sam", "scared", 0.4, -0.6, 0)], set_="bedroom", time="night"),
 B("And I woke up with a gnome. In my *bed*.", "side", [c("sam", "shock", -0.6, 0.0, 30)], props=[["gnome", 0.6, 0.2, -30]], sfx=[["sting", 0.6], ["sadtrombone", 2.0]]),
 end(3)])

EP[3] = ("Someone Mowed A MESSAGE Into My Lawn Overnight (Ep 3)",
 "Sam wakes up to find his lawn mowed into a giant message. Then the street's strictest neighbour arrives. Episode 3 of The Worst Neighbour Ever.", [
 B("I woke up, opened my curtains... and someone had mowed a *message* into my lawn.", "drone:16", [sam("shock", 0, -5.2, 2.8)], set_="lane", time="day", props=[["lawntext", -5.2, 0.6, 0]], panel=title(3), sfx=[["sting", 1.2]]),
 B("HI NEIGHBOUR. With a *smiley face*.", "crane:sam", [sam("facepalm", 0, -5.2, 3.0)], props=[["lawntext", -5.2, 0.6, 0]]),
 B("Excuse me! Is this *your* lawn?", "over:sam>pearl", [sam("shock", "pearl", -3.4, 2.6), c("pearl", "hipshands", -1.6, 3.6, "sam")], props=[["lawntext", -5.2, 0.6, 0]], by="pearl", lower=["MRS PEARL", "STREET COMMITTEE"]),
 B("Lawn *messages* are a violation. Section twelve. That's a *fine*.", "close:pearl", [c("pearl", "point", -1.6, 3.6, "sam"), sam("idle", "pearl", -3.4, 2.6)], by="pearl", panel=card("MAPLE LANE STREET COMMITTEE", "FINE: R500", ["VIOLATION: LAWN MESSAGE", "SECTION 12, PARAGRAPH 4"], color="#c0396b", at=1.2)),
 B("Then I heard it. A *lawnmower*. Doing sixty.", "side", [sam("shock", 90, -2.6, 1.4)], sfx=[["whoosh", 0.4], ["siren", 1.6]]),
 B("Morning! Like it? The Laser Mower Three Thousand!", "low:jenkins", [jen("heropose", "sam", 1.6, 1.8), sam("shock", "jenkins", -1.6, 1.4)], by="jenkins", fx=[["zap", 1.4, "jenkins>-2.2,0.4,0.6", "#ff3b2a", 1.0]], sfx=[["laser", 1.4]]),
 B("Cuts grass at the speed of light!", "wide", [jen("zapcast", "sam", 1.6, 1.8), sam("cower", "jenkins")], by="jenkins", fx=[["beam", 0.3, "jenkins>-3.0,0.4,-2.2", "#ff3b2a", 1.4], ["shake", 0.8]], sfx=[["laser", 0.3], ["impact", 1.0]]),
 B("He also cut my hedge into the shape of a *duck*.", "close:sam", [sam("facepalm"), jen("proud", "sam", 1.6, 1.8)], sfx=[["boing", 1.8]]),
 B("Mr Jenkins! Can you please just be... *normal*?", "push:sam", [sam("shout"), jen("idle", "sam", 1.6, 1.8)]),
 B("Normal. Right. Course, lad. Sorry.", "close:jenkins", [jen("sad", "sam", 1.6, 1.8), sam("idle")], by="jenkins"),
 B("And he just walked back inside. In his slippers. Looking... *sad*.", "side", [c("jenkins", "walk2", 2.2, 1.6, "move", to=[4.0, -1.2]), sam("sad", "jenkins")]),
 B("I felt *terrible*.", "close:sam", [sam("sad", 40)], time="dusk"),
 B("Next morning, the lawn said something new.", "drone:16", [sam("shock", 0, -5.2, 2.8)], time="day", props=[["lawntext:SORRY", -5.2, 0.6, 0]]),
 B("Sorry. With a *sad face*. I actually smiled.", "close:sam", [sam("happy", 0, -5.2, 2.8)], props=[["lawntext:SORRY", -5.2, 0.6, 0]]),
 B("Another lawn message! *Another fine!*", "over:sam>pearl", [sam("facepalm", "pearl", -3.4, 2.6), c("pearl", "point", -1.6, 3.6, "sam")], props=[["lawntext:SORRY", -5.2, 0.6, 0]], by="pearl", sfx=[["sadtrombone", 1.4]]),
 B("And from Jenkins's garage... a countdown started.", "side", [sam("shock", 90, 3.8, 2.6)], fx=[["glowat", 0.4, "7.5,0.6,-2.3", "#ffcf3a", 3.0]], sfx=[["alarm", 0.6], ["riser", 1.4]], panel=card("???", "T-MINUS 10", ["...9...8...7..."], color="#e62e3d", at=0.8)),
 end(4)])

EP[4] = ("My Neighbour Built A ROCKET In His Garage (Ep 4)",
 "It's bin day, Sam's wheelie bin is missing, and there's a countdown coming from Mr Jenkins's garage. Episode 4 of The Worst Neighbour Ever.", [
 B("Bin day. My bin was *gone*. And Mr Jenkins's garage was counting *down*.", "side", [sam("shock", 90, 4.2, 2.6)], set_="lane", time="day", panel=title(4), sfx=[["alarm", 1.2]]),
 B("So I opened the garage.", "wide", [sam("sneak", -20, 0.6, 1.8)], set_="garage", props=[["rocket", 0, -1.6, 0]]),
 B("There was a *rocket*. A real rocket. With my *bin* strapped to the top.", "side", [sam("shock", -15, 0.4, 2.0)], props=[["rocket", 0, -1.6, 0], ["bin@4.7", 0, -1.6, 0]], sfx=[["sting", 1.0]]),
 B("Ah! You found it! It's for *gardening*.", "over:sam>jenkins", [sam("shock", "jenkins", -1.2, 1.4), jen("happy", "sam", 1.6, 0.6)], props=[["rocket", 0, -1.6, 0], ["bin@4.7", 0, -1.6, 0]], by="jenkins"),
 B("Gardening.", "close:sam", [sam("facepalm", "jenkins", -1.2, 1.4), jen("proud", "sam", 1.6, 0.6)], props=[["rocket", 0, -1.6, 0]]),
 B("Seeds, lad! In *space*! Space tomatoes! Your bin was just the test payload.", "close:jenkins", [jen("point", "sam", 1.6, 0.6), sam("idle", "jenkins", -1.2, 1.4)], props=[["rocket", 0, -1.6, 0]], by="jenkins"),
 B("On the wall there were blueprints. They said *Plan Z*.", "side", [sam("think", -30, -1.2, 1.0), jen("idle", "sam", 1.6, 0.6)], props=[["rocket", 0, -1.6, 0]], panel=card("BLUEPRINT · TOP SECRET", "PLAN Z", ["IN CASE OF... HIM"], color="#1d3fa8", at=1.0)),
 B("What's Plan Z?", "push:sam", [sam("point", "jenkins", -1.2, 1.0), jen("idle", "sam", 1.6, 0.6)], props=[["rocket", 0, -1.6, 0]]),
 B("Nothing! Don't touch the big red—", "close:jenkins", [jen("shock", "sam", 1.6, 0.6), sam("idle", "jenkins", -1.2, 1.0)], props=[["rocket", 0, -1.6, 0]], by="jenkins"),
 B("I touched the big red button.", "wide", [sam("grab", -60, -1.2, 1.0), jen("shock", "sam", 1.6, 0.6)], props=[["rocket", 0, -1.6, 0], ["bin@4.7", 0, -1.6, 0]], fx=[["flash", 1.2], ["shake", 1.2]], sfx=[["alarm", 0.4], ["impact", 1.2]]),
 B("*Three... two... one...*", "low:jenkins", [jen("cower", "sam", 1.6, 0.6), sam("cower", "jenkins", -1.2, 1.0)], props=[["rocket", 0, -1.6, 0]], fx=[["shake", 0.3], ["glowat", 0.3, "0,0.2,-1.6", "#ff7a1a", 3.0]], sfx=[["riser", 0.2]]),
 B("And my bin went to *space*.", "drone:20", [sam("shock", 0, -1.6, 2.4), jen("shock", "sam", 1.6, 2.4)], set_="lane", fx=[["flash", 0.3], ["shake", 0.5]], sfx=[["whoosh", 0.3], ["impact", 0.5]]),
 B("Breaking news! A mysterious object has been spotted orbiting the Earth. Experts say it looks like a... *wheelie bin*.", "push:sam", [sam("facepalm", 0, -1.6, 2.4)], by="news", panel=card("CHANNEL 9 · LIVE", "UFO OVER MAPLE LANE?", ["NASA: 'IT HAS WHEELS'"], color="#e62e3d", at=0.5)),
 B("Sorry about your bin, lad. I'll get you a new one. A *better* one.", "close:jenkins", [jen("sad", "sam", 1.4, 2.4), sam("idle", "jenkins", -1.6, 2.4)], by="jenkins"),
 B("Mr Jenkins. What is Plan Z *for*?", "close:sam", [sam("think", "jenkins", -1.6, 2.4), jen("idle", "sam", 1.4, 2.4)]),
 B("He didn't answer. He just looked at the sky. Like he was *scared* of something up there.", "side", [jen("think", 180, 1.4, 2.4), sam("idle", "jenkins", -1.6, 2.4)], time="dusk", sfx=[["sting", 2.6]]),
 end(5)])

EP[5] = ("There's A DINOSAUR In My Swimming Pool (Ep 5)",
 "Sam goes for a morning swim and finds a dinosaur in his pool. Mr Jenkins says it's his pet lizard. Episode 5 of The Worst Neighbour Ever.", [
 B("I went for a morning swim. There was a *dinosaur* in my pool.", "wide", [sam("shock", 160, -0.4, 3.6)], set_="backyard", time="day", props=[["dino@-0.4", 0.4, -0.4, 10]], panel=title(5), sfx=[["sting", 0.8]]),
 B("A real one. With *teeth*.", "low:sam", [sam("scared", 160, -0.4, 3.6)], props=[["dino@-0.4", 0.4, -0.4, 10]], sfx=[["boing", 1.0]]),
 B("Gerald! There you are, you cheeky boy!", "wide", [c("jenkins", "walk2", 3.6, 3.6, "move", to=[1.6, 3.2]), sam("cower", 90, -0.8, 3.6)], props=[["dino@-0.4", 0.4, -0.4, 10]], by="jenkins"),
 B("This is Gerald. My pet *lizard*.", "close:jenkins", [jen("proud", "sam", 1.6, 3.2), sam("idle", "jenkins", -0.8, 3.6)], props=[["dino@-0.4", 0.4, -0.4, 10]], by="jenkins", lower=["GERALD", "'PET LIZARD'"]),
 B("Lizards are not *this big*.", "close:sam", [sam("point", "jenkins", -0.8, 3.6), jen("proud", "sam", 1.6, 3.2)]),
 B("He's *big-boned*.", "close:jenkins", [jen("shrug", "sam", 1.6, 3.2), sam("idle", "jenkins", -0.8, 3.6)], by="jenkins", sfx=[["sadtrombone", 0.9]]),
 B("Gerald ate my pool noodle. Then my deck chair. Then *half my fence*.", "wide", [sam("facepalm", 160, -0.8, 3.6), jen("laugh", "sam", 1.6, 3.2)], props=[["dino@-0.4", 0.4, -0.4, 10]], sfx=[["impact", 1.4], ["impact", 2.6]]),
 B("And then Biscuit walked outside.", "side", [sam("scared", 90, -2.4, 3.6)], props=[["dino@-0.4", 0.4, -0.4, 10], ["dog", -1.0, 3.0, 60]], sfx=[["sting", 1.0]]),
 B("Biscuit barked. Gerald roared. I closed my eyes...", "push:sam", [sam("cower", 90, -2.4, 3.6)], props=[["dino@-0.4", 0.4, -0.4, 10], ["dog", -1.0, 3.0, 60]], fx=[["shake", 1.2]], sfx=[["impact", 1.2]]),
 B("...and they became *best friends*. They played fetch. With my *garden hose*.", "wide", [sam("shock", 90, -2.4, 3.6), jen("happy", "sam", 2.4, 3.4)], props=[["dino@-0.4", 0.4, -0.4, 50], ["dog", -0.4, 2.8, 120]], fx=[["confetti", 1.0]], sfx=[["sparkle", 1.0]]),
 B("Is everything alright back there? I heard *roaring*.", "over:sam>pearl", [sam("scared", "pearl", -2.4, 3.6), c("pearl", "idle", -5.0, 4.4, "sam")], by="pearl"),
 B("Uh! Just... a really loud *lawnmower*!", "close:sam", [sam("shrug", "pearl", -2.4, 3.6), c("pearl", "idle", -5.0, 4.4, "sam")]),
 B("Where did you even *get* a dinosaur?", "close:sam", [sam("think", "jenkins", -0.8, 3.6), jen("idle", "sam", 1.6, 3.2)], props=[["dino@-0.4", 0.4, -0.4, 10]]),
 B("Found him. Long story. Involves a volcano and a very angry *Baron*.", "close:jenkins", [jen("think", "sam", 1.6, 3.2), sam("idle", "jenkins", -0.8, 3.6)], props=[["dino@-0.4", 0.4, -0.4, 10]], by="jenkins"),
 B("A *Baron*?", "push:sam", [sam("shock", "jenkins", -0.8, 3.6), jen("idle", "sam", 1.6, 3.2)]),
 B("Never mind! Come on, Gerald! Bath time's over!", "side", [c("jenkins", "walk2", 1.6, 3.2, "move", to=[4.2, 2.0]), sam("think", "jenkins", -0.8, 3.6)], props=[["dino@-0.4", 0.4, -0.4, 10]], by="jenkins"),
 end(6)])

EP[6] = ("It's SNOWING... But Only On My House (Ep 6)",
 "In the middle of a summer heatwave, it starts snowing on Sam's house. Only Sam's house. Episode 6 of The Worst Neighbour Ever.", [
 B("It was thirty-five degrees. Middle of summer. And it was *snowing*. On *my house*. Only my house.", "drone:18", [sam("shock", 0, -1.8, 2.4)], set_="lane", time="day", props=[["snowcap", -5.2, 0, 0]], panel=title(6), sfx=[["sting", 1.4]]),
 B("Everyone else? Sunbathing.", "side", [c("pearl", "happy", 3.0, 3.4, 0), sam("shock", "pearl", -1.8, 2.4)], props=[["snowcap", -5.2, 0, 0]]),
 B("Me? I had *icicles* on my *eyebrows*.", "close:sam", [sam("sad", 0, -1.8, 2.4)], props=[["snowcap", -5.2, 0, 0]], sfx=[["sadtrombone", 1.6]]),
 B("Mr Jenkins! Why is it snowing on my house?", "over:jenkins>sam", [sam("shout"), jen("idle")], props=[["snowcap", -5.2, 0, 0]]),
 B("Ah. My weather machine. For the tomatoes. They like it cool.", "close:jenkins", [jen("think"), sam("idle")], props=[["snowcap", -5.2, 0, 0]], by="jenkins", panel=card("WEATHER-O-MATIC 9000", "SETTING: BLIZZARD", ["TARGET: TOMATOES", "(ACTUAL TARGET: SAM'S HOUSE)"], color="#46e0ff", at=1.6)),
 B("He'd set it to *blizzard*. And pointed it at the wrong house.", "close:sam", [sam("facepalm"), jen("shrug")], props=[["snowcap", -5.2, 0, 0]]),
 B("Don't worry, lad! I'll just turn it *down* a little—", "wide", [jen("zapcast", "sam"), sam("shock")], props=[["snowcap", -5.2, 0, 0]], by="jenkins", fx=[["beam", 1.6, "jenkins>-1.6,1.0,1.4", "#9fe8ff", 1.0], ["flash", 2.2]], sfx=[["zap", 1.6], ["impact", 2.2]]),
 B("He froze me. In a *block of ice*.", "side", [sam("idle")], props=[["snowcap", -5.2, 0, 0], ["iceblock", S[0], S[1], 0]], sfx=[["powerdown", 0.6]]),
 B("Oh dear. Oh dear, oh dear. Hold on, lad! I've got a hair dryer!", "close:jenkins", [jen("scared", "sam"), sam("idle")], props=[["snowcap", -5.2, 0, 0], ["iceblock", S[0], S[1], 0]], by="jenkins"),
 B("Forty minutes later, I could feel my *toes* again.", "push:sam", [sam("sad", 40)], props=[["snowcap", -5.2, 0, 0]], time="golden"),
 B("Snow in summer is a *violation*. Section nineteen!", "over:sam>pearl", [sam("idle", "pearl"), c("pearl", "point", -0.2, 3.6, "sam")], props=[["snowcap", -5.2, 0, 0]], by="pearl", sfx=[["sadtrombone", 1.8]]),
 B("And then Mr Jenkins threw a snowball. At *Mrs Pearl*.", "wide", [jen("toss", "pearl", 1.6, 1.8), c("pearl", "shock", -0.2, 3.6, "jenkins"), sam("laugh", "pearl")], props=[["snowcap", -5.2, 0, 0]], sfx=[["whoosh", 0.8], ["impact", 1.3]]),
 B("I laughed so hard I fell over. First time I'd laughed since I moved in.", "side", [sam("laugh"), jen("laugh", "sam")], props=[["snowcap", -5.2, 0, 0]], fx=[["confetti", 0.6]]),
 B("Not bad, neighbour. Not bad at all.", "close:jenkins", [jen("happy"), sam("happy")], props=[["snowcap", -5.2, 0, 0]], by="jenkins"),
 B("That night, we watched the news together.", "wide", [c("sam", "sit", -0.6, 0.4, 30), c("jenkins", "sit", 1.0, 0.4, -30)], set_="kitchen", time="night"),
 B("Breaking news. Supervillain *Baron Mildew* has escaped from prison. Police say he is looking for an old *rival*.", "push:jenkins", [c("jenkins", "shock", 1.0, 0.4, -30), c("sam", "idle", -0.6, 0.4, 30)], by="news", panel=card("CHANNEL 9 · BREAKING", "BARON MILDEW ESCAPES", ["'HE SMELLED OF MUSHROOMS'"], color="#e62e3d", at=0.5), sfx=[["sting", 2.0]]),
 B("Mr Jenkins dropped his tea. His hands were *shaking*.", "close:jenkins", [c("jenkins", "scared", 1.0, 0.4, -30)], sfx=[["impact", 0.6]]),
 end(7)])

EP[7] = ("My Neighbour's Barbecue Turned Sausages Into DIAMONDS (Ep 7)",
 "It's the Maple Lane block party, and Mr Jenkins brings his own very special barbecue. But someone is watching the street. Episode 7 of The Worst Neighbour Ever.", [
 B("The Maple Lane block party. Mrs Pearl's favourite day of the year.", "wide", [c("pearl", "cheer", 0.0, 2.6, 0), sam("happy", "pearl", -1.8, 1.8)], set_="lane", time="golden", panel=title(7), sfx=[["cheer", 0.4]]),
 B("Everyone brings a dish! *No* gadgets! *No* lasers! *No* dinosaurs!", "close:pearl", [c("pearl", "point", 0.0, 2.6, "sam"), sam("idle", "pearl", -1.8, 1.8)], by="pearl"),
 B("Mr Jenkins brought a barbecue.", "side", [jen("proud", 0, 1.8, 1.6), sam("think", "jenkins", -0.6, 2.2)], props=[["toaster@0", 1.0, 2.2, 0]]),
 B("Ninety-nine sausages, cooked in point three seconds!", "low:jenkins", [jen("zapcast", "sam", 1.8, 1.6), sam("shock", "jenkins", -0.6, 2.2)], by="jenkins", fx=[["flash", 1.4], ["glowat", 1.4, "1.0,0.4,2.2", "#ff7a1a", 2.0]], sfx=[["laser", 1.4], ["impact", 1.6]]),
 B("They came out... a bit *crunchy*. Because they'd turned into *diamonds*.", "close:sam", [sam("shock", "jenkins", -0.6, 2.2)], fx=[["confetti", 1.4]], sfx=[["sparkle", 1.4]]),
 B("Diamond sausages! *Best party ever!*", "wide", [c("pearl", "cheer", 0.0, 2.8, "jenkins"), jen("laugh", "pearl", 1.8, 1.6), sam("laugh", "pearl", -1.6, 2.0)], by="pearl", crowd=8, sfx=[["cheer", 0.4]]),
 B("For one afternoon, my neighbour was a *hero*.", "crane:jenkins", [jen("heropose", 0, 1.8, 1.6), sam("clap", "jenkins", -1.6, 2.0)], crowd=8, sfx=[["cheer", 0.6]]),
 B("Then a green van drove past. *Slowly*.", "side", [jen("shock", 180, 1.8, 2.4), sam("idle", "jenkins", -0.6, 2.4)], time="dusk", sfx=[["sting", 1.2]]),
 B("Jenkins went *pale*.", "close:jenkins", [jen("scared", 180, 1.8, 2.4)]),
 B("On his doormat, there was a card. A *mushroom*. And one letter: *M*.", "push:sam", [sam("think", 160, 3.6, -0.6)], panel=card("A CALLING CARD", "M", ["'SEE YOU SOON, OLD FRIEND.'"], color="#4a6a2a", at=1.4), sfx=[["sting", 1.6]]),
 B("Who's M? Mr Jenkins, what's going on?", "over:jenkins>sam", [sam("point", "jenkins", 2.6, 0.6), jen("scared", "sam", 4.0, 0.2)]),
 B("Go home, lad. Lock your doors. And whatever happens tonight... stay *inside*.", "close:jenkins", [jen("sad", "sam", 4.0, 0.2), sam("idle", "jenkins", 2.6, 0.6)], by="jenkins"),
 B("I'd never seen him serious before. It scared me more than the *dinosaur*.", "close:sam", [sam("scared", "jenkins", 2.6, 0.6)], time="night"),
 B("At midnight, a green fog rolled down Maple Lane.", "drone:20", [sam("scared", 0, -1.8, 2.6)], fx=[["glowat", 0.3, "-1.8,0.0,4.6", "#9ac040", 4.0]], sfx=[["riser", 0.5]]),
 B("And from somewhere in the fog... somebody *laughed*.", "push:sam", [sam("cower", 0, -1.8, 2.6)], fx=[["shake", 1.6]], sfx=[["sting", 1.4]]),
 end(8, "mildew", "proud")])

EP[8] = ("I Woke Up And My Entire Street Had DISAPPEARED (Ep 8)",
 "Sam wakes up and the whole street is gone. Only two houses are left: his and Mr Jenkins's. Episode 8 of The Worst Neighbour Ever.", [
 B("I woke up, walked outside... and my *street* was *gone*.", "drone:24", [sam("shock", 0, -1.8, 2.0)], set_="laneempty", time="day", panel=title(8), sfx=[["sting", 1.0]]),
 B("No houses. No road. No Mrs Pearl. Just *my* house. And *his*.", "wide", [sam("scared", 0, -1.8, 2.0)], props=[["dog", -1.0, 2.6, 30]]),
 B("Even the *birds* were gone. Biscuit wouldn't stop barking.", "side", [sam("sad", 90, -1.8, 2.0)], props=[["dog", -1.0, 2.6, 60]], sfx=[["boing", 1.6]]),
 B("Mr Jenkins! The street! It's *gone*!", "over:jenkins>sam", [sam("shout", "jenkins", -1.6, 1.6), jen("idle", "sam", 1.6, 1.6)]),
 B("Ah. Yes. I see. That's... not *ideal*.", "close:jenkins", [jen("think", "sam", 1.6, 1.6), sam("idle", "jenkins", -1.6, 1.6)], by="jenkins", sfx=[["sadtrombone", 2.0]]),
 B("NOT IDEAL? Two hundred people just *vanished*!", "push:sam", [sam("shout", "jenkins", -1.6, 1.6), jen("idle", "sam", 1.6, 1.6)]),
 B("Mrs Pearl too? Ha. Well... we mustn't celebrate.", "close:jenkins", [jen("smile" if False else "laugh", "sam", 1.6, 1.6), sam("idle", "jenkins", -1.6, 1.6)], by="jenkins"),
 B("Then he saw something on the ground. A tiny *mushroom*. Glowing green.", "side", [jen("shock", 0, 1.6, 1.6), sam("idle", "jenkins", -1.6, 1.6)], fx=[["glowat", 0.8, "0.2,0.0,2.6", "#9ac040", 3.0]], sfx=[["sting", 1.4]]),
 B("He's *here*. After all these years.", "close:jenkins", [jen("scared", 0, 1.6, 1.6)], by="jenkins"),
 B("Who's here?", "close:sam", [sam("think", "jenkins", -1.6, 1.6), jen("scared", 0, 1.6, 1.6)]),
 B("Mr Jenkins ran. In his slippers. *Fast*. Straight into his garden shed.", "side", [c("jenkins", "sprint", 1.6, 1.6, "move", to=[3.0, 0.4]), sam("shock", "jenkins", -1.6, 1.6)], props=[["shed", 3.0, -0.8, 0]], sfx=[["whoosh", 0.6], ["impact", 2.2]]),
 B("I waited. Five minutes. Ten. He didn't come out.", "wide", [sam("think", 30, 0.6, 2.0)], props=[["shed", 3.0, -0.8, 0]]),
 B("So I opened the shed door.", "side", [sam("sneak", 150, 2.0, 1.8)], props=[["shed:open", 3.0, -0.8, 0]], fx=[["glowat", 0.6, "3.0,0.4,0.2", "#b46aff", 3.0]], sfx=[["riser", 0.4]]),
 B("No lawnmower. No rake. Just stairs. Going down. *A long way down*.", "wide", [sam("shock", 20, 1.6, 1.8)], props=[["shed:open", 3.0, -0.8, 0]], sfx=[["sting", 1.8]]),
 B("And at the bottom, something was *glowing purple*.", "side", [sam("scared", 160, 2.4, 1.4)], props=[["shed:open", 3.0, -0.8, 0]], time="dusk"),
 end(9)])

EP[9] = ("I Found A SECRET LAIR Under My Neighbour's Shed (Ep 9)",
 "Sam follows Mr Jenkins down the stairs under his shed and finds a secret lair. Then he learns who his neighbour really is. Episode 9 of The Worst Neighbour Ever.", [
 B("Under my neighbour's garden shed... there was a *secret lair*.", "crane:sam", [sam("shock", 180, 0, 3.2)], set_="doomlair", time="night", panel=title(9), sfx=[["sting", 0.8]]),
 B("Screens. Buttons. Bubbling tubes. And a *cape*.", "side", [sam("scared", 160, 0, 3.2)], props=[["capestand", 3.2, -2.0, -20]], sfx=[["alarm", 1.4]]),
 B("On the wall... old photos. *Wanted* posters. Of a supervillain called *Doctor Doomsday*.", "push:sam", [sam("think", 180, 0, 2.6)], panel=card("MOST WANTED · 1986", "DOCTOR DOOMSDAY", ["STOLE THE MOON (BRIEFLY)", "REWARD: ONE MILLION"], color="#7a2aa8", at=1.6)),
 B("You weren't supposed to come down here, lad.", "over:sam>jenkins", [sam("shock", "jenkins", -0.8, 2.6), jen("sad", "sam", 1.6, 1.0)], props=[["capestand", 3.2, -2.0, -20]], by="jenkins", sfx=[["sting", 0.1]]),
 B("Who *are* you?", "close:sam", [sam("point", "jenkins", -0.8, 2.6), jen("sad", "sam", 1.6, 1.0)]),
 B("I used to be... *Doctor Doomsday*.", "close:jenkins", [jen("think", "sam", 1.6, 1.0), sam("idle", "jenkins", -0.8, 2.6)], by="jenkins", fx=[["flash", 1.2]], sfx=[["impact", 1.2]]),
 B("Fear me, city! For I am *Doctor Doomsday*! Mwa-ha-ha-HA!", "low:doom", [c("doom", "heropose", 0, 0.6, 0)], by="doom", fx=[["zap", 1.6, "doom>-4,4,-6", "#b46aff", 1.2], ["shake", 1.6]], sfx=[["laser", 1.6]], lower=["DOCTOR DOOMSDAY", "1986 · A LOT MORE HAIR"]),
 B("Forty years ago, he was the most feared villain in the world.", "orbit:doom", [c("doom", "proud", 0, 0.6, 0)]),
 B("Then one day... I just got *tired*. I wanted a garden. Tomatoes. A quiet street.", "close:jenkins", [jen("sad", "sam", 1.6, 1.0), sam("idle", "jenkins", -0.8, 2.6)], by="jenkins"),
 B("So you retired.", "close:sam", [sam("think", "jenkins", -0.8, 2.6), jen("sad", "sam", 1.6, 1.0)]),
 B("I'm *terrible* at being retired, lad. I can't stop *inventing* things.", "close:jenkins", [jen("shrug", "sam", 1.6, 1.0), sam("idle", "jenkins", -0.8, 2.6)], by="jenkins"),
 B("The gnomes? Security robots. The rocket? Escape pod. The snow? Freeze ray. Gerald? Old guard lizard.", "wide", [jen("point", "sam", 1.6, 1.0), sam("facepalm", "jenkins", -0.8, 2.6)], props=[["gnomes:5", -2.6, -1.4, 0]], sfx=[["boing", 4.0]]),
 B("So what happened to the *street*?", "push:sam", [sam("shout", "jenkins", -0.8, 2.6), jen("idle", "sam", 1.6, 1.0)]),
 B("Before he could answer, every screen in the lair turned *green*.", "side", [jen("shock", 180, 1.6, 1.0), sam("shock", 180, -0.8, 2.6)], fx=[["flash", 0.6], ["glowat", 0.6, "0,2.6,-6.4", "#9ac040", 3.0]], sfx=[["alarm", 0.6]]),
 B("Hello, *Doomsday*. Long time no see.", "close:mildew", [c("mildew", "proud", 0, 0, 0)], set_="mildewlair", by="mildew", lower=["BARON MILDEW", "OLD RIVAL. SMELLS OF MUSHROOMS."], sfx=[["sting", 0.4]]),
 end(10, "mildew", "proud")])

EP[10] = ("The Villain Shrank My Whole Street Into A SNOW GLOBE (Ep 10)",
 "Baron Mildew reveals what happened to Maple Lane, and Mr Jenkins has to decide if he's really retired. Episode 10 of The Worst Neighbour Ever.", [
 B("The villain on the screen was holding a snow globe. And inside it... was *my street*.", "push:mildew", [c("mildew", "hold", 0, 0.4, 0)], set_="mildewlair", time="night", props=[["snowglobe", "mildew", 0]], panel=title(10), sfx=[["sting", 1.6]]),
 B("I shrank your precious little street, Doomsday. Every house. Every lawn. Every *gnome*.", "close:mildew", [c("mildew", "hold", 0, 0.4, 0)], props=[["snowglobe", "mildew", 0]], by="mildew"),
 B("This is a *violation*! Section *one*!", "orbit:mildew", [c("mildew", "laugh", 0, 0.4, 0)], props=[["snowglobe", "mildew", 0]], by="pearl", fx=[["glowat", 0.3, "0,1.2,0.8", "#ffffff", 2.6]]),
 B("That's Mrs Pearl. In the snow globe. Still giving out *fines*.", "close:sam", [c("sam", "facepalm", -0.8, 2.6, 180)], set_="doomlair"),
 B("Come out of retirement and face me, Doomsday. Or Maple Lane stays in my snow globe *forever*.", "low:mildew", [c("mildew", "heropose", 0, 0.4, 0)], set_="mildewlair", props=[["snowglobe@0", 1.2, 0.8, 0]], by="mildew", sfx=[["riser", 1.0], ["impact", 3.4]]),
 B("Then the screen went black.", "side", [jen("sad", 180, 1.6, 1.0), sam("idle", "jenkins", -0.8, 2.6)], set_="doomlair", fx=[["flash", 0.3]], sfx=[["powerdown", 0.3]]),
 B("Mr Jenkins! You have to *do* something!", "over:jenkins>sam", [sam("shout", "jenkins", -0.8, 2.6), jen("sad", "sam", 1.6, 1.0)]),
 B("I *can't*, lad. I'm retired. I'm seventy-three. My knees *click*.", "close:jenkins", [jen("sitsad", "sam", 1.6, 1.0), sam("idle", "jenkins", -0.8, 2.6)], by="jenkins"),
 B("You froze me in a block of ice. You launched my bin into *space*. You have a *dinosaur*.", "push:sam", [sam("point", "jenkins", -0.8, 2.6), jen("sitsad", "sam", 1.6, 1.0)]),
 B("You're the worst neighbour *ever*... and the only person who can *fix this*.", "close:sam", [sam("proud", "jenkins", -0.8, 2.6), jen("sitsad", "sam", 1.6, 1.0)], sfx=[["riser", 1.0]]),
 B("Mr Jenkins was quiet for a long time. Then he stood up.", "side", [jen("idle", "sam", 1.6, 1.0), sam("idle", "jenkins", -0.8, 2.6)], props=[["capestand", 3.2, -2.0, -20]]),
 B("He put on the old cape. It was a bit *small*. He'd had a lot of *biscuits* since 1986.", "wide", [c("jenkins", "proud", 1.6, 1.0, 0)], props=[["capestand", 3.2, -2.0, -20]], sfx=[["sadtrombone", 2.6]]),
 B("Right then. Plan Z.", "low:jenkins", [c("jenkins", "heropose", 1.6, 1.0, "sam"), sam("shock", "jenkins", -0.8, 2.6)], by="jenkins", fx=[["flash", 1.0]], sfx=[["impact", 1.0]]),
 B("Fetch the gnomes. Wake up Gerald. And lad... bring your *dog*.", "close:jenkins", [c("jenkins", "point", 1.6, 1.0, "sam"), sam("idle", "jenkins", -0.8, 2.6)], by="jenkins"),
 B("Doctor Doomsday was *back*. Wearing *slippers*.", "orbit:jenkins", [c("jenkins", "heropose", 1.6, 1.0, 0)], fx=[["confetti", 0.6]], sfx=[["cheer", 0.6]], panel=card("40 YEARS LATER", "DOCTOR DOOMSDAY IS BACK", ["(BACK PAIN ALSO BACK)"], color="#7a2aa8", at=0.8)),
 end(11, "doom", "heropose")])

EP[11] = ("My Retired Supervillain Neighbour Is BACK (Ep 11)",
 "Plan Z begins. Sam, Mr Jenkins, the gnomes, Biscuit and Gerald head off to face Baron Mildew. Episode 11 of The Worst Neighbour Ever.", [
 B("Plan Z. One rocket. Seven gnomes. One dinosaur. One dog. And one *very* old supervillain.", "wide", [c("jenkins", "heropose", 1.4, 0.8, 0), sam("proud", 0, -1.4, 1.0)], set_="garage", time="day", props=[["rocket", 0, -1.6, 0], ["gnomes:7", 0, 2.4, 0], ["dog", -2.4, 1.6, 20]], panel=title(11), sfx=[["riser", 0.4]]),
 B("Have you flown this thing before?", "close:sam", [sam("scared", "jenkins", -1.4, 1.0), c("jenkins", "proud", 1.4, 0.8, "sam")], props=[["rocket", 0, -1.6, 0]]),
 B("Once. In 1989. Mostly *sideways*.", "close:jenkins", [c("jenkins", "laugh", 1.4, 0.8, "sam"), sam("idle", "jenkins", -1.4, 1.0)], props=[["rocket", 0, -1.6, 0]], by="jenkins", sfx=[["sadtrombone", 1.6]]),
 B("We flew. Mostly sideways.", "drone:22", [sam("cower", 0, -1.6, 2.4), jen("cheer", "sam", 1.6, 2.4)], set_="laneempty", fx=[["flash", 0.3], ["shake", 0.6]], sfx=[["whoosh", 0.3], ["impact", 0.6]]),
 B("Baron Mildew's lair. It smelled like a *wet sock* in a *mushroom*.", "wide", [sam("facepalm", 0, -1.2, 2.6), c("jenkins", "ready", 1.2, 2.6, 0)], set_="mildewlair", time="night", props=[["gnomes:7", 0, 3.6, 180]]),
 B("Doomsday! You actually *came*! And you brought... a *neighbour*?", "low:mildew", [c("mildew", "laugh", 0, -2.0, 0), sam("idle", "mildew", -1.2, 2.6), c("jenkins", "ready", 1.2, 2.6, "mildew")], props=[["snowglobe@1.1", 1.4, -4.4, 0]], by="mildew"),
 B("Give back the street, Mildew. It's got my *tomatoes* in it.", "close:jenkins", [c("jenkins", "point", 1.2, 2.6, "mildew"), c("mildew", "proud", 0, -2.0, 0)], by="jenkins"),
 B("Gnomes! *Attack!*", "push:jenkins", [c("jenkins", "zapcast", 1.2, 2.6, "mildew"), c("mildew", "idle", 0, -2.0, 0)], props=[["gnomes:7", 0, 1.6, 180]], by="jenkins", fx=[["flash", 0.8]], sfx=[["alarm", 0.8]]),
 B("The gnomes marched forward... and fell over. Their batteries were *flat*.", "wide", [c("jenkins", "facepalm", 1.2, 2.6, "mildew"), c("mildew", "laugh", 0, -2.0, 0), sam("shock", "mildew", -1.2, 2.6)], props=[["gnomes:7", 0, 0.6, 180]], sfx=[["powerdown", 0.6], ["sadtrombone", 2.4]]),
 B("Freeze ray!", "low:jenkins", [c("jenkins", "zapcast", 1.2, 2.6, "mildew"), c("mildew", "idle", 0, -2.0, 0)], by="jenkins", fx=[["beam", 0.3, "jenkins>1.2,1.0,2.4", "#9fe8ff", 1.0]], sfx=[["zap", 0.3]]),
 B("He froze *himself*. Again.", "side", [c("jenkins", "idle", 1.2, 2.6, "mildew"), sam("facepalm", "jenkins", -1.2, 2.6)], props=[["iceblock", 1.2, 2.6, 0]], sfx=[["powerdown", 0.4]]),
 B("Pathetic. Forty years, and you're *worse* than ever.", "close:mildew", [c("mildew", "laugh", 0, -2.0, 0)], by="mildew"),
 B("Then Mildew grabbed *me*.", "wide", [c("mildew", "grab", -0.4, 1.6, "sam"), sam("struggle", "mildew", -1.2, 2.6)], props=[["iceblock", 1.2, 2.6, 0]], fx=[["shake", 0.8]], sfx=[["impact", 0.8]]),
 B("One more move, Doomsday, and your little neighbour goes into the snow globe *too*!", "push:mildew", [c("mildew", "point", -0.4, 1.6, "jenkins"), sam("struggle", "mildew", -1.2, 2.6)], props=[["iceblock", 1.2, 2.6, 0]], by="mildew", sfx=[["sting", 2.6]]),
 B("And in my pocket... I could feel something *humming*.", "close:sam", [sam("think", "mildew", -1.2, 2.6)], fx=[["glowat", 0.6, "-1.1,0.9,2.8", "#7af07a", 3.0]], sfx=[["riser", 0.5]]),
 end(12, "mildew", "laugh")])

EP[12] = ("The Worst Neighbour Ever... Saves The Day (Ep 12 FINALE)",
 "The finale: Sam, Mr Jenkins, Biscuit and Gerald take on Baron Mildew to bring Maple Lane back. Episode 12 of The Worst Neighbour Ever.", [
 B("Remember the glowing casserole? From day one? I *never* ate it. I kept it. In my *pocket*.", "close:sam", [sam("struggle", "mildew", -1.2, 2.6), c("mildew", "point", -0.4, 1.6, "jenkins")], set_="mildewlair", time="night", props=[["iceblock", 1.2, 2.6, 0]], panel=title(12, True), fx=[["glowat", 1.4, "-1.1,0.9,2.8", "#7af07a", 4.0]]),
 B("You didn't eat it after dark? Lad, that's *pure doom energy*!", "close:jenkins", [c("jenkins", "shock", 1.2, 2.6, "sam")], by="jenkins", fx=[["flash", 0.3]], sfx=[["impact", 0.3]]),
 B("So I threw it. At the *freeze ray*.", "wide", [sam("toss", "jenkins", -1.2, 2.6), c("mildew", "shock", -0.4, 1.6, "sam"), c("jenkins", "idle", 1.2, 2.6, "sam")], props=[["iceblock", 1.2, 2.6, 0]], fx=[["flash", 1.4], ["shake", 1.4]], sfx=[["whoosh", 0.8], ["impact", 1.4]]),
 B("The ice melted. The gnomes woke up. Doctor Doomsday was *free*.", "low:jenkins", [c("jenkins", "heropose", 1.2, 2.6, "mildew"), sam("cheer", "jenkins", -1.2, 2.6)], props=[["gnomes:7", 0, 3.6, 180]], fx=[["confetti", 0.6], ["glowat", 0.3, "0,0.4,3.6", "#ff3030", 3.0]], sfx=[["riser", 0.2], ["cheer", 1.6]]),
 B("Gerald! Biscuit! *Now!*", "push:jenkins", [c("jenkins", "point", 1.2, 2.6, "mildew"), c("mildew", "shock", 0, -0.6, "jenkins")], by="jenkins"),
 B("A dog and a dinosaur came through the wall.", "wide", [c("mildew", "cower", 0, -0.6, 0), sam("cheer", "mildew", -1.4, 2.6)], props=[["dino@0", 3.6, -1.6, -60], ["dog", 1.4, 0.4, -120]], fx=[["shake", 0.4], ["flash", 0.4]], sfx=[["impact", 0.4], ["cheer", 1.6]]),
 B("And while Mildew was busy screaming... I grabbed the *snow globe*.", "side", [c("sam", "hold", -0.4, 1.6, 0), c("mildew", "cower", 1.4, -0.6, "sam")], props=[["snowglobe", "sam", 0]], fx=[["glowat", 0.8, "-0.4,1.2,1.9", "#ffffff", 3.0]], sfx=[["sparkle", 0.8]]),
 B("Hold it steady, lad! Reversing the shrink ray in three... two...", "low:jenkins", [c("jenkins", "zapcast", 1.6, 2.4, "sam"), c("sam", "hold", -0.4, 1.6, "jenkins")], props=[["snowglobe", "sam", 0]], by="jenkins", fx=[["beam", 2.4, "jenkins>-0.4,1.2,1.9", "#b46aff", 1.4]], sfx=[["riser", 0.4], ["laser", 2.4]]),
 B("...and Maple Lane came *home*.", "drone:26", [sam("cheer", 0, -1.6, 2.4), jen("cheer", "sam", 1.6, 2.4)], set_="lane", time="golden", fx=[["flash", 0.2], ["confetti", 0.6]], sfx=[["impact", 0.2], ["cheer", 0.8]]),
 B("Baron Mildew got frozen in a block of ice. And mailed back to prison. In my *new wheelie bin*.", "side", [c("pearl", "happy", 0.2, 3.2, 0), sam("laugh", "pearl", -1.6, 2.4)], props=[["iceblock", 2.6, 2.6, 0], ["bin", 3.6, 3.4, 0]], sfx=[["boing", 3.0]]),
 B("Mr Jenkins! Your *dinosaur* ate my *roses*. That's a *fine*!", "over:jenkins>pearl", [c("pearl", "point", 0.2, 3.2, "jenkins"), jen("laugh", "pearl", 1.8, 1.8)], by="pearl", sfx=[["sadtrombone", 2.4]]),
 B("He's still the worst neighbour ever. Gnomes. Rockets. Lasers. A *dinosaur*.", "wide", [sam("happy"), jen("laugh")], props=[["gnomes:7", 0, -1.4, 0], ["dog", -0.4, 2.4, 0]], time="dusk"),
 B("But he's also my *best friend*.", "close:sam", [sam("happy"), jen("happy")]),
 B("Fancy a casserole, lad?", "close:jenkins", [jen("hold"), sam("laugh")], props=[["casserole", "jenkins", 0]], by="jenkins", fx=[["glowat", 0.6, "1.4,1.1,1.8", "#7af07a", 2.4]]),
 B("Then a moving truck pulled up. *On my other side*.", "side", [sam("shock", 180, -3.4, 2.6), jen("shock", 180, -1.6, 2.6)], sfx=[["sting", 1.4]]),
 B("Hello, neighbours! I'm *retired* too. I used to save the world. You might know me as... *Captain Nova*.", "low:nova", [c("nova", "heropose", -7.6, 2.8, "jenkins"), sam("shock", "nova", -3.4, 2.6), jen("shock", "nova", -1.6, 2.6)], by="nova", fx=[["flash", 2.6]], lower=["CAPTAIN NOVA", "RETIRED SUPERHERO"]),
 B("Oh no. Not *her*.", "close:jenkins", [jen("facepalm", "nova", -1.6, 2.6)], by="jenkins", sfx=[["sadtrombone", 1.0]]),
 {"set": "lane", "time": "day", "cam": "end", "cast": [["jenkins", "laugh", 0, 0, 0]], "say": "Season two is coming. Follow so you don't miss it.", "panel": {"type": "end", "season2": True, "follow": "FOLLOW FOR SEASON 2"}}])

for n, (t, d, beats) in EP.items():
    json.dump({"ep": n, "title": t, "description": d, "beats": beats}, open(os.path.join(D, f"ep{n:02d}.json"), "w"), indent=1)
    print(n, len(beats), sum(len(b["say"].split()) for b in beats))

# post-pass: 'happy' isn't a body pose; action moves become timed acts
base = {'zapcast': 'idle', 'toss': 'idle', 'grab': 'idle'}
for n in EP:
    f = os.path.join(D, f'ep{n:02d}.json'); e = json.load(open(f))
    for b in e['beats']:
        for cc in b.get('cast', []):
            if cc[1] == 'happy': cc[1] = 'proud'
            if cc[1] in base:
                act = cc[1]; cc[1] = base[act]
                ts = [x[1] for x in b.get('fx', [])] + [x[1] for x in b.get('sfx', [])]
                b.setdefault('acts', []).append([cc[0], act, round(max(0.2, min(ts) - 0.4), 2) if ts else 0.4])
    json.dump(e, open(f, 'w'), indent=1)
