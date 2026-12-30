# -*- coding: utf-8 -*-
# Genereer ep01..ep12 vir "Die Dag Toe Almal Vir Frans Gesoek Het". Verteller = Stem 1 (piper:0).
import json, os
D = os.path.dirname(os.path.abspath(__file__))
def c(i, pose, x, z, rot=0, **o): return [i, pose, x, z, rot] + ([o] if o else [])
def B(say, cam="wide", cast=None, **k):
    b = {"cam": cam, "say": say}
    if cast is not None: b["cast"] = cast
    for kk, v in k.items(): b["set" if kk == "set_" else kk] = v
    return b
def title(n, fin=False): return {"type": "title", "text": "DIE DAG TOE ALMAL VIR FRANS GESOEK HET", "sub": f"EPISODE {n}" + (" · FINALE" if fin else "")}
def card(kicker, t, lines, color=None, at=0.6):
    p = {"type": "card", "at": at, "kicker": kicker, "title": t, "lines": lines}
    if color: p["color"] = color
    return p
WA = "#25a244"; RED = "#e62e3d"
NUM = ["", "een", "twee", "drie", "vier", "vyf", "ses", "sewe", "agt", "nege", "tien", "elf", "twaalf"]
def end(n, who="frans", pose="shock"):
    return {"set": "lane", "time": "day", "cam": "end", "crowd": 0, "cast": [[who, pose, 0, 0, 0]], "say": f"Volg vir episode {NUM[n]}, môre.",
            "panel": {"type": "end", "next": n, "line1": f"EPISODE {n}", "line2": "MÔRE · 12:00", "follow": "VOLG VIR DIE VOLGENDE EPISODE"}}
def drive(x0, z, x1, rot=90): return c("frans", "drive", x0, z, rot, to=[x1, z])
GOLF = ["golf", "@frans", 0]
L = -1.75  # left lane on the pad set (driving towards +x)
def goats(x, z, n=6): return [["goat", x + i * 0.9, z + (i % 2) * 0.8, (i * 47) % 360] for i in range(n)]
EP = {}

EP[1] = ("Ek Het 'n WhatsApp Van 'n Onbekende Nommer Gekry... (Ep 1)",
 "Frans is 'n doodgewone ou van Bloemfontein. Tot een Vrydagoggend, toe hy 'n WhatsApp van 'n onbekende nommer kry. Episode 1 van Die Dag Toe Almal Vir Frans Gesoek Het, 'n oorspronklike Afrikaanse komedie.", [
 B("Dit is Frans. En oorkant sy huis staan 'n swart Mercedes. Wat vir *hom* wag.", "chase:frans", [c("frans", "scared", -2.0, 2.6, 15)], set_="lane", time="day", props=[["merc", 0.6, 8.2, 90]], panel=title(1), sfx=[["sting", 1.4]]),
 B("Maar kom ons begin by die begin. Frans is 'n doodgewone ou van Bloemfontein.", "wide", [c("frans", "idle", 0.4, 0.6, 20), c("koos", "proud", 1.8, 0.2, -40)], set_="supermarket", lower=["FRANS", "HEEL GEWOON. BAIE, BAIE GEWOON."]),
 B("Hy werk by Oom Koos se hardewarewinkel. Hy verkoop skroewe. *Baie* skroewe.", "close:frans", [c("frans", "shrug", 0.4, 0.6, 20), c("koos", "idle", 1.8, 0.2, -40)]),
 B("Hy ry 'n ou rooi Citi Golf. Met een werkende ruitveër.", "side", [c("frans", "proud", -3.0, 2.4, 30)], set_="lane", props=[["golf", -4.6, 5.9, 90]]),
 B("En hy het nog nooit, *ooit*, iets opwindends in sy lewe gedoen nie.", "push:frans", [c("frans", "sitsad", 0.4, -0.6, 0)], set_="bedroom", sfx=[["sadtrombone", 2.2]]),
 B("Tot een Vrydagoggend. Sy foon gaan af.", "close:frans", [c("frans", "phone", 0.4, -0.2, 0)], sfx=[["pop", 1.4]], panel=card("WHATSAPP · ONBEKENDE NOMMER", "DIE GELD IS OORGEPLAAS.", ["MOENIE DIE PAKKIE VERLOOR NIE."], WA, 1.4)),
 B("Frans tik terug: Verkeerde nommer, pel.", "close:frans", [c("frans", "phone", 0.4, -0.2, 0)], panel=card("WHATSAPP · FRANS", "VERKEERDE NOMMER, PEL.", [], WA, 0.6), sfx=[["pop", 0.6]]),
 B("Vyf sekondes later... nog 'n boodskap.", "push:frans", [c("frans", "shock", 0.4, -0.2, 0)], panel=card("WHATSAPP · ONBEKENDE NOMMER", "ONS WEET WAAR JY BLY.", [], RED, 1.2), sfx=[["sting", 1.2]]),
 B("Frans kyk by sy venster uit. Oorkant sy huis staan 'n swart Mercedes.", "chase:frans", [c("frans", "scared", -2.0, 2.6, 15)], set_="lane", props=[["merc", 0.6, 8.2, 90], ["golf", -4.6, 5.9, 90]], sfx=[["riser", 0.6]]),
 B("Die venster sak stadig af. Iemand met 'n donkerbril kyk reguit na hom.", "close:frans", [c("frans", "cower", -2.0, 2.6, 15)], props=[["merc", 0.6, 8.2, 90], ["golf", -4.6, 5.9, 90]]),
 B("Frans raak paniekerig. Hy gryp sy sleutels...", "side", [c("frans", "sprint", -6.2, -0.4, "move", to=[-4.6, 5.0])], props=[["merc", 0.6, 8.2, 90], ["golf", -4.6, 5.9, 90]], sfx=[["whoosh", 0.4]]),
 B("...spring in sy Golf, en jaag weg!", "side", [drive(-4.6, 5.52, 12)], props=[GOLF, ["merc", 0.6, 8.2, 90]], sfx=[["whoosh", 0.3]], fx=[["shake", 0.3]]),
 B("Die Mercedes draai om. En kom agterna.", "drone:22", [drive(8, 5.52, 22)], props=[GOLF, ["merc", -6, 8.2, 90, 10, 8.2]], sfx=[["riser", 0.3]]),
 B("Frans weet nie wat in die pakkie is nie. Hy weet nie eers *watter* pakkie nie.", "front:frans", [drive(-6, L, 6)], set_="pad", props=[GOLF]),
 B("Al wat hy weet, is: hy is honger. En hy wil 'n *pastei* hê.", "side", [drive(-4, L, 8)], props=[GOLF], sfx=[["sadtrombone", 2.0]]),
 end(2)])

