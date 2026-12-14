# Midnight Archives · "Room 9" (18 Dec 2026 - 1 Jan 2027)

## Status (9 Dec 2026)
- FORMAT CHANGED after the 9 Dec channel review (owner's choice): 15 STANDALONE night-shift stories, each a complete
  scare with its own twist, same motel (the Lowmoor Motor Lodge), same narrator (Kai). Source of truth:
  `production/horror/parts/make_motel.py` (writes motel-NN.json). New sets in `production/horror/motel.ts`.
- Schedule: Night 1 on Fri 18 Dec ... Night 15 on Fri 1 Jan, 20:00 SAST (18:00 UTC), via HQ Live
  (`production/horror/queue_hqlive.py`, brand br_wjUwJ9o7ouL4).
- 9 Dec: all 15 episodes rendered (32-45 s) to production/out/m9/ep-NN.mp4 (not committed; ~5 min each to re-render).
  Nights 1-5 uploaded and SCHEDULED for 18-22 Dec 20:00 SAST (posts po_LGlJ3eNes3D-, po_FstyqbwUf8-q, po_a0XhIMRSHdMi,
  po_AZmJshUv6HG3, po_3XDQ6ekEQ8Zy). Nights 6-15: YouTube said the channel hit its daily upload limit; their posts exist
  as DRAFTS (23 Dec - 1 Jan) with no video yet. Next: re-run queue_hqlive.py for 6-15 after ~21:20 UTC on 10 Dec
  (a reminder is set); it reuses the draft posts and schedules each once its video is in.
- 10 Dec 21:30 UTC: nights 6-15 uploaded and SCHEDULED (23 Dec - 1 Jan). All 15 Room 9 nights are queued. Next series
  must start Sat 2 Jan 2027.
- The serial outline below is superseded (kept for reference).


## Status (2 Dec 2026)
- Pitched; bible, 15-part outline and scripts for parts 1-3 written. Nothing rendered yet.
- Starts the day after the farmhouse finale: Part 1 on **Fri 18 Dec 20:00 SAST**, then daily to Part 15 on Fri 1 Jan.
- Next step: write scripts 4-15; add motel sets to `production/horror/scene.ts` (motel exterior with a flickering
  neon sign in fog, reception desk with bell/ledger/rotary phone, outdoor walkway of numbered doors; reuse corridor,
  phone, photo and bedroom sets); render parts 1-7 so the queue stays 7 days ahead; upload as private drafts.

## Pitch
A first-person, "this happened to me" story about a 19-year-old who takes the night shift at a quiet roadside
motel. Every night at 3:07 a.m. the bell rings, and a guest with no name checks into Room 9. Room 9 has been
boarded up for years. The hook works across 15 days: the same moment every night, and each night it changes
slightly. The ledger, the bell, the phone that rings from a room with no phone, and the clock all give the channel
strong, repeatable visual and sound motifs (bell ding, phone ring, neon buzz) that suit 45-60 s parts.
Dramatised and fictional: no real places, people or crimes.

## Bible
- **Narrator: Kai**, 19, saving for college; takes the 23:00-07:00 shift at the **Lowmoor Motor Lodge** (fictional),
  12 rooms in an L around a gravel lot off a highway that has emptied since the bypass opened. Neon sign: LOWMOOR
  MOTOR LODGE, VACANCY (the "NO" never lights).
- **Mrs Odell**, the owner, 70s, gives Kai three rules on night one: 1. Never rent Room 9. 2. If the bell rings at
  3:07, don't look up until it rings a second time. 3. Whatever is written in the ledger in the morning, don't
  cross it out.
- **Dani**, Kai's best friend, delivery driver, the voice of reason by phone; drops by on night 4.
- **The guest**: never seen clearly. Wet coat, hat brim low, face always in shadow. Signs the ledger in old-fashioned
  handwriting with Kai's own name, a few letters more each night.
- **Room 9**: boarded since 1987 (fictional). Inside: a made bed, a rotary phone that rings reception, a wall
  calendar stuck on one date, and a stack of motel ledgers, one for every night clerk who "stopped coming in".
- **Rule logic**: the motel keeps a night clerk forever. Each night the guest signs a little more of the clerk's
  name; when the name is complete, the clerk checks into Room 9 and the next clerk is hired. Crossing out the
  name breaks rule 3 and speeds it up. The way out (finale): Kai finds the first ledger and the first clerk's
  name, finishes the old guest's own unfinished signature, and checks *them* out, ending the cycle.

## 15-part outline
1. Night one, the rules; 3:07, the bell rings; Kai looks up too soon: a wet coat, no face. The ledger: "K".
2. Mrs Odell won't talk about it. Night two: "Ka". The phone rings from Room 9; Room 9 has no phone line.
3. Kai checks Room 9 in daylight: boarded, but the dust on the handle has been wiped. Night three: "Kai".
4. Dani visits to prove it's a prank; at 3:07 Dani sees nothing, but the security tape shows Kai talking to someone.
5. Kai crosses out the name (breaks rule 3). The next morning the name is back, written in Kai's handwriting.
6. The guest starts leaving the key to Room 9 on the counter every morning, warm.
7. Mrs Odell confesses she was a night clerk once; she got out, but someone always replaced her.
8. Kai opens Room 9: rotary phone, a calendar stuck on one date, and a stack of ledgers from vanished clerks.
9. Every ledger ends the same way: the clerk's full name, then nothing. Kai's ledger is already in the stack.
10. Dani covers a shift to help; at 3:07 the bell rings twice, and Dani looks up.
11. Dani's name starts appearing. Kai has to undo two names now.
12. In the oldest ledger, the first entry: the guest's own name, half-signed. The guest was the first clerk.
13. The plan: on night 13 Kai looks up on the first bell (breaking rule 2) and talks to the guest.
14. The guest asks Kai to finish the signature; every light in the motel goes out except Room 9's.
15. Kai writes the first clerk's full name and "checked out"; the neon "NO" finally lights; Room 9 is empty and
    unboarded in the morning. Last line: "I still flinch every time I hear a bell ring at seven past three."

## Scripts
### Part 1 · I Took the Night Shift at a Motel With One Rule About Room 9
At three oh seven in the morning, the bell on the front desk rang. And I had just been told not to look up. / This
happened to me the winter I was nineteen. I took the night shift at the Lowmoor Motor Lodge, twelve rooms off a
highway nobody uses anymore. / On my first night, the owner, Mrs Odell, gave me three rules. / Never rent Room Nine.
If the bell rings at three oh seven, don't look up until it rings again. And whatever's written in the ledger in the
morning, don't cross it out. / I thought she was joking. She wasn't smiling. / The first four hours, nothing. Rain
on the window. The neon sign buzzing. / Then, at three oh seven, ding. / I heard dripping, like someone standing at
the desk in a wet coat. / I counted in my head. Waiting for the second ring. It didn't come. / So I looked up. /
Part two, tomorrow.

### Part 2 · The Phone Rang From Room 9. Room 9 Has No Phone.
I looked up. A wet coat. A hat pulled low. And where a face should be, just shadow. / Then the bell rang a second
time, and nobody was there. Only a puddle on the carpet, and the ledger, open. / In the guest column, in old
fashioned ink, one letter. K. My name starts with K. / In the morning I asked Mrs Odell about it. She looked at
the ledger for a long time and said, you looked up, didn't you. / Night two. Two in the morning. The desk phone
rang. The little red light said Room Nine. / Room Nine has been boarded up since nineteen eighty-seven. There's no
phone in there. There isn't even a line. / I picked up. Static. Then breathing. Then a voice, slow, like reading
something out. K. A. / Part three, tomorrow.

### Part 3 · Someone Had Wiped the Dust Off the Door of Room 9
In daylight, Room Nine looks like nothing. Plywood over the window. A padlock on the door. / But the dust on the
handle had been wiped clean. Like someone held it every night. / Mrs Odell told me the last night clerk quit in
March. Just stopped coming in. Never collected his pay. / Night three. I kept my eyes on the counter the whole
time. Rain again. The neon buzzing. / Three oh seven. Ding. / Dripping. Closer this time. Right in front of me. /
I waited. One minute. Two. The second ring didn't come. / Then something wet touched the back of my hand. / When I
finally looked, the ledger was open. My whole first name, in that same old ink. Kai. / Part four, tomorrow.

## PROBLEM (14 Dec 2026, 16:40 UTC)
HQ Live (livehq-j0ak.onrender.com) now answers "Service Suspended" (Render). Its scheduler is what flips the uploaded
private videos to public at their time, so nothing queued through it goes live while it is suspended: farmhouse Part 11
(QehtYjpULsY, due 13 Dec) is still private. Affected: farmhouse 11-15 and all Room 9 nights 1-15. Parts 1-10 used
YouTube's own schedule and were not affected. Fix: owner resumes the Render service, or schedules the private videos in
YouTube Studio (Visibility > Schedule) per the list in the chat of 14 Dec.
