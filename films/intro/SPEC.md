GOAL: A stranger remembers that VoidHarvest turns a soil question into a ranked rotation, and that the numbers on screen are demonstration data.
OUTPUT: HyperFrames, 1920 x 1080, 30 fps
TIME: 26 s x 30 = 780 frames. No music, so no BPM.

LOOK: ground sand #f1ecdc, flat, 0 grain, 0 vignette. Ink #1f1d18. Accent fill on the Explore Demo button stays the landing's #d9780f. Accent type on sand is darkened to #b45309 so the same hue clears 3:1 on #f1ecdc. It appears on the rank numerals, the word "soil." and the word "confidence."
Display: IBM Plex Sans 300, photo lines 60 px, tracking -0.01em, line-height 1.08. Reveal 120 px. Claim 72 px. Wordmark 104 px.
Body: IBM Plex Sans 400/600. Eyebrow 30 px, weight 600, tracking 0.16em. Rank names 44 px / 300. Scores 34 px / 400. Disclaimer 30 px / 400, color #5f5a48.
Medium: the landing's own photographs (full bleed, object-fit cover) plus its flat sand field. No neumorphic cards. Shadow none. The night end card is the landing's final section, #1d2418.
Light: photographs as shot. Sand field is flat. Night field is flat.

OBJECTS:
- soil-in-hands.jpg (Zoe Schaeffer, Unsplash), the landing's challenge photo. Hand and falling soil stay in the right 55% of the frame.
- storm-over-field.jpg (Javier Garcia Chavez, Unsplash). Sky and horizon stay in the right 55%.
- A sand panel, #f1ecdc, 860/1920 of the frame wide, origin at the left edge. It is the same surface as the page, not a card.
- The water-first ranking, copied from the landing's solution list. Order and scores are the demo ranker with priorities water 0.6, soil 0.25, income 0.15:
  1 Water Resilience rotation 79.8 / 100
  2 Soil Health rotation 68.9 / 100
  3 Current practice 44.8 / 100
- The Explore Demo button: harvest fill #d9780f, ink label, radius 12 px, the landing's real control.

MOTION:
- Enter a title: blur 8 px to 0 in 8 frames, or a clip wipe in 13 frames, power4.out. Never a slide-up.
- The sand panel: scaleX 0 to 0.4479 in 14 frames, power4.out, origin left. Later scaleX 0.4479 to 1 in 14 frames, power2.inOut.
- Photo swap: blur 14 px to 0 and scale 1.14 to 1.06 in 10 frames, power3.out, then a linear push 1.06 to 1.10.
- Rows: clip wipe, stagger 11 frames, power4.out. Exit is a 6-frame blur, power3.in.
- Colour flood sand to night: 12 frames, power2.inOut.
- No springs. No motion on a line after it has landed.

SHOTS:
- 0–103 soil. Hero: the sand panel grows over the soil photograph. Read "The soil hides what matters" from frame 18. Handoff: the storm photograph blurs in over the same panel.
- 95–201 storm. Hero: the field photograph replaces the soil. Read "Farmers decide with too little information". Handoff: the panel's scaleX goes to 1 and the photograph is gone.
- 197–598 decision. Hero: "Know your soil." then the three-row water-first list, then row 1 stays and "Choose your next crop with confidence." lands. Handoff: the sand field floods to #1d2418.
- 592–780 end card. Hero: "VoidHarvest" wipes in, then the Explore Demo button. Hold through frame 780.

BANNED: dark void with floating UI, glow, particles, purple gradients, glass cards, cream-serif-italic, numbered 01 labels, everything fading and sliding up, three feature cards, a docked logo, a title over a dimmed screenshot, invented scores, a claim that the demo is a live NASA result.

QA:
- Frame 0: soil photograph, no type yet, not black.
- Frame 40: sand panel and the soil line, hand still visible on the right.
- Frame 140: storm photograph, same panel, new line.
- Frame 230: full sand, "Know your soil." with soil in #b45309.
- Frame 360: three ranks, 79.8 on top, disclaimer visible.
- Frame 520: only rank 1 plus the claim.
- Frame 640: night, wordmark and Explore Demo.
- Frame 770: the same end card, still, no drift.