EP[2] = ("'n Vreemde Man Het Vir My 'n Tas Gegee By Die Vulstasie (Ep 2)",
 "Frans stop by 'n vulstasie vir 'n pastei. Toe druk 'n vreemde man 'n tas in sy hande. Episode 2 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("Frans stop by 'n vulstasie. Want 'n ou kan nie van 'n Mercedes wegjaag op 'n leë maag nie.", "side", [drive(-12, 2.2, -3.2)], set_="vulstasie", time="day", props=[GOLF], panel=title(2)),
 B("Hy wil net een ding hê. 'n Pastei. Steak-en-niertjie.", "wide", [c("frans", "walk", -2.2, 3.2, "move", to=[-0.4, 2.4])], props=[["golf", -3.2, 2.58, 90]]),
 B("Toe kom 'n vreemde man agter die petrolpomp uit.", "over:frans>vreemd", [c("frans", "shock", -0.4, 2.4, "vreemd"), c("vreemd", "sneak", 1.4, 1.2, "frans")], props=[["golf", -3.2, 2.58, 90]], sfx=[["sting", 0.6]], lower=["DIE VREEMDELING", "GEEN NAAM. GEEN PASTEI."]),
 B("Hy druk 'n tas in Frans se hande. En hy fluister: Jy weet wat om te doen.", "close:vreemd", [c("vreemd", "hold", 0.9, 2.0, "frans"), c("frans", "shock", -0.4, 2.4, "vreemd")], props=[["tas", "vreemd", 0], ["golf", -3.2, 2.58, 90]]),
 B("Frans sê: Nee, ek weet *nie*! Ek wou net 'n pastei koop!", "close:frans", [c("frans", "shout", -0.4, 2.4, "vreemd"), c("vreemd", "idle", 0.9, 2.0, "frans")], props=[["tas", "frans", 0], ["golf", -3.2, 2.58, 90]]),
 B("Maar die man was klaar weg. Soos mis voor die son.", "wide", [c("frans", "hold", -0.4, 2.4, 0), c("vreemd", "sprint", 0.9, 2.0, "move", to=[9, -2])], props=[["tas", "frans", 0], ["golf", -3.2, 2.58, 90]], sfx=[["whoosh", 0.3]]),
 B("Frans kyk na die tas. Dis swaar. Dis swart. En dit tik nie. Hy *hoop* dit tik nie.", "close:frans", [c("frans", "hold", -0.4, 2.4, 0)], props=[["tas", "frans", 0], ["golf", -3.2, 2.58, 90]]),
 B("Hy besluit: eers die pastei. Dan die probleem.", "side", [c("frans", "walk", -0.4, 2.0, "move", to=[2.4, -3.8])], props=[["tas", "frans", 0], ["golf", -3.2, 2.58, 90]]),
 B("Jammer, my skat. Die laaste pastei is nou net verkoop.", "push:frans", [c("frans", "hold", 2.4, -3.6, 0)], props=[["tas", "frans", 0], ["golf", -3.2, 2.58, 90]], by="tannie"),
 B("Frans wil huil.", "close:frans", [c("frans", "despair", 2.4, -3.6, 0)], sfx=[["sadtrombone", 0.4]]),
 B("Toe hoor hy dit. 'n Duur enjin. Die swart Mercedes draai by die vulstasie in.", "wide", [c("frans", "shock", 2.4, -3.6, 0)], props=[["golf", -3.2, 2.58, 90], ["merc", -22, 9, 90, -7, 9]], sfx=[["riser", 0.4]]),
 B("Frans hardloop. Met die tas. Sonder 'n pastei.", "side", [c("frans", "sprint", 2.4, -3.0, "move", to=[-2.6, 2.0])], props=[["tas", "frans", 0], ["golf", -3.2, 2.58, 90], ["merc", -7, 9, 90]], sfx=[["whoosh", 0.4]]),
 B("Die Golf skiet uit die vulstasie uit. Wel... *skiet*. Dit kruip met oortuiging.", "side", [drive(-3.2, 2.2, 14)], props=[GOLF, ["merc", -7, 9, 90]], sfx=[["boing", 1.8]]),
 B("En in die truspieël... kom die Mercedes agterna.", "front:frans", [drive(-4, L, 6)], set_="pad", props=[GOLF, ["merc", -16, L, 90, -6, L]], sfx=[["sting", 1.0]]),
 end(3)])

EP[3] = ("My Citi Golf Wil Nie Vinniger As 80 Ry Nie (Ep 3)",
 "Die groot agtervolging op die N1: 'n swart Mercedes teen 'n Citi Golf wat nie vinniger as tagtig ry nie. Episode 3 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("Die groot agtervolging. Op die N1. Teen 'n spoed van... *tagtig* kilometer per uur.", "drone:30", [drive(-20, L, 0)], set_="pad", time="day", props=[GOLF, ["merc", -34, L, 90, -14, L]], panel=title(3)),
 B("Want Frans se Golf wil nie vinniger as tagtig ry nie. Sy het nog *nooit* nie.", "front:frans", [drive(0, L, 10)], props=[GOLF], panel=card("SPOEDMETER", "80 KM/H", ["MAKSIMUM", "(BERGAF, MET WIND)"], "#ffb400", 1.0)),
 B("Frans skree: KOM NOU, OU MEISIE! VANDAG IS NIE DIE DAG VIR JOU NONSENS NIE!", "front:frans", [drive(10, L, 20)], props=[GOLF], fx=[["shake", 1.0]], sfx=[["scratch", 0.6]]),
 B("Die Golf antwoord met 'n hoes. En 'n bietjie rook.", "track:frans", [drive(20, L, 28)], props=[GOLF], sfx=[["boing", 0.8], ["powerdown", 1.6]]),
 B("Toe word hy verbygesteek. Deur 'n *trekker*.", "side", [drive(28, L, 34)], props=[GOLF, ["tractor", 22, 1.75, 90, 44, 1.75]], sfx=[["sadtrombone", 1.6]]),
 B("Die Mercedes kom nader. En nader. Frans kan die man se donkerbril sien. Hy glimlag nie.", "front:frans", [drive(34, L, 42)], props=[GOLF, ["merc", 22, L, 90, 34, L]], sfx=[["riser", 0.6]]),
 B("Toe kry Frans 'n idee. 'n Slegte idee. Sy *enigste* idee.", "front:frans", [drive(42, L, 48)], props=[GOLF, ["merc", 34, L, 90, 40, L]]),
 B("Hy ruk die stuur. Die Golf vlieg van die teerpad af, die grondpad in!", "drone:18", [c("frans", "drive", 48, L, "move", to=[56, -14])], props=[GOLF, ["merc", 40, L, 90, 46, L]], fx=[["shake", 0.4]], sfx=[["whoosh", 0.3], ["impact", 0.8]]),
 B("Die Mercedes kom agterna... reg in 'n trop *bokke* in.", "wide", [c("swart1", "shout", 50, -9, 0)], props=[["merc", 46, L, 150, 49, -6]] + goats(48.5, -8.5), sfx=[["impact", 1.6], ["boing", 2.0]]),
 B("Die bokke staan. Die bokke kou. Die bokke beweeg vir *niemand* nie.", "close:swart1", [c("swart1", "facepalm", 50, -9, 0)], props=[["merc", 49, -6, 150]] + goats(48.5, -8.5), lower=["MAN IN SWART", "BOKKE: 1. MAN IN SWART: 0."]),
 B("Frans ry weg. Stadig. Maar weg.", "track:frans", [c("frans", "drive", 62, -18, 90, to=[70, -18])], props=[GOLF]),
 B("Vir die eerste keer vandag glimlag hy. Hy het dit *gemaak*!", "front:frans", [c("frans", "drive", 70, -18, 90, to=[76, -18])], props=[GOLF], sfx=[["cheer", 1.4]]),
 B("Toe hoor hy iets bo hom. *Woep. Woep. Woep.*", "drone:16", [c("frans", "drive", 76, -18, 90, to=[84, -18])], props=[GOLF, ["heli@9", 70, -24, 90, 82, -20]], sfx=[["whoosh", 0.4], ["whoosh", 1.0], ["whoosh", 1.6]]),
 end(4)])

