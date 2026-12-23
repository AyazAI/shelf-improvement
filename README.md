# Shelf Improvement

**A level that rearranges itself where you die.**

![A bookworm dies at a gap, a hundred white copies of it try the jump, and the books move closer](demo.gif)

You are a bookworm running along a shelf. When you die, a hundred copies of you try the same jump. The books slide until enough of them make it, and a new book is shelved at the spot, titled after how you died. If you keep getting past something, the next one like it gets meaner, with a note stuck on to tell you what changed.

**[Play it](https://ayazai.github.io/shelf-improvement/)**. One button: space, or your thumb. Hold to jump higher. Nothing to install, no account, no API key.

## Things to try

- Jump too early on purpose, every time. The far side of the gap comes to meet you.
- Switch from **Fair** to **Mean**. Fair wants about 66 of the hundred copies to get across. Mean wants 46. Kind wants 82.
- Die six times in one spot. The shelf gives up and lets you walk.
- Finish, and send the link. Your friend gets the shelf your mistakes built, and it won't change for them.

## How it works

The shelf keeps a small statistical model of you. It isn't a neural network. For each kind of hazard it tracks three things: how early or late you jump, how long you hold, and how often you forget to jump at all. Every jump updates it with Bayes' rule, and old jumps fade so it can keep up as you improve.

When you die:

1. It replays your jump with small changes to find the smallest one that would have saved you. That is the line you read, such as "You jumped 0.07 s too early."
2. It updates the model, then makes a hundred copies that jump with your habits and your wobble.
3. It runs the copies through other versions of that hazard, keeps the ones that are easier and different enough to see, and picks the one that gets closest to its target.

The copies on screen are the ones being counted. If it says 71 of 100, you can watch all 71.

## Does it help?

I tested it on simulated players, each playing the same 40 shelves twice: once with the shelf frozen and once with it adapting. **Nobody has measured it on real people yet.**

| Simulated player | Deaths, frozen shelf | Deaths, adapting shelf | Tries lost at the worst spot | Got past on first try, later hazards |
|---|---|---|---|---|
| Jumps early | 26.7 | 9.0 | 5.8 → 1.9 | 44% → 65% |
| Beginner | 31.1 | 15.1 | 6.4 → 2.7 | 40% → 51% |
| Scared of pencils | 15.0 | 6.6 | 5.7 → 2.0 | 70% → 75% |
| Shaky | 15.2 | 10.1 | 4.0 → 2.2 | 61% → 64% |
| Always jumps full height | 10.0 | 6.6 | 4.1 → 2.0 | 74% → 73% |
| Jumps late | 9.4 | 6.7 | 2.7 → 1.9 | 67% → 71% |
| Steady | 1.6 | 1.9 | 1.0 → 1.1 | 93% → 90% |

Two things it doesn't do well. It's too gentle with a very steady player, who still gets past 90% of hazards when it is aiming for 66%. And it isn't kind enough to a real beginner, because it takes a few deaths to believe how bad things are.

Run it yourself with `npm test`. It also checks that a perfect player can finish 60 different shelves, and that a death never makes its own spot harder.

## Run it yourself

Open `index.html`. That one file is the whole game. To change something, use Node 20 or later:

```
npm install
npm run build
npm test
```

| File | What it does |
|---|---|
| `src/sim.js` | running, jumping and hazards, shared by you, the copies and the tests |
| `src/mind.js` | the model of you, the copies and how a hazard is chosen |
| `src/shelf.js` | levels, what happens when you die or don't, and links |
| `src/words.js` | the book titles |
| `src/layout.js`, `src/spines.js`, `src/scene.js` | the books, the cat and the room, all drawn by code |
| `src/audio.js` | the sounds, also made by code |
| `tools/` | how the demo video and the picture were made (needs Playwright) |

A link holds the shelf and how you died, in about a hundred characters after the `#`, which browsers don't send to the website. There is no server, and nothing is stored.

Tested in Chrome on Linux at computer and phone sizes, not yet on a real phone. The player in the demo is simulated.

## Related work

Levels that fit themselves to the player are an old idea. [Polymorph](https://www.pcgworkshop.com/archive/jennings-teats2010polymorph.pdf) (Jennings-Teats, Smith and Wardrip-Fruin, 2010) learned how hard short stretches of a platformer are and chose the next stretch to suit you. This one changes the spot where you died and shows you why.

## Credits

Code: MIT. Drawing: [three.js](https://threejs.org), MIT. Fonts: Abril Fatface, Antonio and Alegreya Sans, SIL Open Font License, copies in `font/`.
