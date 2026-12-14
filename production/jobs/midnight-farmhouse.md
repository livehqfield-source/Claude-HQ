STATUS: DONE

# Midnight Archives · "The Abandoned Farmhouse" (15 Shorts, @midnightarchiveslive)

## Status (3 Dec 2026: all 15 parts uploaded; 11-15 uploaded at ~02:40 UTC as private drafts, Content Queue #37-#41, awaiting owner approval)

### Earlier status (2 Dec 2026, ~05:45 UTC)
- Parts 1-10: SCHEDULED on YouTube (owner approved 1-3 and asked us on 2 Dec to approve 4-10), HQ Content Queue #6-#15, 3-12 Dec at 20:00 SAST (made by the first session; its code and
  scripts were lost, the story below was recovered from the drafts' titles, descriptions and YouTube auto-captions).
- Parts 11-15: scripts done, renderer done (`production/horror/`), all five RENDERED (47-60 s) to
  `production/out/fh/part-NN.mp4` (+ stills/preview in `out/fh/sNN/`). Not committed (85-110 MB each).
- Upload of Part 11 refused on 2 Dec at ~05:45 again at ~06:40 and ~10:40 UTC: YouTube `uploadLimitExceeded` (daily upload cap; yesterday's 10 uploads were at ~01:15-01:35 UTC 2 Dec). Nothing uploaded yet.
- **Next step**: check the Content Queue (no Part 11-15 titles yet), then upload in order, stopping on uploadLimitExceeded:
  `python3 horror/publish_story.py --part horror/parts/part-11.json --video out/fh/part-11.mp4 --preview out/fh/s11/preview.txt --publish-at 2026-12-13T18:00:00+00:00`
  (12 → 2026-12-14T18:00Z, 13 → 15th, 14 → 16th, 15 → 17th). After the first upload, check the queue item's publish_local
  says 20:00 on the right day (publish_story.py sends publish_at; fix the item if the HQ ignored it). Leave 11-15 as drafts for the owner to approve unless they ask again.
  If `out/fh/` is gone (new container): `cd production && npm ci && pip install kokoro-onnx soundfile` then
  `node horror/render.mjs --part horror/parts/part-NN.json --out out/fh/part-NN.mp4 --stills out/fh/sNN` (~6 min each).

| Part | Title | Queue # | YouTube | Slot |
|---|---|---|---|---|
| 1 | We Found Photos of Ourselves in an Abandoned Farmhouse (Part 1) | 6 | uIuZKSaV_80 | Thu 3 Dec 20:00 |
| 2 | The Photo Showed Something That Happened 9 Days Ago | 7 | 7SFFLf-Hub4 | Fri 4 Dec 20:00 |
| 3 | The Table Was Set for Four. There Were Four of Us. | 8 | zsS_1SgV9ew | Sat 5 Dec 20:00 |
| 4 | We Ran Outside and Our Car Was Gone | 9 | LeehYRGycc8 | Sun 6 Dec 20:00 |
| 5 | Every Bedroom Had One of Our Names on the Door | 10 | FxaEJRf0woM | Mon 7 Dec 20:00 |
| 6 | The Family Album Ended With Us | 11 | rT2qqKQLYsk | Tue 8 Dec 20:00 |
| 7 | 40 Photos Appeared on My Friend's Phone | 12 | 4cQOT9IrIV4 | Wed 9 Dec 20:00 |
| 8 | The Barn Behind the Farmhouse Was Full of Photos | 13 | hVqEEhPzAms | Thu 10 Dec 20:00 |
| 9 | The Rules Were Written on a Chalkboard | 14 | PnuziwEa8lI | Fri 11 Dec 20:00 |
| 10 | Then My Mom Texted: Dinner's Ready | 15 | _Jakmv2aWBc | Sat 12 Dec 20:00 |
| 11 | The Kitchen Light Came On After 18 Years (private draft, awaiting approval) | 37 | lCJH9IUzBd0 | Sun 13 Dec 20:00 |
| 12 | My Mom's Voice Called Me From Inside (private draft, awaiting approval) | 38 | rb5__9WWpxM | Mon 14 Dec 20:00 |
| 13 | The Photo of Us Was Still Developing (private draft, awaiting approval) | 39 | pPV0VkUTOSg | Tue 15 Dec 20:00 |
| 14 | My Best Friend Was Inside the Photograph (private draft, awaiting approval) | 40 | nVkt3doXR28 | Wed 16 Dec 20:00 |
| 15 | This Is How We Got Out (Part 15, Final) (private draft, awaiting approval) | 41 | Z-bKNPcj1jA | Thu 17 Dec 20:00 |

## Next series
Pitched on 2 Dec: "Room 9" (night-shift motel), see `production/jobs/midnight-motel.md`. Starts 18 Dec 20:00.

## Series bible
Dramatised, fictional horror story told first person ("this happened to my friends and me"). No real people/places.

**Cast**
- **Wes** (narrator), 17 that October. Lives in a one-storey house with his mom and dad (dad's chipped blue coffee mug).
  Always closes his bedroom door.
- **Theo**, Wes's best friend. Broke his wrist skateboarding 9 days before: wears a cast. Skateboard hangs in his garage.
  The rationaliser ("it's a prank").
- **Juny**, steady, notices things; has a camera. Went back inside for it in Part 4.
- **Mara**, Juny's cousin; turns 17 "next Friday" (cake with red letters "MARA 17").

**Place**: the old **Ashgrove farmhouse**, end of a gravel road outside their (unnamed) town, empty for 18 years.
Living-room wall of family photo frames; kitchen; upstairs bedrooms with hand-painted name signs; big bedroom with a
damp leather family album; attic window; mudroom back door; behind the house a **barn** with a red-lit **darkroom**
(strings of drying prints) and a **chalkboard**. Fog rolls in; their car "disappears".

**The thing in the house** is never seen. It is a camera that is also the house: it photographs whoever comes in,
learns them picture by picture, and "develops" them until they belong to it. Sounds: soft click + whirr of an old
instant camera, a white flash, the smell of just-blown-out birthday candles.

**The chalkboard rules (Part 9)**
1. It photographs whoever comes in.  2. Every picture it knows you better.  3. If a picture shows you home, you are home.
Scratched below by other hands: "We let it finish." + four sets of initials. Newest line in fresh chalk: "Wes. Don't look at the next one."

**History**: a farming family (mother, father, two kids). 18 years ago the kids in the album "changed" into four
teenagers (two boys, two girls) who came on a dare and "let it finish". Nothing since, until the last album page:
our four on the porch, captioned "new children".

**Story so far (Parts 1-10)**
1. Dare; photo wall; a photo of the four at this kitchen table, date stamp last Sunday.
2. Theo's cast is in the photo (broke wrist 9 days ago); old dusty frames, brand-new prints; Mara's birthday cake photo.
3. Table set for four; four clean chairs, seat still warm; a Polaroid develops on the fridge: the four, taken from behind, now.
4. Doorway empty; run out; thick fog, car gone; Juny missing (went back for her camera); click-whirr + flash upstairs.
5. Name signs on the doors (Theo, Mara, Juny, Wes); Theo's real skateboard; Juny holds a photo of herself aged ~40: "Juny still here".
6. Album: farming family, then four teenagers 18 years ago; last page the four of us: "new children".
7. Theo's phone (no signal) gets 40 photos of each of them asleep at home; deleting one makes two; last one: someone in the attic window.
8. Out the back door to the barn: a darkroom, red light, hundreds of drying photos of them.
9. Photos go back years (Wes's 6th birthday from the hallway); the chalkboard rules.
10. Next photo: Wes's own kitchen, his mom staring at the camera, a photo of the farmhouse on their fridge. Text from
    Mom: "Dinner's ready. Come downstairs." (one-storey house). The farmhouse kitchen light comes on for the first time in 18 years.

**Plan for 11-15 (the ending)**
11. They run for the road; the fog loops them back to the front porch; door open; Mom's voice from inside: "Wes, honey. Dinner."
12. It learned Mom from photos. Through the kitchen window: five plates; the four teenagers from 18 years ago sit at the
    table, backs turned. Theo's phone: a photo of the four of US at that table, still developing.
13. The photo keeps resolving (Mara's feet go cold; in the photo she has no shoes). Juny: photos only develop in the dark,
    undeveloped prints die in light. They run for the darkroom with every light on full; the barn doors slam from inside.
14. Forced in: Theo is gone, now a fresh print on the string, hand pressed against the inside of the photo. They flood the
    darkroom with flashlights/phone flashes; hundreds of prints bleach white, Theo's just stops half-finished. Theo's voice
    from the kitchen. Wes goes into the house alone.
15. Camera on the table aimed at the empty chair (his). The old four sit around frozen Theo, faces always in shadow.
    Wes uses rule 3 against it: holds up the phone photo of Theo asleep in his own bed ("if a picture shows you home, you
    are home"), turns the camera on the house and fires the flash: the whole house overexposes white. Wes wakes in bed,
    door closed; three texts at the same minute: everyone home. In daylight the wall is empty but one frame: the four
    kids from 18 years ago by the road, smiling, finally going home. Last line: "I still close my bedroom door every night. Always."

## Scripts (Parts 11-15)
Each line = one narration line + one shot. Source of truth: `production/horror/parts/make_parts.py` (writes part-NN.json; Part 15 lines were trimmed there to fit 60 s).

### Part 11 · The Kitchen Light Came On After 18 Years
The kitchen light came on. In a house that had no power for eighteen years. / We watched it from the barn doorway,
through the fog. Yellow. Warm. Like somebody was home. / Theo said no. We are not going back in there. We find the road. /
So we ran. Past the barn, through the wet grass, flashlights bouncing, nobody looking back. / The fog got thicker. Then
the ground turned to gravel. The road. We'd found the road. / Mara laughed. That broken kind of laugh, when you think it's
over. / Then my light hit wood. Steps. A porch. / We were at the front door of the farmhouse. We ran in a straight line,
and it brought us back. / The door was open now. Warm light. The smell of birthday candles. / And from inside, in my mom's
voice, someone called. Wes, honey. Dinner. / Part twelve, tomorrow.

### Part 12 · My Mom's Voice Called Me From Inside
My mom's voice called me from inside a house she has never been in. / Wes, honey. Dinner. Exactly how she says it. Every
night of my life. / Theo grabbed my jacket with his good hand. Don't. It's using her. It learned her from the photos. /
Every picture, it knows you better. And it had a picture of my mom. / Juny pointed her light at the kitchen window. The
table was set. Five plates now. / And there were people sitting at it. Four of them. Backs to us. Perfectly still. / Two
boys, two girls. Their clothes were old. Like from eighteen years ago. / The kids from the album. The ones who let it
finish. / Then Theo's phone buzzed. One new photo. / That kitchen table, and four more people sitting at it. Us. Smiling.
And the picture was still developing. / Part thirteen, tomorrow.

### Part 13 · The Photo of Us Was Still Developing
The photo of us at that table was only half there. And every second, it got clearer. / First the plates. Then our jackets.
Then our hands on the table, like we'd been sitting there for years. / Mara whispered, my feet are cold. Like I'm not
wearing shoes. / In the photo, she wasn't. / Rule three. If a picture shows you home, you are home. When it finished, we'd
be at that table. Forever. / Then Juny said the thing that saved us. Photos only develop in the dark. / The barn. The
darkroom. That red light. That's where it finishes them. / And undeveloped pictures die in the light, Theo said. We just
need light. / So we ran for the barn. Four flashlights. Every one on full. / We were three steps away when the barn doors
slammed shut. From the inside. And through the cracks, everything glowed red. / Part fourteen, tomorrow.

### Part 14 · Theo Was Inside the Photograph
We forced the barn doors open. And there were only three flashlights. / Theo was gone. One second he was right beside me.
Then a flash. Then nothing. / Mara found him first. On the string. A fresh print, still wet. / Theo at the kitchen table.
His cast on his wrist. And his hand pressed flat against the inside of the photo. / Juny ripped the black cloth off the
windows. No moon. Just fog. / So we made our own daylight. Three flashlights, three phone flashes, pointed at every string. /
And the photos started dying. Our faces bleaching out, going white, one after another. Hundreds of them. / Every one
except Theo's. His just stopped. Half finished. / Then from across the yard, Theo's voice, from the kitchen. Wes. Please.
It's almost done with me. / I told the girls to keep the lights on the photos. And I walked back into that house alone. /
Part fifteen, the final part, tomorrow.

### Part 15 · This Is How We Got Out (final)
The camera was on the kitchen table. Pointed at the only empty chair. Mine. / Theo sat across from it, frozen mid-word.
Around him, the four kids from the album. Their faces stayed dark, wherever I pointed my light. / The camera clicked.
Whirred. Waiting for me to sit down. / I didn't sit. I held up Theo's phone. Forty photos it took of us. Each of us asleep
in our own beds. / Rule three. If a picture shows you home, you are home. / I held Theo's photo right in front of his eyes.
Then I turned the camera around, at the house, and pressed the button. / The flash didn't stop. White, everywhere. Like the
whole house was a photo left out in the sun. / I woke up in my bed. Door closed. Three texts, all at the same minute.
Theo. Mara. Juny. We were all home. / We drove back in daylight. The photo wall was empty. Except one frame. Four kids from
eighteen years ago, by the road. Smiling. Finally going home. / I still close my bedroom door every night. Always.

## Backend note (9 Dec 2026; moved 14 Dec)
**14 Dec: HQ Live moved to Cloudflare: https://hqlive.hq-live-639.workers.dev (same API, same data; key injected by the proxy). Render is suspended.**
The old HQ (live-hq.onrender.com) is suspended. The owner's new backend is **https://livehq-j0ak.onrender.com**
(API key saved as a network secret; the proxy injects it). Useful endpoints: GET /api/me, /api/brands, /api/accounts,
/api/posts, /api/analytics. Midnight Archives = brand `br_wjUwJ9o7ouL4` (YouTube + TikTok accounts connected).
On 9 Dec it had farmhouse parts 1-6 published and 7-10 scheduled (9-12 Dec 18:00 UTC). Parts 11-15 (YouTube private
drafts lCJH9IUzBd0, rb5__9WWpxM, pPV0VkUTOSg, nVkt3doXR28, Z-bKNPcj1jA) are NOT in the new backend yet.
- 9 Dec: owner asked to finish the story. Parts 11-15 re-uploaded and scheduled through HQ Live
  (`production/horror/queue_hqlive.py`): posts po_WFsXasn_fAT0, po_nYpynXrVbFWU, po_fccNB3rDl74y, po_gdMd5HU-9kcr,
  po_9Nqu2uiRs3sL; YouTube QehtYjpULsY, ZZ336448Zaw, KLuJ9RkJ0XQ, _K6Zamca8lA, nAw2k0kfrXs (private until 13-17 Dec
  18:00 UTC). The 2 Dec private drafts (lCJH9IUzBd0 etc.) are unused duplicates and stay private.