EP[4] = ("Ek Is Op Die Nuus En Ek Weet Nie Hoekom Nie (Ep 4)",
 "'n Nuushelikopter verfilm Frans wat deur die Vrystaat jaag, en binne minute dink almal hy is 'n geheime agent. Episode 4 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("'n Nuushelikopter vlieg bo Frans. En hulle verfilm *alles*. Regstreeks.", "drone:18", [drive(-8, L, 6)], set_="pad", time="day", props=[GOLF, ["heli@9", -14, -6, 90, 2, -4]], panel=title(4), sfx=[["whoosh", 0.8]]),
 B("Breekpunt nuus! 'n Geheimsinnige man in 'n rooi Citi Golf ontsnap van 'n swart Mercedes buite Bloemfontein!", "front:frans", [drive(6, L, 16)], props=[GOLF], by="nuus", panel=card("NUUS 9 · REGSTREEKS", "JAAGTOG OP DIE N1", ["WIE IS DIE MAN IN DIE GOLF?"], RED, 0.6)),
 B("By die hardewarewinkel val Oom Koos se koffie uit sy hand. Dis *Frans*! Op TV!", "push:koos", [c("koos", "shock", 0.6, 0.4, 0)], set_="supermarket", sfx=[["impact", 1.6]], lower=["OOM KOOS", "FRANS SE BAAS. GEEN IDEE NIE."]),
 B("Op Hoffmanplein staan almal stil. Hulle kyk op na die groot skerm.", "crane:kind", [c("kind", "point", 0, 0.6, 0)], set_="plaza", crowd=12),
 B("Kenners sê die man is 'n geheime agent. Hy ry 'n ou Golf sodat niemand hom verdink nie. *Briljant*.", "wide", [c("kind", "cheer", 0, 0.6, 0)], crowd=12, by="nuus", panel=card("KENNERS SÊ", "GEHEIME AGENT", ["VERMOMMING: BAIE GEWOON"], RED, 0.8)),
 B("Binne minute is Frans 'n held. Hy is trending. Hy het sy eie hutsmerk.", "close:kind", [c("kind", "cheer", 0, 0.6, 0)], crowd=12, panel=card("TRENDING #1", "#GOLFAGENT", ["2,4 MILJOEN KYKE"], "#1d3fa8", 0.6), sfx=[["cheer", 0.4]]),
 B("Frans weet niks hiervan nie. Hy dink net: hoekom is daar 'n helikopter bo my kop?", "front:frans", [drive(16, L, 26)], set_="pad", props=[GOLF]),
 B("Hy waai vir die helikopter. Die hele land waai terug.", "side", [drive(26, L, 34)], props=[GOLF, ["heli@8", 22, -5, 90, 32, -4]], sfx=[["cheer", 1.2]]),
 B("Frans stop in die middestad om asem te skep. En die mense begin *juig*.", "wide", [c("frans", "shock", 0, 0.6, 0)], set_="plaza", crowd=12, sfx=[["cheer", 0.6]]),
 B("'n Kind vra vir sy handtekening. Op sy arm.", "over:frans>kind", [c("frans", "idle", 0, 0.6, "kind"), c("kind", "point", 1.0, 1.4, "frans")], crowd=12),
 B("Frans teken. Hy weet nie hoekom nie. Hy teken net.", "close:frans", [c("frans", "proud", 0, 0.6, "kind"), c("kind", "cheer", 1.0, 1.4, "frans")], crowd=12),
 B("Maar toe sien hy dit. Tussen die mense. 'n Swart pak. 'n Donkerbril.", "push:swart2", [c("swart2", "idle", -2.4, -1.6, "frans"), c("frans", "shock", 0, 0.6, "swart2")], crowd=12, sfx=[["sting", 1.4]]),
 B("Frans hardloop. Die mense dink dis deel van die missie. Hulle hardloop saam.", "side", [c("frans", "sprint", 0, 0.6, "move", to=[6, 2.4]), c("kind", "sprint", -1.0, 1.4, "move", to=[4.6, 3.0])], crowd=12, sfx=[["cheer", 0.6]]),
 B("Toe lui sy foon. Die skerm sê... *Ma*.", "close:frans", [c("frans", "phone", 6, 2.4, 0)], panel=card("INKOMENDE OPROEP", "MA", ["(SY WEET)"], WA, 0.8), sfx=[["pop", 0.8]]),
 end(5)])

