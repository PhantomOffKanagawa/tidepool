---
name: review-look
description: Show how Tidepool, an area or an animal looks and moves, for a person to judge, and work through the notes they left. Use for "show me", "how does it look", "check my notes", "review".
---
# Review

**For the person:** `npm run dev`, then `/qa` at the printed address. It lets any pool run at 0.1 to 64 times its speed, lists what looks odd, and a click shows that moment. The left side has the areas, the setup (screen, time of day and year, air) and variants of it; Compare (C) shows two setups side by side: a click on one makes it the one that is edited, and what differs is in color. The wheel zooms, dragging moves, a double-click shows all again. `?` lists all keys. At the bottom right they can write down what looks wrong; it keeps the setup, the time, the animal and a verdict (good, bad, or which of two is better). Do not stop a `npm run dev` that you did not start.

**For you:**
1. `npm run qa -- notes` lists the notes, each with the address of its moment.
2. `npm run qa -- sheet <area> [--animal <id>] [--screen window] --out <scratch>/x.png`, then read the picture: LEDs, smooth, and close up, six moments half a second apart. Smooth is the same picture from the same engine on fine LEDs: what is wrong in one is wrong in the engine (`native/src`), not in the page.
3. A single moment: `npm run shot -- --sw --url "http://127.0.0.1:8123/qa#area=reef&seed=2&screen=panel&t=40" --out <scratch>/m.png` while `npm run dev` runs.
4. Say what you see, not what you hoped for: what cannot be told on the LEDs, what looks stiff, what covers what.
5. Give the person addresses, not descriptions. A note is done only when they say so: then `npm run qa -- notes --done <number>`.
