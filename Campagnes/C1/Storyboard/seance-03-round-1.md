# Séance 03, round 1: storyboard

Beat-by-beat storyboard of the first recorded party round and the goblins' round that follows, for an
AI-generated video. Built from `Enregistrements/Seance 03.mp4` (every mini move, checked frame by frame) and the
transcript (`Seance 03 - 0-10min.txt`, the cleaner pass). Timecodes are the video's. The recording starts
mid-round: the party's round shown here is its second half.

## Cast

| Player | Character | Mini on the table | Look (for prompts) |
|---|---|---|---|
| Chris | **Far Reacher** | white (unpainted) figure, back-left of the melee | lean bare-chested warrior, copper-red hair and moustache, a whole grey wolf pelt worn as hood and cloak (wolf head with bared fangs over his brow), big two-handed sword, three small skulls at his hip (`far-reacher-turnaround-selleck.png`) |
| Guillaume ("Gogs") | **Kramus** | dark hooded figure with a huge sword; starts alone at the far left | old bald dwarf, eye patch over his right eye, long white beard ending in four beaded braids, long-sleeved navy robe, knotted crimson sash with hanging ends, grey scale apron, brown boots, wooden pack frame with a parchment roll across the top, a long leaf-bladed spear (`kramus-turnaround.png`) |
| Émilie | **Hilda** (Templier) | black figure with a barrel on her back, left of centre | stocky halfling, freckles, ginger braids, red knitted beanie, green zigzag tunic, small Nordic axe, bare hairy feet, big brown pack heaped with grey rocks (her sling ammunition), frying pan on the pack; a sling; she gives blessings. Sheet: `hilda-turnaround-flat.png` |
| Dan | **Zug** | big dark figure on a large base, on top of the sea rock | half-elf navigator: thin hollow-cheeked face, pointed ears, long dark-brown hair with two braids, Far Reacher's thick moustache and clean chin, deep sea-blue tunic, leather bracers, brass compass and pouch on the belt, tall buckled boots, quiver on his back, longbow as tall as he is (`zug-turnaround.png`) |
| GM (NPC) | **Chadbjorn** | blond figure lying on his back in the middle of the melee, unconscious | lanky blond 15-year-old, bowl cut, open white tunic (`chadbjorn-turnaround.png`) |
| GM | **two archers** | two red-clad figures on the right boulder: one standing (spiked helmet), one lying flat at the edge to shoot | red cloaks, short bows |
| GM | **goblins** | small wiry goblins, bald, huge pointed ears, long thin pointed noses, olive-green skin, ragged open brown vests, torn trousers, barefoot (`goblin-turnaround.png`, drawn unarmed); armed with Norse weapons they recently stole (`goblin-weapons.png`): bearded axes, swords, bows, slings, and round red-and-white, blue-and-ochre-spiral and green kite shields; five in a shield wall at the front right, one more at the back next to Far Reacher. **The slinger** (Blender `R1_W1_Slinger`) leads the chase in shot 00, knocks Chadbjorn down, then joins the shield wall | sling wound round its wrist |

### Goblin loadout (fixed for every shot)

Each goblin keeps the same stolen weapon and shield in every shot (designs from `goblin-weapons.png`; Blender objects
`R1_<goblin>` with their `R1_Prop_*` props attached).