EP[5] = ("Ma Het My Op Die Nuus Gesien (Ep 5)",
 "Frans se ma sien hom op die nuus en bel. Daarna vind Frans uit van Ma se melktert vir môre se kompetisie. Episode 5 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("Fransie! Hoekom is jy op die *nuus*?", "push:ma", [c("ma", "phone", 1.4, -0.4, -30)], set_="kitchen", time="day", by="ma", panel=title(5), lower=["MA", "SIEN ALLES. WEET ALLES."]),
 B("Frans skree: MA, EK WEET NIE! EK WOU NET 'N PASTEI KOOP!", "close:frans", [c("frans", "phone", 0, 0.6, 0)], set_="plaza", crowd=0),
 B("Moenie vir my skree nie, ek is jou ma. Het jy darem al geëet?", "close:ma", [c("ma", "phone", 1.4, -0.4, -30)], set_="kitchen", by="ma"),
 B("Frans sê nee. Hy het nog *niks* geëet nie. Dis die probleem met hierdie hele dag.", "close:frans", [c("frans", "sad", 0, 0.6, 0)], set_="plaza"),
 B("Kom huis toe. Ek maak vir jou toebroodjies. En ek wil jou iets wys.", "close:ma", [c("ma", "proud", 1.4, -0.4, -30)], set_="kitchen", by="ma"),
 B("Frans ry na sy ma toe. Om die strate. Deur die stegies. Twee keer om die Spar.", "drone:20", [drive(-8, 5.52, 10)], set_="lane", props=[GOLF]),
 B("Ma staan in die kombuis. Sy druk hom so styf dat hy nie kan asemhaal nie.", "side", [c("frans", "hug", 0.4, 0.4, "ma"), c("ma", "hug", 1.0, 0.4, "frans")], set_="kitchen"),
 B("Kyk! My melktert vir die kompetisie môre. Hierdie jaar wen ek daai trofee.", "wide", [c("ma", "point", 1.4, -0.9, -30), c("frans", "idle", -0.4, 0.2, 30)], props=[["melktert@0.94", 0.6, -2.2, 0]], by="ma"),
 B("Frans knik. Hy het nie geweet daar is 'n trofee nie. Hy gaan baie gou uitvind.", "close:frans", [c("frans", "think", -0.4, 0.2, 30), c("ma", "proud", 1.4, -0.9, -30)], props=[["melktert@0.94", 0.6, -2.2, 0]], sfx=[["sting", 2.4]]),
 B("Hande weg! Dis vir die beoordelaars!", "close:ma", [c("ma", "point", 1.4, -0.9, "frans"), c("frans", "idle", 0.2, -1.2, 160)], props=[["melktert@0.94", 0.6, -2.2, 0]], by="ma", sfx=[["boing", 0.4]]),
 B("Nog steeds geen kos nie.", "close:frans", [c("frans", "sad", 0.2, -1.2, 30)], sfx=[["sadtrombone", 0.6]]),
 B("En wat is in daai tas, Fransie?", "close:ma", [c("ma", "think", 1.4, -0.9, "frans"), c("frans", "hold", -0.4, 0.2, 30)], props=[["tas", "frans", 0]], by="ma"),
 B("Frans kyk na die tas. Hy het nog nie eers gekyk nie. Hy is te bang.", "push:frans", [c("frans", "hold", -0.4, 0.2, 30)], props=[["tas", "frans", 0]]),
 B("En deur Ma se kombuisvenster... sien hy die swart Mercedes. Reg voor die huis.", "chase:frans", [c("frans", "scared", -2.0, 2.6, 15)], set_="lane", props=[["merc", 0.6, 8.2, 90], ["golf", -4.6, 5.9, 90]], sfx=[["sting", 1.6]]),
 end(6)])

EP[6] = ("Die Polisie Dink Ek Is 'n Geheime Agent (Ep 6)",
 "Frans sluip by Ma se agterdeur uit, reg in die arms van Sersant Venter. Maar die sersant dink hy is 'n geheime agent. Episode 6 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("Frans sluip by Ma se agterdeur uit. Reg in die arms van die polisie.", "side", [c("frans", "sneak", -2.4, 1.0, 90), c("venter", "idle", 0.4, 1.4, "frans")], set_="lane", time="day", props=[["tas", "frans", 0]], panel=title(6), sfx=[["siren", 0.6]]),
 B("Sersant Venter. Twintig jaar in die diens. Nog nooit iets opgelos nie.", "low:venter", [c("venter", "proud", 0.4, 1.4, "frans"), c("frans", "shock", -1.4, 1.0, "venter")], lower=["SERSANT VENTER", "TWINTIG JAAR. NUL SAKE OPGELOS."]),
 B("Frans steek sy hande op en sê: Ek is onskuldig! Ek wou net 'n pastei koop!", "close:frans", [c("frans", "scared", -1.4, 1.0, "venter"), c("venter", "idle", 0.4, 1.4, "frans")]),
 B("Maar Sersant Venter salueer. En hy fluister: Ek verstaan, Agent. Jou geheim is veilig by my.", "close:venter", [c("venter", "proud", 0.4, 1.4, "frans"), c("frans", "idle", -1.4, 1.0, "venter")]),
 B("Frans verstaan *niks*.", "close:frans", [c("frans", "facepalm", -1.4, 1.0, "venter")], sfx=[["sadtrombone", 0.6]]),
 B("Die sersant eskorteer hom deur die stad. Met die sirene aan.", "track:frans", [c("frans", "walk2", -2.0, 0.6, "move", to=[2.0, 0.6]), c("venter", "walk2", -2.8, 0.2, "move", to=[1.2, 0.2])], set_="plaza", crowd=12, sfx=[["siren", 0.4], ["cheer", 1.4]]),
 B("Die mense skree: Golf-agent! Golf-agent! Golf-agent!", "crane:frans", [c("frans", "shock", 0, 0.6, 0), c("venter", "proud", -1.0, 0.2, 0)], crowd=12, sfx=[["cheer", 0.2]]),
 B("'n Kind hou 'n bord op: Ons is lief vir Frans.", "close:kind", [c("kind", "hold", 1.4, 1.8, "frans"), c("frans", "idle", 0, 0.6, "kind")], props=[["sign:ONS IS LIEF VIR FRANS", "kind", 0]], crowd=12),
 B("Toe storm Oom Koos deur die skare. Hy sê: Frans! Jy het nooit gesê jy is 'n spioen nie! Jy is *bevorder*!", "over:frans>koos", [c("frans", "shock", 0, 0.6, "koos"), c("koos", "cheer", -1.2, 1.8, "frans")], crowd=12),
 B("Frans sê: Oom Koos, ek is nie... Maar Oom Koos luister nie. *Niemand* luister vandag nie.", "close:frans", [c("frans", "shrug", 0, 0.6, "koos"), c("koos", "laugh", -1.2, 1.8, "frans")], crowd=12),
 B("Die geheimsinnige agent is in die middestad gesien. Bronne sê hy het die wêreld al drie keer gered.", "wide", [c("frans", "idle", 0, 0.6, 0)], crowd=12, by="nuus", panel=card("NUUS 9 · REGSTREEKS", "DIE GOLF-AGENT", ["HET DIE WÊRELD 3 KEER GERED"], RED, 0.6)),
 B("Drie keer. Frans het nog nooit eers sy belasting betyds ingedien nie.", "close:frans", [c("frans", "facepalm", 0, 0.6, 0)]),
 B("Toe buk Sersant Venter nader en fluister: Die Baas wil jou sien. Vanaand.", "over:frans>venter", [c("frans", "idle", 0, 0.6, "venter"), c("venter", "think", 0.9, 0.4, "frans")], crowd=0, sfx=[["sting", 2.4]]),
 B("Watter baas?", "push:frans", [c("frans", "shock", 0, 0.6, "venter"), c("venter", "idle", 0.9, 0.4, "frans")]),
 end(7)])

