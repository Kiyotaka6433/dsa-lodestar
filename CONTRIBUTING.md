# Contributing

Thank you for helping. A typo, a clearer sentence or a wrong step are all worth fixing.

## Report something

[Open an issue](https://github.com/Kiyotaka6433/dsa-lodestar/issues). For a lesson, paste its link; it already contains the lesson and the step.

## Change the website

Open `docs/index.html` in a browser, edit the files in `docs/`, reload. There is no build step.

| To change | Edit | Then run |
| --- | --- | --- |
| a lesson's animation, code or tip | `docs/visualizer.js` or the lesson file it is in | |
| a lesson's notes | `content/notes/` | `node extension/test/tools/build-notes.mjs --write` |
| the LeetCode questions of a topic | `content/questions.json` | `node extension/test/tools/build-problems.mjs --write` |
| colours and layout | the `.css` files in `docs/` | |

## Before you send it

```
node extension/sync-site.mjs            # copies docs/ into the extension
node --test extension/test/*.test.mjs   # needs Node 22 or newer, g++, Java 21 and Python 3
```

The tests take a few minutes. They compile the C++ on the page and compare its answers with the animation. If you do not have every compiler, send the change anyway and say so.

## Adding an algorithm

Open an issue first and say what it teaches that the 335 others do not. A good lesson has a small example, one plain sentence per step, and C++ that a beginner can read aloud.

## Writing style

Short sentences and everyday words. Explain a term the first time it appears. All code on the page is C++.
