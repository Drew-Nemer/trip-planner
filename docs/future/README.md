# Future plans

What Tripkit could become after its first real trip. These are concepts, not
promises, and the app that is live today doesn't need them. Written on December
30, 2026.

Each idea has one page: what it is, why (what we saw happen), what already
exists in the code, what is still open, and the first small step. Read the one
you want to start with, answer its open questions, then take its first step.

## Suggested order

The order is a suggestion. Each release makes the next one safer.

| Release | Goal | Pages | Why here |
|---|---|---|---|
| 1. Learn from the first trip | Know what really got in the way, and keep the trip as a record | [Learn from use](learn-from-use.md), [Past trips](past-trips.md), [History](history.md) | Every later choice is a guess without it |
| 2. A trip is easy to start | From an empty trip to a first plan without wondering what to do | [Setting up a trip](trip-setup.md) | The first minutes decide whether someone stays |
| 3. The app plans along | It sees what is missing, prepares the fix, and asks for one tap | [An assistant under the surface](assistant.md) | It needs the steps of release 2 and the measuring of release 1 |
| 4. Just talk | A microphone in the app instead of the keyboard's dictation | [Real voice input](voice.md) | Better ears only help once the app understands well |
| 5. A model that knows trips | A language model that has learned how people talk about trips and packing | [A specialized language model](language-model.md) | Only if release 1 shows that the ready-made model keeps failing |

Smaller things that wait, and what was decided against, are in
[Saved for later](saved-for-later.md).

## What holds for all of them

- **Few steps.** The app is for people who would rather not fill in forms, and
  it has to suit someone with ADHD. One question at a time, and "not sure yet"
  is always an answer.
- **Any order.** Plans, outfits and packing can each come first.
- **Hidden, not hard to find.** No mascot, no name, no separate chat. Help
  stands where the work is.
- **Nothing is saved as a fact that is only a guess**, and one Undo takes back
  one action.
- **Money needs a yes.** AI has a limit of $5 a month today.
- **Privacy.** Sending anything new to an outside service (sound, pictures,
  whole emails) needs a yes first. This repository is public: real names, real
  words, places and dates never go into code, tests, pull requests or these
  pages. Use made-up lines with the same pattern.
- **Data only grows.** Changes to the database add, and never reset.

## How to pick this up again

1. Read the page, and check "What exists already" against the code. Paths were
   right on December 30, 2026.
2. Settle the open questions. Those marked **Drew** are Drew's to answer.
3. Take the first step only. It is chosen to be small, and to show whether the
   idea holds.
4. When an idea is built, delete its page and its row here. The code and the
   pull request tell the rest.

Codes such as C41 are the numbers of the pieces in the master plan. That is a
private page in the Claude project "Vacation / Trip Planner", with every piece,
who had it and how we know it is done.

## A new idea

Copy this into a new page and add a row above.

```md
# Name

One sentence: what someone can do that they can't do today.

## Why
## What it would do
## What exists already
## Open questions
## First step
## Done when
```