EP[7] = ("My Golf Het Iewers In Die Nag Gaan Staan (Ep 7)",
 "Middernag tussen Bloemfontein en nêrens gaan Frans se Golf staan. Toe stop die swart Mercedes. Episode 7 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("Elfuur in die aand. Iewers tussen Bloemfontein en nêrens. Die Golf het gaan staan.", "drone:16", [c("frans", "push", -1.2, -1.55, 90)], set_="pad", time="night", props=[["golf", 0.6, -1.4, 90]], panel=title(7), sfx=[["powerdown", 1.6]]),
 B("Frans stoot. Die Golf beweeg nie. Die Golf het besluit: genoeg is genoeg.", "side", [c("frans", "push", -1.2, -1.55, 90)], props=[["golf", 0.6, -1.4, 90]], sfx=[["sadtrombone", 2.4]]),
 B("Frans praat mooi met haar: Asseblief, ou meisie. Net nog tien kilometer.", "close:frans", [c("frans", "sad", -1.2, -1.55, 90)], props=[["golf", 0.6, -1.4, 90]]),
 B("Toe sien hy ligte in die donker. Twee ligte. *Duur* ligte.", "wide", [c("frans", "shock", -1.2, -1.55, -90)], props=[["golf", 0.6, -1.4, 90], ["merc", -30, L, 90, -9, L]], sfx=[["riser", 0.4]]),
 B("Frans duik in 'n sloot.", "side", [c("frans", "sprint", -1.2, -1.55, "move", to=[-1.6, -6.0])], props=[["golf", 0.6, -1.4, 90], ["merc", -9, L, 90]], sfx=[["whoosh", 0.4], ["impact", 1.2]]),
 B("Die Mercedes stop langs die Golf. Drie mans klim uit. Swart pakke. Donkerbrille. In die *nag*.", "wide", [c("baas", "idle", -4.0, 0.6, 0), c("swart1", "idle", -5.2, 1.0, 20), c("swart2", "idle", -2.8, 1.2, -20)], props=[["golf", 0.6, -1.4, 90], ["merc", -4.4, L, 90]], sfx=[["sting", 1.0]]),
 B("Die grootste een sê: Hy is hier iewers. Hy het die *trofee*.", "low:baas", [c("baas", "point", -4.0, 0.6, 0), c("swart1", "idle", -5.2, 1.0, "baas")], props=[["merc", -4.4, L, 90]], lower=["DIE BAAS", "GROOT. KWAAI. DONKERBRIL IN DIE NAG."]),
 B("In die sloot hou Frans sy asem op. Trofee? *Watter* trofee?", "close:frans", [c("frans", "cower", -1.6, -6.0, 180)]),
 B("Die tweede een sê: Baas, die kompetisie is môre. As ons nie die geld kry nie...", "close:swart1", [c("swart1", "scared", -5.2, 1.0, "baas"), c("baas", "idle", -4.0, 0.6, "swart1")]),
 B("Die Baas sê: Ons sal die geld kry. Al moet ons die hele Vrystaat omdop.", "close:baas", [c("baas", "proud", -4.0, 0.6, "swart1")]),
 B("Geld. Trofee. Kompetisie. Frans se kop draai.", "push:frans", [c("frans", "think", -1.6, -6.0, 180)]),
 B("Toe huil 'n jakkals in die veld. Die drie groot mans gil soos kinders.", "wide", [c("baas", "scared", -4.0, 0.6, 0), c("swart1", "cower", -5.2, 1.0, 20), c("swart2", "scared", -2.8, 1.2, -20)], props=[["golf", 0.6, -1.4, 90], ["merc", -4.4, L, 90]], sfx=[["scratch", 0.4], ["sting", 1.0]]),
 B("En hulle jaag weg. Met die Mercedes. Baie vinniger as tagtig.", "drone:16", [c("frans", "cower", -1.6, -6.0, 0)], props=[["golf", 0.6, -1.4, 90], ["merc", -4.4, L, 90, 20, L]], sfx=[["whoosh", 0.4]]),
 B("Frans klim uit die sloot. Hy draai die sleutel. En die Golf vat. Asof *niks* gebeur het nie.", "side", [c("frans", "drive", 0.6, -1.78, 90)], props=[GOLF], sfx=[["boing", 1.6]]),
 B("Hy kyk na die tas op die passasiersitplek. Dis tyd. Hy gaan dit *oopmaak*.", "front:frans", [c("frans", "drive", 0.6, -1.78, 90)], props=[GOLF], sfx=[["riser", 1.0]]),
 end(8, "baas", "point")])

EP[8] = ("Ek Het Eindelik Die Tas Oopgemaak... (Ep 8)",
 "Met sonop maak Frans eindelik die tas oop, en die inhoud verander alles. Episode 8 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("Sonop. Langs die pad. Frans staan voor die tas. Sy hande bewe.", "side", [c("frans", "scared", 0.2, 3.0, 0)], set_="pad", time="dawn", props=[["golf", -2.0, 4.4, 90], ["tas@0", 0.2, 3.7, 0]], panel=title(8)),
 B("Wat as dit 'n bom is? Wat as dit diamante is? Wat as dit... 'n *kop* is?", "close:frans", [c("frans", "cower", 0.2, 3.0, 0)], sfx=[["sting", 2.4]]),
 B("Hy tel tot drie. Een. Twee... Hy tel weer tot drie.", "push:frans", [c("frans", "think", 0.2, 3.0, 0)], sfx=[["sadtrombone", 2.6]]),
 B("Hy maak die tas oop.", "low:frans", [c("frans", "idle", 0.2, 3.0, 0)], acts=[["frans", "grab", 0.4]], props=[["tas:trofee@0", 0.2, 3.7, 0]], fx=[["flash", 0.9], ["glowat", 0.9, "0.2,0.1,3.7", "#ffcf3a", 2.0]], sfx=[["sparkle", 0.9]]),
 B("Binne-in is... 'n trofee. 'n Goue trofee. Met 'n *melktert* bo-op.", "close:frans", [c("frans", "shock", 0.2, 3.0, 0)], panel=card("IN DIE TAS", "'N MELKTERT-TROFEE", ["BLOEMFONTEIN SE BESTE MELKTERT"], "#e8b830", 1.0)),
 B("Die hele dag. Die Mercedes. Die helikopter. Die bokke. Alles... vir 'n *melktert-trofee*.", "crane:frans", [c("frans", "laugh", 0.2, 3.0, 0)], props=[["golf", -2.0, 4.4, 90], ["tas:trofee@0", 0.2, 3.7, 0]]),
 B("Frans lag so hard dat hy op die grond gaan sit.", "side", [c("frans", "sit", 0.2, 3.0, 0)], props=[["golf", -2.0, 4.4, 90], ["tas:trofee@0", 0.2, 3.7, 0]], sfx=[["boing", 1.4]]),
 B("Dit was 'n misverstand. 'n Reuse, malle misverstand. Die man by die vulstasie moes die trofee by die saal gaan aflewer.", "close:frans", [c("frans", "think", 0.2, 3.0, 0)]),
 B("Op die trofee staan: Bloemfontein Melktert Kompetisie. *Vandag*. Om twaalfuur.", "push:frans", [c("frans", "hold", 0.2, 3.0, 0)], props=[["trofee", "frans", 0]], panel=card("DIE TROFEE SÊ", "VANDAG · 12:00", ["DORPSAAL, BLOEMFONTEIN"], "#e8b830", 1.2)),
 B("Twaalfuur? Dis vandag! En *Ma* doen mee!", "close:frans", [c("frans", "shock", 0.2, 3.0, 0)], props=[["trofee", "frans", 0]], sfx=[["sting", 0.6]]),
 B("Frans gooi die tas in die Golf en ry. Hierdie keer vinniger as tagtig. Byna tagtig-en-een.", "side", [drive(-6, L, 8)], time="day", props=[GOLF], sfx=[["whoosh", 0.4]]),
 B("Vir die eerste keer vandag voel hy soos 'n regte held.", "front:frans", [drive(8, L, 18)], props=[GOLF], sfx=[["cheer", 1.0]]),
 B("Hy gaan die trofee terugbring. Hy gaan sien hoe Ma wen. En hy gaan vir hom 'n *pastei* koop.", "track:frans", [drive(18, L, 26)], props=[GOLF]),
 B("Maar agter 'n koppie, langs die pad, staan die swart Mercedes. En wag.", "wide", [c("swart2", "phone", 30, -7.6, 0)], props=[["merc", 32, -8.4, 60]], sfx=[["sting", 1.6]]),
 end(9, "swart2", "phone")])