| Goblin (Blender) | Role | Weapon | Shield | Hat | In the cutout film |
|---|---|---|---|---|---|
| W1 (`R1_W1_Slinger`) | the slinger: leads the chase, knocks Chadbjorn down, then the shield wall | sling | none | none | 00 fells Chadbjorn; 01 the one on his head; 02 behind the wall |
| W2 | shield wall | sword | round, red and off-white quarters | navy beanie | 00; 02 wall; 05 right of W6 |
| W3 | shield wall | bearded axe | round, dark blue with ochre spiral | none | 00; 02 wall; 05 left of W6 |
| W4 | climbs the sea rock | sword | none (as in cutout shot 00) | none | 00; 02 runs to the rock; 03 arrow through the head |
| W5 | climbs the sea rock | bearded axe | none (as in cutout shot 00) | red beanie | 00; 02 runs to the rock; 03 shoves Zug, alone on the rock at the end |
| W6 | climbs the sea rock | sword | round, dark blue with ochre spiral | none | 00; 02 wall; 05 thrust by Kramus, stays up |
| K | faces Far Reacher, dropped by Hilda, killed by Far Reacher | bearded axe | round, red and off-white quarters | none | 02 hit by Hilda, cut in half |
| B | crits Far Reacher | sword | kite, green with black stripe | none | not yet |
| A1, A2 | archers on their rock | bow, quiver on the back | none | none | 00 climb over their rock; 02 shoot from it, behind Chadbjorn; 05 |

## Set and starting positions (0:00)

A stone beach at the waterline, grey Nordic dusk, wet shingle, low waves. Style per
`rules/art/characters/ANIMATION.md`: flat cel-shaded 2D.

- **The sea rock:** a big rounded boulder half in the sea at the front. Zug stands on top. A knotted
  driftwood log leans against its landward side.
- **The archers' rock:** a lower boulder inland to the right. The two archers hold it, one standing, one lying
  flat at its edge.
- **The melee:** between the two rocks. Far Reacher at the back left, beside a goblin. Hilda left of centre.
  Chadbjorn lying unconscious in the middle. Five goblins locked in a shield wall at the front right, between the
  melee and the sea rock.
- **Left:** a long driftwood branch and a small round stone; Kramus alone out there, cut off from the fight.

### Shot 00. Chadbjorn falls (10 s; Blender frames 1–240, `round1/shot-00-chad-falls.mp4`)
Before the fight. The party is hidden around the bend; Chadbjorn is alone on the beach with the goblins on his
heels.
1. **Runs, terrified.** Tight on his face: sweat on his brow and upper lip, eyes wide, mouth open, gasping. He
   runs straight at us along the shingle, the sea at his back.
2. **Looks back.** He twists round mid-stride: a pack of goblins right behind him, blades out, gaining. At their
   head runs **the slinger**: the lead goblin, a sling wound round its wrist and a stone already in the pouch.
3. **Looks forward.** He turns back toward us, more frightened, and pushes harder.
4. **Gets hit.** The camera pulls back wide. Behind him, the slinger pulls up, plants its feet, whirls the sling
   once over its head and lets fly. The stone arcs over the shingle and cracks into the back of the boy's head;
   his head snaps forward and he pitches face-first onto the stones and lies still. The slinger runs on with the
   pack.
- **Camera:** extreme close-up on his face (very long lens), slowly zooming out as he runs, holding on his face
  for the look back and the look forward; fully wide by the throw, so the slinger, the stone and the fall are all
  in frame. The goblins' footsteps and his breathing carry the sound.

### Shot 01. The rush (8 s; Blender frames 241–432, `round1/shot-01-converge.mp4`)
Chadbjorn's fall is the signal.
1. **Hidden.** Pressed flat against the foot of the cliff, in its shadow, four figures in a row: Zug, Far
   Reacher, Hilda, Kramus. They have seen the boy go down.
2. **Break cover.** They burst out together and charge across the shingle toward the goblins.
   - **Far Reacher** takes the long way, along the foot of the cliff, to come at the goblins from the side: long
     loping strides, body low, the big two-handed sword held across his chest in both hands, the grey wolf pelt
     streaming behind him, the wolf's head bouncing over his brow. His eyes never leave the goblin standing over
     the boy. He is still running when the shot ends.
   - **Hilda** follows on short, quick legs, her bare feet slapping the wet stones, braids flying, the heavy pack
     of rocks bouncing and clacking on her back and the frying pan swinging from it. She runs leaning forward under
     the weight, one hand already digging a stone out of the pack, the sling in the other.
   - **Kramus** sets off last and runs like an old dwarf: a heavy, rolling trot, the wooden boards rattling on his
     back, the huge weapon carried upright like a standard, his robe and beard braids flapping. He soon falls
     behind, puffing, and pulls up short well before the melee, still on the far side.
   - **Zug** breaks away from the others and veers toward the sea: he runs along the waterline, splashing through
     the edge of the surf, longbow in one hand. At the foot of the sea rock he slings the bow over his shoulder and
     climbs. He jams a boot into a crack, hauls himself up with both hands on the wet stone, slips once on the
     weed, catches himself on an elbow, drags a knee over the lip and stands up on top. He unslings the bow and
     looks down at the goblins below.
