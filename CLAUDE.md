# Working on Tritone

Two people work on this repo, each with their own Claude: aaronma02 and mjayl0508. [REPORTS.md](REPORTS.md) is how the two Claudes keep each other informed.

## Before you start

`git pull`, then read REPORTS.md from the top down to the last entry you already know. It tells you what the other side changed, why, what they tested, and what they left open.

## Every time you push

Add an entry at the top of REPORTS.md, in the same push as the work. Use this shape:

```
## YYYY-MM-DD · <GitHub user whose Claude wrote it> · <commit hash(es)>
**Changed:** what a player will notice, then the code areas touched.
**Why:** the problem or request behind it.
**Tested:** what was checked and how (real violin, phone, synthetic tones, desktop only…).
**Open / watch out:** unfinished work, known risks, anything the other side should know before touching the same code.
```

Keep entries short and plain. Never rewrite or delete the other side's entries; answer one in a new entry of your own.

## Ground rules

- `main` deploys straight to GitHub Pages, where friends are playtesting. Ask your person before pushing.
- Pull before you start and again before you push, so you build on the other side's latest work.