EP[9] = ("Ek Het Die Melktert-Trofee Gered (Ep 9)",
 "Frans bring die trofee terug na die Bloemfontein Melktert Kompetisie, waar Ma meedoen. Maar daar wag 'n tweede swart tas. Episode 9 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("In die dorpsaal is Tannie Hettie op die rand van 'n senuwee-ineenstorting.", "push:hettie", [c("hettie", "scared", 0, 1.0, 0)], set_="saal", time="day", panel=title(9), lower=["TANNIE HETTIE", "VOORSITTER. BAIE GESTRES."]),
 B("Die trofee is weg! Die kompetisie begin oor tien minute en die trofee is *weg*!", "close:hettie", [c("hettie", "shout", 0, 1.0, 0)], by="hettie", sfx=[["alarm", 1.4]]),
 B("Ma staan by haar melktert. Sy is reg. Sy was nog nooit in haar lewe so reg nie.", "low:ma", [c("ma", "proud", -4.2, 1.6, 30)]),
 B("Toe bars Frans by die deur in. Met 'n swart tas. En sweet op sy voorkop.", "wide", [c("frans", "sprint", 0, 9, "move", to=[0, 3.4]), c("hettie", "shock", 0, 1.0, 0)], props=[["tas", "frans", 0]], sfx=[["impact", 0.2]]),
 B("Hy maak die tas oop en sê: Tannie Hettie! Ek het Tannie se trofee!", "over:frans>hettie", [c("frans", "hold", 0, 3.0, "hettie"), c("hettie", "shock", 0, 1.0, "frans")], props=[["trofee", "frans", 0]], fx=[["glowat", 1.0, "0,1.0,3.2", "#ffcf3a", 2.0]], sfx=[["sparkle", 1.0]]),
 B("Die Golf-agent! Hy het die trofee *gered*!", "close:hettie", [c("hettie", "cheer", 0, 1.0, "frans"), c("frans", "hold", 0, 3.0, "hettie")], props=[["trofee", "frans", 0]], by="hettie", sfx=[["cheer", 0.6]]),
 B("Die hele saal juig. Ma huil. Sy vertel vir almal: Dis my seun daai!", "crane:frans", [c("frans", "proud", 0, 3.0, 0), c("ma", "cry", -2.0, 2.6, "frans"), c("hettie", "clap", 0.8, 1.6, "frans")], crowd=10, sfx=[["cheer", 0.4]]),
 B("Dis my Fransie! Hy was nog altyd so slim!", "close:ma", [c("ma", "cheer", -2.0, 2.6, "frans"), c("frans", "proud", 0, 3.0, "ma")], by="ma"),
 B("Frans voel goed. Vir een oomblik is alles reg.", "close:frans", [c("frans", "proud", 0, 3.0, 0)]),
 B("Snaaks. Die prysgeld het vanoggend al hier aangekom. In 'n swart tas. Net soos joune.", "over:frans>hettie", [c("frans", "idle", 0, 3.0, "hettie"), c("hettie", "think", 0.8, 1.6, "frans")], by="hettie"),
 B("Frans frons. 'n *Tweede* swart tas?", "close:frans", [c("frans", "think", 0, 3.0, "hettie")], sfx=[["sting", 1.0]]),
 B("Op die verhoog, langs die mikrofoon, staan 'n tweede swart tas. Presies dieselfde.", "push:frans", [c("frans", "shock", 0, 0.4, 180)], props=[["tas@0.88", 1.2, -4.4, 0], ["trofee@1.92", 1.8, -4.6, 0]], sfx=[["riser", 0.6]]),
 B("En in Frans se kop begin 'n alarm lui.", "close:frans", [c("frans", "scared", 0, 0.4, 180)], sfx=[["alarm", 0.6]]),
 B("Langs hom op die tafel lê 'n pastei. Hy reik daarna...", "side", [c("frans", "idle", -4.0, 1.2, -60)], props=[["pastei@0.84", -5.0, 0.6, 0]], acts=[["frans", "grab", 1.8]]),
 B("...en toe lui sy foon.", "close:frans", [c("frans", "phone", -4.0, 1.2, 0)], panel=card("WHATSAPP · ONBEKENDE NOMMER", "INKOMENDE OPROEP", [], RED, 0.4), sfx=[["alarm", 0.4]]),
 end(10)])