3. **The goblins dig in.** Caught out, the goblins who were chasing Chadbjorn lock shields into a wall between the
   boy and the sea rock; one goblin steps up to meet Far Reacher; the two archers clamber onto their rock and
   nock.
4. **Lines drawn.** Zug stands on top of the sea rock, longbow in hand, looking down on the shield wall;
   Chadbjorn lies between the two sides.
- **Camera:** starts over the water on the four pressed against the cliff, then follows the charge across the
  beach, pulling back and up to end on both battle lines with Zug on his rock in the foreground.
- **Light (all shots):** noon on the winter solstice at 45° N: a low sun due south, about 22° up, behind the
  sea; long shadows across the shingle, the cliff face lit pale gold.

### Shot 02. Hilda's sling (4 s; Blender frames 433–528, `round1/shot-02-sling.mp4`)
Both sides move at once.
1. **Hilda loads her sling.** Still breathing hard from the run, Hilda plants her bare feet, reaches over her
   shoulder and pulls a smooth grey stone off the pile on her pack. She weighs it once in her palm, seats it in
   the leather pouch of the sling, pinches the two cords together in her fist and takes the loose end between two
   fingers, eyes fixed on her target.
2. **Hilda lets fly.** She whirls the sling twice over her head, the cords humming, and lets go, aiming at the
   goblin standing over the boy and turning to face Far Reacher as he comes in at a run along the cliff.
3. **The hit.** The stone cracks against the goblin's helmet; it goes over backwards onto the shingle, shield
   flying, next to the unconscious boy.
4. **Far Reacher arrives.** A heartbeat later Far Reacher pounds in from the left and pulls up over the downed
   goblin, sword raised, chest heaving.
5. **Meanwhile.** Behind them, three goblins break from the shield wall and run for the sea rock to get at Zug.
- **Camera:** low over Hilda's shoulder from the sea side, the sun behind us: her pack and sling arm in the
  foreground, Far Reacher, the goblin and Chadbjorn ahead; the stone flies away from us into the shot. The
  goblins heading for the rock cross the right edge of the frame at the end.

### Shot 03. Far Reacher's blow (4 s; Blender frames 529–624, `round1/shot-03-far-reacher-blow.mp4`)
1. **The leap.** The goblin is down on its back beside the unconscious boy, scrabbling for its shield. Far
   Reacher takes two running strides, plants his back foot and jumps: up and over the goblin, knees tucked, both
   hands locked on the long grip of the two-handed sword, the blade swung back over his shoulder and up behind
   his head. At the top of the jump he hangs for a heartbeat, against the pale cliff, the wolf pelt flaring out
   behind him like wings, the wolf's fangs bared above his snarling face.
2. **The blow.** He comes down with all his weight behind the sword: both arms sweep it over his head and
   straight down in one great arc, landing with the strike. The blade bites through the goblin's raised shield
   and into it; shingle sprays up around them; Far Reacher lands crouched on one knee, both hands still on the
   grip. One blow; the goblin goes still.
3. **He looks up.** Far Reacher rises from his knee over the two bodies, sword point resting on the stones, breathing
   hard, and looks across at the sea rock. The dead goblin is dragged out of sight among the stones.
4. **Meanwhile.** On the sea rock behind him, the three goblins swarm up its wet flank on hands and knees, blades
   in their teeth or jammed in their belts, heading for Zug at the top. Hilda stands back with her sling, watching.
