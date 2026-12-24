# Niyeay

A phone-first Khmer speaking game (the name means "speak"). There's no Khmer script anywhere on screen: every line is sounded out in English letters, with the meaning underneath. It shows you a word or line, you say it out loud, and the screen turns:

- **green**: it understood you
- **yellow**: close, with the word to work on marked
- **red**: it didn't get it

Speaking is the main mode. **Learn** is the second one, and it uses no AI at all: it teaches four new words or lines at a time (meaning, word by word breakdown, how the line is built, voice), checks you know what they mean, has you type them with the first letters showing, then from memory. When you're working from memory, in either mode, you can tap a hidden word to hear it once. What you learn comes back for review on a schedule, and each lesson ends by sending you to say those words out loud.

There are 110 key words and lines in 8 sets. Flirting comes first, basics last. There are also 3 role plays where the other person talks and your spoken answer decides what happens next. Lines you get right come back later with the text hidden.

It's separate from the budget app in this repo and shares no code or data with it.

## Put it on Cloudflare

From this folder:

```sh
npm install
npx wrangler deploy
```

That builds the front end and creates a Worker called `niyeay`. To deploy from GitHub instead, create a new Worker from this repository in the Cloudflare dashboard, name it `niyeay` and set the root directory to `khmer`.

No keys, database or secrets are needed. The microphone only works over https, which workers.dev gives you.

## Who listens

| | Chrome's listener | Online listener |
|---|---|---|
| Used on | Chrome on Android and computers | iPhone, iPad, Safari, Firefox, or if Chrome's fails |
| How | Google turns speech into Khmer text, `src/shared/khmer.ts` compares the sounds | The Worker asks Cloudflare's `clef-omni` whether you said the same as the app's recording |
| Cost | Free | Workers AI: about 300 tokens for a word and 800 for a line |

The free Workers AI allowance (10,000 neurons a day) covers roughly 900 lines a day. After that the online listener stops and says so. Cloudflare's docs say it resets at 00:00 UTC, but on 24 December 2026 it was still refusing two hours later with nothing used that day, and [other free accounts report the same](https://github.com/cloudflare/cloudflare-docs/issues/34137). Each visitor is limited to 40 tries a minute.

Recordings are sent to Google or Cloudflare to be checked. This app doesn't store them. Progress stays in the browser.

### How good the online listener is

Measured with the prompts in `src/worker/judge.ts` and the cut-offs in `src/shared/listen.ts`:

| Test | Green | Yellow | Red |
|---|---|---|---|
| 60 clips of real Khmer speakers, right phrase | 46 | 9 | 5 |
| Same speakers, wrong phrase | 1 | 3 | 56 |
| 28 lines, synthetic voice, right | 26 | 2 | 0 |
| Same lines with one word dropped or swapped | 6 | 13 | 9 |

The real-speaker rows use the overall score only, on phrases from Google's FLEURS set rather than this app's. It's weakest at spotting one wrong word in an otherwise good line.

Checked live on 24 December 2026, through the deployed Worker:

| Test | Green | Yellow | Red |
|---|---|---|---|
| All 68 lines of two words or more, synthetic voice, right | 62 | 5 | 1 |
| 8 wrong lines | 0 | 0 | 8 |
| 4 wrong single words | 0 | 2 | 2 |

The model can't hear "nah" reliably, so its score for that word is ignored. Before that, five correct lines could never go green. The cost: leaving "nah" off the end now passes on 7 of 11 lines.

## Quiz out, Learnt and the dictionary

**Quiz out** gives you the English and nothing else. Pass, and the word moves to **Learnt**. If the marker is too strict about how you spelled the sounds, "I got it right" overrules it (in Learn mode too, unless you listened to a word first).

Learnt words come back for a check at growing gaps: a day or more at first, then 3, 7, 16, 35, 75 and 150 days. Miss one and it goes back to Learn. Quizzing early doesn't stretch the gap.

The **dictionary** lists everything with the odds that you'd recall it right now. The odds fall over time along the FSRS forgetting curve, and more slowly the more checks you've passed. Checks are timed for when they're still about 90%. They're an estimate from typical learners, not fitted to you. The code is in `src/web/memory.ts`. Saying a line right in a speaking round with the words hidden counts too.

## How typing is marked

`src/shared/typed.ts` compares letters, on the device. There is no single right way to write Khmer in English letters, so `oo`/`ou`, `w`/`v`, `j`/`ch`, `ae`/`ea`, a missing `h`, a doubled letter or a small vowel inside a cluster ("pinaek" for `phnaek`) all pass, and so do common spellings such as "awkun" for `or-kun`. A different word doesn't: the tests check that no phrase is ever accepted as another. The teaching notes are in `src/shared/tips.ts` and the lesson plan in `src/web/lesson.ts`.

## Change the phrases

Phrases are in `src/shared/phrases.ts` and role plays in `src/shared/scenes.ts`. After changing any Khmer, make the missing recordings (needs `ffmpeg` and `pip install edge-tts`):

```sh
npx tsx scripts/audio-list.ts | python3 scripts/make-audio.py
```

`npm test` fails if a line or a single word has no recording. The recordings are Microsoft's Khmer voices, fetched with `edge-tts`, an unofficial client. Check the licensing before using them in anything commercial.

A native speaker hasn't checked the phrases yet.

## Work on it

```sh
npx wrangler dev   # the whole app; the online listener needs you to be logged in to Cloudflare
npm test
npx tsc --noEmit
```