EP[10] = ("Frans, Jy Het Die Verkeerde Tas (Ep 10)",
 "Net toe Frans dink alles is verby, lui sy foon weer. En voor hom staan drie mans in swart pakke. Episode 10 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("Frans antwoord. 'n Diep stem sê: Frans. Jy het die *verkeerde tas*.", "close:frans", [c("frans", "phone", -4.0, 1.2, 0)], set_="saal", time="day", panel=card("ONBEKENDE NOMMER", "FRANS, JY HET DIE VERKEERDE TAS.", [], RED, 1.6), sfx=[["sting", 1.8]]),
 B("Frans kyk stadig op.", "push:frans", [c("frans", "shock", -4.0, 1.2, 0)], panel=title(10)),
 B("Daar staan drie mans in swart pakke. Reg voor hom.", "wide", [c("baas", "idle", -3.6, 3.4, "frans"), c("swart1", "idle", -4.8, 3.8, "frans"), c("swart2", "idle", -2.4, 3.8, "frans"), c("frans", "shock", -4.0, 1.2, "baas")], sfx=[["impact", 0.4]]),
 B("Frans sê: Ag nee, bliksem. Ek het nie eers my pastei gekry nie.", "close:frans", [c("frans", "despair", -4.0, 1.2, "baas"), c("baas", "idle", -3.6, 3.4, "frans")], sfx=[["sadtrombone", 2.4]]),
 B("Die Baas sê: Die tas op die verhoog. Dis *ons* s'n. Daar is een miljoen rand in.", "low:baas", [c("baas", "point", -3.6, 3.4, "frans"), c("frans", "idle", -4.0, 1.2, "baas")]),
 B("Frans sluk en sê: Maar dis die prys vir die beste melktert.", "close:frans", [c("frans", "scared", -4.0, 1.2, "baas"), c("baas", "idle", -3.6, 3.4, "frans")]),
 B("Die Baas sê: Nie meer nie.", "close:baas", [c("baas", "proud", -3.6, 3.4, "frans")], sfx=[["sting", 0.8]]),
 B("Welkom, menere! Kom proe gerus! Die kompetisie begin nou!", "wide", [c("hettie", "cheer", -1.4, 2.4, "baas"), c("baas", "shock", -3.6, 3.4, "hettie"), c("frans", "idle", -4.0, 1.2, "hettie")], by="hettie"),
 B("Die drie mans kyk vir mekaar. Hulle kan nie die tas vat met tweehonderd tannies wat kyk nie.", "crane:baas", [c("baas", "think", -3.6, 3.4, "swart1"), c("swart1", "shrug", -4.8, 3.8, "baas"), c("swart2", "shrug", -2.4, 3.8, "baas")], crowd=10),
 B("So gaan sit hulle. Op die voorste ry. Tussen die tannies. Met hulle donkerbrille op.", "wide", [c("baas", "sit", -0.8, 2.0, 180), c("swart1", "sit", -1.8, 2.0, 180), c("swart2", "sit", 0.2, 2.0, 180)], crowd=10, sfx=[["boing", 2.0]]),
 B("Frans moet daai tas kry voordat *hulle* dit kry.", "close:frans", [c("frans", "think", -4.0, 1.2, 160)]),
 B("Fransie! Kom sit! Hulle gaan nou die wenner aankondig!", "close:ma", [c("ma", "cheer", -4.6, 2.6, "frans"), c("frans", "idle", -4.0, 1.2, "ma")], by="ma"),
 B("Die beoordelaars proe. Hulle knik. Hulle skryf. Hulle proe weer.", "side", [c("venter", "eat", 5.0, 1.6, -90), c("koos", "eat", 5.6, 2.4, -90)], props=[["melktert@0.86", 5.5, 0.5, 0]], lower=["DIE BEOORDELAARS", "SERSANT VENTER EN OOM KOOS"]),
 B("En die wenner van die Bloemfontein Melktert Kompetisie is...", "low:hettie", [c("hettie", "proud", 1.8, -5.1, 0, y=0.82)], props=[["tas@1.92", 1.2, -4.6, 0]], by="hettie", sfx=[["riser", 0.6]]),
 B("Frans hou sy asem op. En die mans in swart... staan stadig op.", "wide", [c("baas", "idle", -0.8, 2.0, 180), c("swart1", "idle", -1.8, 2.0, 180), c("swart2", "idle", 0.2, 2.0, 180), c("frans", "scared", -4.0, 1.2, 160)], sfx=[["sting", 1.6]]),
 end(11, "baas", "proud")])

EP[11] = ("Ma Het Die Melktert Kompetisie Gewen... En 'n Miljoen Rand (Ep 11)",
 "Ma wen die melktert kompetisie, maak die prys oop, en die mans in swart storm die verhoog. Episode 11 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("...Mevrou Botha! Met haar wêreldberoemde melktert!", "low:hettie", [c("hettie", "cheer", 1.8, -5.1, 0, y=0.82)], set_="saal", time="day", crowd=10, by="hettie", panel=title(11), sfx=[["cheer", 1.0]]),
 B("Ma gil. Sy hardloop op die verhoog. Sy druk Tannie Hettie amper plat.", "wide", [c("ma", "sprint", -2.0, 1.6, "move", to=[0.4, -4.6]), c("hettie", "cheer", 1.8, -5.1, 0, y=0.82)], crowd=10, sfx=[["cheer", 0.4]]),
 B("Hier is jou trofee! En jou prysgeld!", "close:hettie", [c("hettie", "proud", 1.8, -5.1, "ma", y=0.82), c("ma", "cheer", 0.6, -5.0, "hettie", y=0.82)], props=[["tas@1.92", 1.2, -4.6, 0]], by="hettie"),
 B("Ma maak die tas oop. Voor *almal*.", "push:ma", [c("ma", "hold", 0.6, -5.0, 0, y=0.82)], props=[["tas:geld", "ma", 0]], fx=[["flash", 1.0], ["glowat", 1.0, "0.6,1.8,-4.7", "#7ab07a", 2.0]], sfx=[["sparkle", 1.0]]),
 B("Hemel. Dis baie geld vir 'n melktert.", "close:ma", [c("ma", "shock", 0.6, -5.0, 0, y=0.82)], props=[["tas:geld", "ma", 0]], by="ma", panel=card("PRYSGELD", "R1 000 000", ["VIR 'N MELKTERT?"], "#58c06c", 0.6)),
 B("Die mans in swart storm die verhoog. Die tannies gil.", "wide", [c("baas", "sprint", -0.8, 2.0, "move", to=[0.2, -2.6]), c("swart1", "sprint", -1.8, 2.0, "move", to=[-1.2, -2.6]), c("ma", "scared", 0.6, -5.0, 0, y=0.82)], crowd=10, sfx=[["scratch", 0.3], ["sting", 0.8]]),
 B("Die Baas gryp die tas uit Ma se hande.", "side", [c("baas", "idle", 0.2, -4.4, "ma", y=0.82), c("ma", "shock", 0.6, -5.0, "baas", y=0.82)], acts=[["baas", "grab", 0.6]], props=[["tas:geld", "baas", 0]], fx=[["shake", 0.7]], sfx=[["impact", 0.7]]),
 B("Hei! Dis myne! Ek het daarvoor *gebak*!", "close:ma", [c("ma", "shout", 0.6, -5.0, "baas", y=0.82)], by="ma"),
 B("En Ma gooi haar melktert. Reg in die Baas se gesig.", "wide", [c("ma", "idle", 0.6, -5.0, "baas", y=0.82), c("baas", "hold", 0.2, -4.0, "ma", y=0.82)], acts=[["ma", "toss", 0.5], ["baas", "fall", 1.3]], props=[["tas:geld", "baas", 0]], sfx=[["whoosh", 0.6], ["impact", 1.2], ["boing", 1.5]]),
 B("Hy kan niks sien nie. Sy donkerbril is vol *vla*.", "close:baas", [c("baas", "struggle", 0.2, -2.8, 0)], props=[["tas:geld", "baas", 0]], sfx=[["sadtrombone", 1.4]]),
 B("Maar hulle hardloop. Met die tas. Uit die deur uit. Na die swart Mercedes.", "side", [c("baas", "sprint", 0.2, -2.0, "move", to=[0.4, 9]), c("swart1", "sprint", -1.2, -2.0, "move", to=[-0.8, 9])], props=[["tas:geld", "baas", 0]], crowd=10, sfx=[["whoosh", 0.4]]),
 B("Frans kyk vir Ma. Ma kyk vir Frans.", "over:frans>ma", [c("frans", "idle", 0, 1.4, "ma"), c("ma", "angry" if False else "point", 0.4, -0.4, "frans")], crowd=10),
 B("Wel? Waarvoor wag jy? Gaan haal my geld!", "close:ma", [c("ma", "point", 0.4, -0.4, "frans")], by="ma"),
 B("Frans en Ma spring in die Golf. Die jaagtog is weer aan. Maar hierdie keer jaag *Frans*.", "side", [drive(-6, L, 6), c("ma", "sit", -6, L + 0.76, 90, to=[6, L + 0.76])], set_="pad", props=[GOLF, ["merc", 8, L, 90, 22, L]], sfx=[["whoosh", 0.4]]),
 B("Ry vinniger, Fransie!", "front:frans", [drive(6, L, 14), c("ma", "sit", 6, L + 0.76, 90, to=[14, L + 0.76])], props=[GOLF], by="ma"),
 B("Frans skree: Ma, sy ry net *tagtig*!", "front:frans", [drive(14, L, 22), c("ma", "sit", 14, L + 0.76, 90, to=[22, L + 0.76])], props=[GOLF], sfx=[["sadtrombone", 1.6]]),
 end(12, "ma", "point")])