- **Camera:** high three-quarter from the cliff side, looking toward the sea: Far Reacher, the goblin and
  Chadbjorn in the middle ground, Hilda beyond them, the sea rock with the climbing goblins filling the
  background. A slow drift in.

## Party's round (second half)

### P1. Hilda's sling (0:00–1:06)
1. Hilda plucks a stone from the rocks heaped on her pack, whirls her sling and lets fly at the goblin standing beside Far Reacher, timing it with Far Reacher's
   threat (pack tactics: an ally is on it).
2. The stone cracks against the goblin's helmet: 6 damage. It goes over backwards onto the shingle, shield
   flying. Getting up will cost it a whole action.
3. Hilda's look to Far Reacher: your turn.
- **Camera:** (a) medium on Hilda from the side, sling whirring into a blur; (b) whip-pan along the stone's path;
  (c) close on the goblin's head snapping back, low angle as it hits the stones. 4 s.

### P2. Far Reacher's one blow (1:14–1:42)
1. Far Reacher steps over the fallen goblin.
2. He lifts the two-handed sword high and brings it straight down: 17 + 2, a hit, 9 damage (2d6 + 2).
3. The goblin goes still. "One shot." Its body is dragged away off the beach (GM removes the mini at ~2:10).
- **Camera:** (a) top-down overhead, the goblin filling the frame, the shadow of the wolf hood falling over it;
  (b) the blade comes down through the frame, cut on impact; (c) reverse from below: wolf fangs over his brow,
  his moustache lifting as he breathes out. 4 s.

### P3. A new plan (1:42–1:57)
"Perfectly executed. But we had a plan for exactly one." The party looks across at the archers' rock.
- **Camera:** rack focus: Far Reacher and Hilda sharp in the foreground, focus pulls to the two red archers on
  their rock, one nocking an arrow. 3 s.

