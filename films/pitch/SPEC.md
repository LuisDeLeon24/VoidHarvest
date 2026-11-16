GOAL: A stranger remembers that VoidHarvest sets a real Jocotenango pit beside NASA readings, then shows which demo rotation holds, and that a failed source stays on screen.
OUTPUT: HyperFrames, 1920 x 1080, 30 fps
TIME: 30 s x 30 = 900 frames. No music, so no BPM.

LOOK: ground sand #f1ecdc, flat, 0 grain, 0 vignette. Ink #1f1d18. Accent fill #d9780f only on the Explore Demo button. Accent type on sand is #b45309 (the landing harvest hue darkened so it clears contrast on #f1ecdc). It appears on the rank numerals and the three source names.
Display: IBM Plex Sans 300. Photo lines 54–64 px, tracking -0.01em, line-height 1.08. Claim 64 px. Wordmark 104 px.
Body: IBM Plex Sans 400/600. Eyebrow 30 px, weight 600, tracking 0.16em. Rank names 40 px / 300. Scores 32 px / 400. Source gloss 32 px / 400, color #4f4b3a. Note 30 px / 400, color #4f4b3a.
Medium: the project's own photographs (full bleed, object-fit cover) plus the landing's flat sand field. No neumorphic cards. Shadow none. The night end card is the landing's final night, #1d2418. Wordmark on night is #f6f2e6, never #ffffff.
Light: photographs as shot. Sand field is flat. Night field is flat.
Margins: type starts at x=192, which is the 10% title-safe inset.

OBJECTS:
- pit.jpeg — the team's soil pit in Jocotenango, sensors in the hole, measuring tape, laptop. Hole stays in the lower center.
- cups.jpeg — milpa, aguacate and limón cups in front of the real VoidHarvest landing on the laptop.
- gibs.jpeg — the team's photograph of a NASA GIBS NDVI picture for that place. It is a picture, not a pit sample. Crop toward the green map.
- A sand panel, #f1ecdc, scaleX 0.52 of the frame, origin at the left edge. Same surface as the page, not a card.
- The water-first ranking, from the demo ranker with priorities water 0.6, soil 0.25, income 0.15:
  1 Water Resilience rotation 79.8 / 100
  2 Soil Health rotation 68.9 / 100
  3 Current practice 44.8 / 100
  Labeled on screen as the landing labels it: Example · Water first · Demo visualization.
- The Explore Demo button: harvest fill #d9780f, ink label, radius 12 px, the landing's real control.

MOTION:
- Enter a title: clip wipe, 13 frames, power4.out. Never a slide-up. Never a blur filter on type or photographs.
- The sand panel: scaleX 0 to 0.52 in 14 frames, power4.out, origin left. Later scaleX 0.52 to 1 in 14 frames, power2.inOut.
- Photo: scale 1.04 to 1.08, linear, for the whole shot it occupies. The cups arrival punches 1.12 to 1.08 in 10 frames, power3.out, then a linear push to 1.10.
- Rows: clip wipe, stagger 11 frames, power4.out. Exit is a 6-frame clip, power3.in.
- Colour flood sand to night: 12 frames, power2.inOut.
- No springs. No motion on a line after it has landed.

SHOTS:
- 0–150 pit. Hero: the sand panel grows over the pit photograph. Read "Open soil." / "No answer for next season." from frame 18. Handoff: the line clips away; panel and pit hold.
- 150–378 cups. Hero: the photograph swaps to the labeled cups; the panel is already at 0.52. Read "That pit, beside NASA." Handoff: the line clips away so the next frame matches.
- 378–618 sources. Hero: the panel's scaleX goes to 1, then the GIBS picture wipes in on the right and three readings print. Handoff: picture and rows clip away onto empty sand.
- 618–804 decision. Hero: the three-row water-first list, then "Which rotation holds." and "If a satellite fails, we say so." Handoff: the lines clip away onto empty sand.
- 804–900 end card. Hero: sand floods to #1d2418, "VoidHarvest" wipes in, then the lockup and Explore Demo. Hold through frame 900.

BANNED: dark void with floating UI, glow, particles, purple gradients, glass cards, cream-serif-italic, numbered 01 labels, everything fading and sliding up, three feature cards, a docked logo, a title over a dimmed screenshot, invented scores, a claim that the demo ranking is a live NASA result, CSS filters on the photographs, pure #ffffff type.

QA:
- Frame 0: pit photograph, no type yet, not black.
- Frame 40: sand panel and "Open soil.", the hole still visible on the right.
- Frame 180: cups photograph, same panel, "That pit, beside NASA."
- Frame 450: full sand, three readings, GIBS picture on the right.
- Frame 680: three ranks, 79.8 on top, demo kicker visible.
- Frame 860: night, wordmark and the lockup.
- Frame 890: the same end card, still, no drift.
