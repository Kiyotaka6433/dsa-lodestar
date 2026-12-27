# Lodestar

335 algorithms and data structures, drawn step by step beside their C++ code. As a **website** and inside **VS Code**.

- **Lessons.** Step forwards and backwards, change the input, and watch the picture and the code line move together.
- **Notes for beginners.** The question, the words, the slow way, the trick and a small example by hand. Proofs and common mistakes follow.
- **Pattern tree.** Start with what a problem gives you, follow the sentences that are true, and arrive at the algorithm.
- **Practice.** 2,251 free LeetCode questions, tagged with the topic they need. No paid questions.

## Website

Open [docs/index.html](docs/index.html) in a browser. There is nothing to install or build. What you save stays in your browser.

To put it online with GitHub Pages: **Settings > Pages > Deploy from a branch**, branch `main`, folder `/docs`.

## VS Code extension

It has the whole website inside VS Code, and also:

- opens LeetCode problems by number or name, with the statement beside your code
- runs and debugs the samples on your computer in C++, Java and Python
- stress-tests your solution against a slow reference and shrinks the failing case
- keeps a review queue, a mistake journal and timed contests

To install it, download [dsa-cockpit-1.3.0.vsix](download/dsa-cockpit-1.3.0.vsix). In VS Code press `Ctrl+Shift+P`, run **Extensions: Install from VSIX...** and choose the file.

Then set **dsa.problemsFolder** in the VS Code settings to a folder for your problems. Press `Alt+D`, let go, then `V` for the visualizer or `K` for all shortcuts. C++ needs `g++`, Java a JDK, Python `python`. It was built and tested on Windows.

## Folders

| Folder | What it holds |
| --- | --- |
| `docs/` | the website (the source of the lessons, pages and styles) |
| `extension/` | the VS Code extension; `node extension/sync-site.mjs` copies the website into it |
| `download/` | the extension as one installable file, made by `bash extension/build-vsix.sh` |
| `content/` | the notes and the question tags in editable form |

## Change something

```
node extension/test/tools/build-notes.mjs --write      # after editing content/notes
node extension/test/tools/build-problems.mjs --write   # after editing content/questions.json
node extension/sync-site.mjs                           # docs/ into the extension
node --test extension/test/*.test.mjs                  # needs g++, java and python
```

More about the lessons, their sources and known gaps: [extension/VISUALIZER.md](extension/VISUALIZER.md).

## Note

A fan-made look inspired by Neon Genesis Evangelion, without its artwork. Not connected to LeetCode or to the makers of Evangelion. Questions link to LeetCode; no statements are copied.