EP[12] = ("Die Dag Toe Almal Vir Frans Gesoek Het (Ep 12 FINALE)",
 "Die finale: een Mercedes, een Citi Golf en een baie kwaai ma. Kry Frans eindelik sy pastei? Episode 12 van Die Dag Toe Almal Vir Frans Gesoek Het.", [
 B("Die finale jaagtog. Een Mercedes. Een Citi Golf. En een *baie* kwaai ma.", "drone:26", [drive(-10, L, 6), c("ma", "sit", -10, L + 0.76, 90, to=[6, L + 0.76])], set_="pad", time="day", props=[GOLF, ["merc", 0, L, 90, 16, L]], panel=title(12, True)),
 B("Regstreeks! Die Golf-agent jaag nou die skurke! En sy ma is saam!", "drone:18", [drive(6, L, 16), c("ma", "sit", 6, L + 0.76, 90, to=[16, L + 0.76])], props=[GOLF, ["heli@9", 0, -6, 90, 14, -5]], by="nuus", panel=card("NUUS 9 · REGSTREEKS", "DIE GOLF-AGENT SLAAN TERUG", ["MET SY MA"], RED, 0.6), sfx=[["whoosh", 0.4]]),
 B("Toe gebeur 'n wonderwerk. Die Mercedes ry stadiger. Want die Baas kan niks sien nie. Daar is *melktert* op die voorruit.", "front:frans", [drive(16, L, 24), c("ma", "sit", 16, L + 0.76, 90, to=[24, L + 0.76])], props=[GOLF, ["merc", 30, L, 90, 32, L]]),
 B("Die Mercedes swaai van die pad af... reg in *dieselfde* trop bokke in.", "wide", [c("swart1", "shock", 36, -8, 0)], props=[["merc", 32, L, 150, 35, -6]] + goats(34.5, -8.5), sfx=[["impact", 1.2], ["boing", 1.6]]),
 B("En toe kom Sersant Venter. Met die sirene aan. Vir die eerste keer in twintig jaar *los hy iets op*.", "low:venter", [c("venter", "heropose", 33, -4.4, 0)], props=[["merc", 35, -6, 150]] + goats(34.5, -8.5), sfx=[["siren", 0.3], ["cheer", 2.6]]),
 B("Die mans in swart word gearresteer. Die bokke kyk tevrede toe.", "wide", [c("baas", "struggle", 34, -4.6, 0), c("swart1", "sad", 35.4, -4.4, 0), c("venter", "proud", 32.8, -4.0, "baas")], props=[["merc", 35, -6, 150]] + goats(34.5, -8.5)),
 B("Sersant Venter salueer en sê: Goeie werk, Agent.", "over:frans>venter", [c("frans", "idle", 31.6, -2.6, "venter"), c("venter", "proud", 32.8, -4.0, "frans")]),
 B("Frans sê: Ek is nie 'n agent nie. Ek werk by 'n hardewarewinkel.", "close:frans", [c("frans", "shrug", 31.6, -2.6, "venter")]),
 B("Die geld kan julle hou. Ek het my trofee. En ek het my seun.", "side", [c("ma", "hug", 30.6, -2.6, "frans"), c("frans", "hug", 31.2, -2.6, "ma")], by="ma", sfx=[["sparkle", 1.6]]),
 B("Op Hoffmanplein wag die hele Bloemfontein. Hulle juig vir die Golf-agent.", "crane:frans", [c("frans", "proud", 0, 0.6, 0), c("ma", "cheer", -1.2, 0.8, 0), c("koos", "clap", 1.2, 1.0, 0), c("kind", "cheer", 0.6, 1.8, 0)], set_="plaza", crowd=14, fx=[["confetti", 0.4]], sfx=[["cheer", 0.2]]),
 B("Een pastei, my skat? Op die huis. Vir die held.", "push:frans", [c("frans", "idle", 2.4, -3.6, 0)], set_="vulstasie", crowd=0, by="tannie"),
 B("En eindelik... *eindelik*... kry Frans sy pastei.", "close:frans", [c("frans", "eat", 2.4, -3.6, 0)], fx=[["glowat", 0.6, "2.4,1.2,-3.3", "#ffcf3a", 2.0]], sfx=[["sparkle", 0.6], ["cheer", 2.0]]),
 B("Dit was die beste pastei van sy *lewe*.", "orbit:frans", [c("frans", "eat", 2.4, -3.6, 0)]),
 B("Toe gaan sy foon weer af.", "close:frans", [c("frans", "phone", 2.4, -3.6, 0)], panel=card("WHATSAPP · ONBEKENDE NOMMER", "GOEIE WERK, FRANS.", ["JOU VOLGENDE OPDRAG BEGIN MÔRE."], WA, 0.6), sfx=[["sting", 0.8]]),
 B("Frans sê: Ag nee, bliksem.", "push:frans", [c("frans", "facepalm", 2.4, -3.6, 0)], sfx=[["sadtrombone", 1.2]]),
 {"set": "lane", "time": "day", "cam": "end", "crowd": 0, "cast": [["frans", "proud", 0, 0, 0]], "say": "Seisoen twee kom binnekort. Volg sodat jy dit nie mis nie.",
  "panel": {"type": "end", "season2": True, "line1": "SEISOEN 2", "line2": "KOM BINNEKORT", "follow": "VOLG VIR SEISOEN 2"}}])

base = {'zapcast': 'idle', 'toss': 'idle', 'grab': 'idle'}
for n, (t, d, beats) in EP.items():
    for b in beats:
        for cc in b.get('cast', []):
            if cc[1] == 'happy': cc[1] = 'proud'
            if cc[1] in base:
                act = cc[1]; cc[1] = base[act]; b.setdefault('acts', []).append([cc[0], act, 0.4])
    json.dump({"ep": n, "title": t, "description": d, "beats": beats}, open(os.path.join(D, f"ep{n:02d}.json"), "w"), indent=1, ensure_ascii=False)
    print(n, len(beats), sum(len(b["say"].split()) for b in beats))