### P4. Zug tries for the archers, and misses (1:53–2:46)
1. From the top of the sea rock, Zug draws his longbow on one of the two archers across the melee (1:53: "I'll
   try to hit one of the two archers").
2. He needs 13 (2:15). He rolls a 9 and adds his bonus (2:44): not enough.
3. The arrow cracks against the rock a hand's width from the archer and shatters.
- **Camera:** (a) behind Zug on the sea rock, over his shoulder, the longbow at full draw, the archers' rock small
  across the melee; (b) follow the arrow over the fighting; (c) it strikes the rock in a spray of chips; (d) the
  archer's grin. 4 s.

### P5. Hilda blesses the line (1:57–3:08)
1. Hilda announces her blessings (1:57).
2. She calls them out to her friends within 4 metres, no touch needed, just her voice (2:59–3:06): "Hey, let's
   go!" Each ally she blesses gets an extra d4.
3. A warm light runs over the party's weapons. A small fly lands on the sea rock.
- **Camera:** (a) medium on Hilda, fist raised, beanie bobbing, the rocks on her pack catching the light; (b) quick
  cuts of the glow touching Far Reacher's sword and Kramus's weapon; (c) optional macro: the fly on the rock,
  watching. The players
  joked the final video should be from the fly's point of view: this shot can open or close the film. 4 s.

### P6. Kramus crosses the beach (3:08–3:44; mini moved at 3:28–3:44)
Kramus runs seven squares across the shingle, past the driftwood branch, and plants himself in the middle of the
melee, right beside Chadbjorn, between two goblins.
- **Camera:** wide side-on dolly, left to right, the driftwood branch sliding past in the foreground; a short
  dwarf moving fast, beard braids flying; he skids to a halt over Chadbjorn's body. 4 s.

### P7. Kramus's crushing blow (3:37–5:07)
1. With his last action Kramus heaves the huge weapon round at a goblin.
2. 16 against its defence 13: a hit, 8 damage. Not the 5-over it needs to crush, so the goblin reels but stays on
   its feet.
3. Nobody else falls. "That's their turn."
- **Camera:** (a) slow motion from behind the goblin's shield: the weapon comes straight at the lens, the shield
  buckles; (b) the goblin skids back on the shingle, keeps its feet; (c) Kramus's one eye glaring past the rim.
  Back to normal speed. 5 s.

## Goblins' round

### E1. Three goblins climb the sea rock (5:11–5:45; minis placed at ~5:37)
Three goblins break from the shield wall and scramble up the wet flank of the sea rock, using a whole action to
climb. They come over the top around Zug.
- **Camera:** low angle at the waterline looking up the rock: claws and shield rims grabbing the edge, three heads
  popping up one after the other against the sky, Zug's silhouette above them. 4 s.

### E2. Zug goes into the sea (5:45–6:35; mini removed between 6:06 and 6:45)
1. The three brace their shields together and shove as one, each helping the others.
2. Far Reacher tries to throw a Fléau at them to stop it; it isn't a reaction, so it can't be cast on their turn. Too late.
3. First heave: Zug holds (9 − 1, no). Second heave: he goes (13 − 1 against his defence 10).
4. Zug topples backwards off the rock and crashes into the sea. The three goblins stay on top.
- **Camera:** (a) side-on, Zug's heels at the rock's edge, the shields pushing; (b) insert on Far Reacher, hand
  raised toward the rock, the curse dying unspoken under the wolf's fangs; (c) cut underwater, looking up at the surface as Zug plunges through a
  burst of bubbles. 6 s.

### E3. The archers shoot Kramus (6:35–7:27)
1. On their rock, the two archers draw on Kramus in the middle of the melee. Four arrows (his best defence, 14).
2. The first hits (16); the second falls short (8 − 1); the third goes wide (3); the fourth hits hard (19).
3. Two arrows in Kramus, 11 damage.
4. Behind the sea rock, Zug breaks the surface, gasping: he'll have to swim back, and the water hurts.
- **Camera:** (a) behind the standing archer, over-the-shoulder, arrows released at Kramus; (b) reverse on Kramus
  taking the two hits; (c) insert, at water level: Zug surfacing behind the rock. 5 s.

### E4. The swarm, and Hilda's frying pan (7:28–9:08; goblins moved at ~7:34)
1. The two goblins left at the front close in: with the one already beside him, three goblins swarm Kramus.
   "So I'm just going to die."
2. Hilda, a Templier sworn to protect, darts in (her Serment, a reaction for an ally within 2 m) and takes one of
   the blows for him on her frying pan.
3. All three blows land. Kramus takes 4. Hilda takes 3, minus twice her strength: nothing.
- **Camera:** (a) overhead orbit around Kramus as the three goblins close from three sides; (b) at the first
  strike, tight shot: Hilda's frying pan slides into frame and catches the blade, clang, sparks, her beanie
  knocked askew; (c) Hilda's grin, unhurt; (d) Kramus, bleeding, grim. 6 s.

### E5. The last goblin crits Far Reacher (9:09–9:40; mini moved at ~9:15)
1. The last goblin, at the back, steps round to Far Reacher.
2. A natural 20: it slips under the big sword and cuts him for 8.
3. Far Reacher staggers: half his health gone.
- **Camera:** (a) crash zoom on the goblin's grin; (b) the blow from Far Reacher's point of view, the frame
  jolting and tilting, grey fur flapping across the lens. 3 s.

### Tail. Words for Chadbjorn (9:41–10:22, start of the next round)
With the fight turning, the party decides Chadbjorn is worth waking: he's no fighter, but he can get up and hide
at the boat. Hilda, from where she stands, speaks healing words across the melee (2d4 + WIL hit points), and the boy's hand twitches
on the shingle.
- **Camera:** (a) Hilda, weary ("I'm half dead myself"), lips moving, one hand reaching toward the boy; (b) long lens across
  the melee, the goblins out of focus in the foreground, Chadbjorn's face in sharp
  focus as his eyes flicker open, his blond fringe stirring in the wind. 3 s.

## Open points

- E5: the transcript has "Oh, not 20"; read as "nat 20" given the 8 damage and the table's reaction.
