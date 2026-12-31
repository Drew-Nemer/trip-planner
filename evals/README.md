# Does the app understand what it is told?

`telling/` holds 52 made-up sentences, said the way people dictate a trip, and
what should come of each. A run scores them against marks that were set before
the first run (`telling/gates.ts`). A missed mark is reported, never moved.

```sh
npm run eval                                 # the fixed rules, on this computer
ANSWERS=preview-1,preview-2 npm run eval     # and the AI, from kept answers
REPORT=report.md FULL=1 npm run eval         # into a file, with what came out
EVAL_SRC=/path/to/other/src npm run eval     # another version of the app
SET=fresh npm run eval                       # the second set, SET=third the third
SET=surprise npm run eval                    # things nobody planned for
SET=fourth npm run eval                      # packing by voice, whole weekends
```

The checks on GitHub don't run it: a low score is something to work on, not a
broken build.

## What is compared

- **Rules alone**: the app without any AI.
- **As in the app**: `isTelling` decides on the phone first. A line it takes for
  one plain plan is that plan, and the AI never sees it.
- **The AI for every line**: what it would be if the AI read all of them.

## Rules for the sentences

- All made up. This repository is public, so nobody's real words, places or
  dates go in, and neither does the link of a household.
- Nobody tunes the reader on them. A fault gets a sister with other words in
  the reader's own tests, or the score stops meaning anything.

- `telling/fresh-cases.ts` is a second set of 33, written after the reader had been
  repaired for the kinds of mistakes the first set showed. Its writer hears the
  score and the kinds of mistakes, never the sentences. The sets are never added
  up.
- `telling/third-cases.ts` is a third set of 35, for the repairs that came after.
- `telling/surprise-cases.ts` holds 20 sentences about things nobody planned for:
  bought on the trip, gifts, odd things to pack, brands that don't exist, hair,
  skin and makeup. Here right means: every thing comes out, with its words, as a
  thing. "Everything else" is always a fitting place for it, a wrong drawer is
  not, and a plan with an hour nobody said isn't either. One more mark belongs to
  this set: no thing is lost or turned into something else without a word (100%).
- `telling/fourth-cases.ts` holds 31 for the version after that: packing by voice on
  the packing screen, things bought there, things the app has never heard of,
  sisters of the repaired mistakes, and two whole weekends in one breath. Cases with
  `isPacking` need a third trip, with the bags and things in `telling.eval.ts`.

Every report also counts the sentences in which something was named and stands
nowhere on the list, not even under "Not clear". Without the AI much may be
unclear, but nothing may be gone.

## Fetching answers of the AI

Kept answers are in `telling/answers/<name>.json`, as
`{ "<id>": { "told": …, "ms": 900 } }`. They come from the server action `hear`,
which reads a sentence and saves nothing. Use the preview with a made-up
household and two trips from March 5 to 8, 2027: an empty one, and one with the
plans in `telling.eval.ts` for the cases with `hasPlans`. Only the names, days,
hours and notes that are scored are kept.

The model doesn't answer the same way twice, so fetch two runs.

## Results

December 30, 2026. Whole sentences right, with the mark at 80%:

| | Rules alone | As in the app | The AI for every line |
|---|---|---|---|
| Live that day (0132e83), 28 sentences | 5 | 8 | 13 |
| Next version (3617583), the same 28, two runs | 11 | 14 and 15 | 21 and 22 |
| Next version, all 52, two runs | 25 | 28 and 29 | 37 and 38 |
| The one after (77aedb4), all 52, two runs | 32 | 38 and 38 | 38 and 38 |
| With the second repairs (c973997), all 52, two runs | 34 | **45 and 43** | 45 and 43 |
| With the third (1d73bb2), all 52, two runs | 35 | **49 and 49** | 48 and 48 |
| 0973bfd, not released, all 52, two runs | 35 | 46 and 47 | 45 and 46 |
| 3494813, all 52, two runs | 35 | **50 and 51** | 49 and 49 |
| 0dcc57c, all 52, four runs | 35 | **50, 49, 51 and 48** | 49, 48, 49 and 46 |
| dbcc111, all 52, two runs | 35 | **48 and 50** | 47 and 49 |
| 798271a, all 52, two runs | 35 | **48 and 50** | 47 and 48 |
| c66ea54, all 52, two runs | 35 | **51 and 49** | 50 and 48 |
| 5c62491, all 52, two runs | 35 | **49 and 49** | 47 and 47 |
| 4f4c04a, all 52, two runs | 35 | **48 and 49** | 47 and 47 |
| 066cd02, all 52, two runs | 35 | **50 and 51** | 49 and 50 |
| fb447a1, all 52, three runs | 35 | **46, 52 and 48** | 44, 51 and 47 |
| 3470936, all 52, two runs | 35 | **47 and 48** | 46 and 46 |

The second set, whose sentences nobody had repaired anything for. 80% would be 27
of 33:

| | Rules alone | As in the app | The AI for every line |
|---|---|---|---|
| 77aedb4, two runs | 13 | 20 and 20 | 21 and 21 |
| c973997, two runs | 14 | 21 and 20 | 24 and 23 |
| 1d73bb2, two runs | 17 | 26 and 25 | 28 and 26 |
| 0973bfd, two runs | 18 | 27 and 29 | 28 and 30 |
| 3494813, two runs | 18 | 29 and 28 | 30 and 27 |
| 0dcc57c, four runs | 18 | 30, 27, 28 and 28 | 31, 28, 29 and 29 |
| 798271a, two runs | 18 | 29 and 28 | 30 and 29 |
| c66ea54, two runs | 18 | 28 and 28 | 29 and 29 |
| 5c62491, two runs | 18 | 28 and 27 | 29 and 27 |
| 4f4c04a, two runs | 18 | 27 and 29 | 27 and 30 |
| 066cd02, two runs | 18 | 27 and 29 | 29 and 30 |
| fb447a1, three runs | 18 | 26, 29 and 28 | 28, 31 and 30 |
| 3470936, two runs | 18 | 27 and 28 | 29 and 30 |

The third set, 80% would be 28 of 35:

| | Rules alone | As in the app | The AI for every line |
|---|---|---|---|
| c973997, two runs | 16 | 25 and 25 | 28 and 28 |
| 1d73bb2, two runs | 20 | 27 and 29 | 29 and 31 |
| 0973bfd, two runs | 20 | 28 and 27 | 27 and 27 |
| 3494813, two runs | 21 | 28 and 30 | 28 and 30 |
| 0dcc57c, two runs | 21 | 29 and 29 | 29 and 29 |
| 798271a, two runs | 21 | 27 and 29 | 27 and 29 |
| c66ea54, two runs | 21 | 29 and 29 | 29 and 29 |
| 5c62491, two runs | 21 | 30 and 30 | 30 and 30 |
| 4f4c04a, two runs | 21 | 29 and 31 | 29 and 31 |
| 066cd02, two runs | 21 | 29 and 29 | 29 and 29 |
| fb447a1, three runs | 21 | 29, 30 and 30 | 29, 30 and 30 |
| 3470936, two runs | 21 | 31 and 30 | 31 and 30 |

The surprises, 80% would be 16 of 20. The same line can also be typed on the
packing screen, where a line is things to pack:

| | Rules alone | As in the app | On the packing screen | The AI for every line |
|---|---|---|---|---|
| ef89237, two runs | 9 | 14 and 13 | 13 and 12 | 16 and 14 |
| 1d73bb2, two runs | 10 | 14 and 15 | 13 and 13 | 16 and 16 |
| 0973bfd, two runs | 17 | 17 and 16 | 14 and 13 | 17 and 16 |
| 3494813, two runs | 17 | 18 and 18 | 18 and 18 | 18 and 18 |
| 0dcc57c, two runs | 17 | 18 and 18 | 18 and 18 | 18 and 18 |
| dbcc111, two runs | 17 | 17 and 16 | 17 and 16 | 17 and 16 |
| 798271a, two runs | 17 | 18 and 16 | 18 and 16 | 18 and 16 |
| c66ea54, two runs | 17 | 17 and 18 | 17 and 18 | 18 and 18 |
| 5c62491, two runs | 17 | 16 and 17 | 16 and 17 | 16 and 17 |
| 4f4c04a, two runs | 17 | 17 and 17 | 17 and 17 | 17 and 17 |
| 066cd02, two runs | 17 | 18 and 18 | 18 and 18 | 18 and 18 |
| fb447a1, three runs | 17 | 18, 18 and 18 | 18, 18 and 18 | 18, 18 and 18 |
| 3470936, two runs | 17 | 17 and 18 | 17 and 18 | 17 and 18 |

Of 40 things in them, 5 to 7 were lost or turned into something else without a
word, on the packing screen 8 or 9, with either version. Brands nobody knows were
kept as said every time.

The fourth set, 80% would be 25 of 31. In 1d73bb2 nothing of it was built yet:

| | Rules alone | As in the app | Of these, on the packing screen | The AI for every line |
|---|---|---|---|---|
| 1d73bb2, two runs | 9 | 17 and 18 | 2 and 2 of 11 | 25 and 26 |
| 0973bfd, two runs | 18 | 25 and 26 | 9 and 10 of 11 | 26 and 26 |
| 3494813, two runs | 19 | 28 and 27 | 10 and 10 of 11 | 28 and 27 |
| 0dcc57c, two runs | 19 | 28 and 27 | 9 and 10 of 11 | 28 and 27 |
| dbcc111, only the packing screen, two runs | | | 11 and 11 of 11 | |
| 798271a, two runs | 19 | 28 and 27 | 11 and 10 of 11 | 27 and 27 |
| c66ea54, two runs | 19 | 26 and 27 | 9 and 9 of 11 | 26 and 27 |
| 74e1f58, two runs | 19 | 30 and 27 | 11 and 9 of 11 | 30 and 27 |
| 5c62491, two runs | 19 | 29 and 27 | 11 and 9 of 11 | 28 and 27 |
| 4f4c04a, two runs | 19 | 29 and 28 | 10 and 11 of 11 | 29 and 28 |
| 066cd02, two runs | 19 | 29 and 28 | 11 and 10 of 11 | 29 and 28 |
| fb447a1, two runs | 19 | 28 and 26 | 11 and 9 of 11 | 27 and 25 |
| 3470936, two runs | 19 | 26 and 26 | 9 and 10 of 11 | 26 and 26 |

The two whole weekends (19 and 17 plans) took 4.6 to 8.2 seconds; the app waits 8
for the AI.

0973bfd lost ground in the first and the third set for one reason: where the AI
said that a sentence holds nothing for the trip, the rules read it after all and
made a plan of it.

With 3494813 every set meets the mark, in both runs. By then its writer had heard
the kinds of mistakes in all five, never the sentences, so the next version needs
new ones.

What comes and goes with the AI: once in two runs with 3494813 the day said at
the start of a breath was lost, and all its plans stood on the day being looked
at. 0dcc57c gives such plans the day she named. That sentence was right in all
four runs since, and no plan stood on a wrong day that was right before.

0dcc57c scores a little lower in the first set, and that is the AI answering
differently each time: the change only gives new plans the day that was named and
left out, and none of the sentences missed is about that. One run says little.

dbcc111 only changes where "everything else" goes on the packing screen. What it
missed anew in the other sets came and went too: "Got a mug for a friend", missed
in both runs, was right 13 times of 14 when asked again.

798271a leaves out what she leaves out of "everything". The five sets hardly speak
of that, so they only show that nothing else got worse. The one miss on the
packing screen came and went before as well: "Make the socks four pairs" is heard
as a new thing called "Pairs" about every second time.

c66ea54 also leaves out what a second thought names ("everything is packed, only my
socks are still wet"). Its new miss on the packing screen is not from that change:
"The headphones go in my carry-on" came back from the AI as packed 6 times of 12,
and never before that afternoon. The reader takes the AI's word for it.

Leaving something out has a test of its own, not kept here because it is judged
against a half filled trip on the test copy. In 114 tries with 38 sentences,
something she leaves out was ticked or put in the bag 32 times in 798271a and never
in c66ea54. In 120 tries with sentences new to everybody it was 2.

5c62491 takes "can you add" for an ask, "it goes in my bag" for a place, and hears
"but I can't find it". In the first set one dinner without a day landed on Friday
instead of Sunday, once; asked 14 more times it was right each time. In the test
about leaving something out nothing was ticked that she left out, again in 114
tries. "I'm done packing except for it", without the word "everything", still ticks
the one thing that isn't packed, 5 times of 72, and 11 of 72 in c66ea54.

4f4c04a reads "I'm done packing" as "everything is packed". What is left out of it
with "except", "besides", "apart from", "minus" or "but not" was never ticked, in 42
tries, and the rest always was. "Just not the hat" and "all but the hat" still tick
the hat now and then, 3 times of 34. Nothing got worse in the test about leaving
something out (0 of 178 tries). "Everything is packed and we leave at eight" is not
understood: "leave" is taken for a second thought, a rule that c66ea54 has as well.
Nothing is ticked then.

066cd02 knows when a coach leaves from when it gets in. In 25 new sentences about
coaches, buses, trains and flights, asked four times each, the two were never
swapped. But an hour said with "lands", "pulls in", "is due in" or "gets back" is
often lost without a word, as in 0f35904: the plan is there, the hour isn't. Where no
place was said, about one journey in five is called "Coach to destination" or the
like. Nothing left out was ticked, in 195 tries.

fb447a1 (December 31) keeps the hour something lands. In 43 new sentences about
landing, getting back and riding on, asked three times each, 109 of 129 tries were
right; of the 14 asked before, 36 of 42 keep the hour, where 6495c86 kept 9. In 4 of
60 arrivals the AI still takes "we land Friday" for "we have arrived", and nothing is
planned; 6495c86 does the same. Nothing left out was ticked in the 114 tries asked
before. With "bar" in place of "except" it was, in 9 of 42. A whole weekend told in
one breath took the AI longer than the 8 seconds the app waits, both times, so the
rules read it. The first of the three runs of the second set is one below its mark.

3470936 (December 31, meant for after the weekend) waits up to 20 seconds, by the
length of what was told. Every set meets its mark in both runs. While they ran the
test copy went on to ffba47f, which asks and reads the same. The 43 sentences about
landing and getting back were right in 122 of 129 tries, 109 in fb447a1. With "bar"
nothing left out was ticked, in 8 tries. Three weekends told in one breath, up to
514 letters and 20 things, were read by the AI 9 times of 9, in 4.1 to 9.7 seconds.
One of 1,074 letters and about 36 things never was, 3 times of 3: the answer could
not be used, because it was cut off at 3,000 tokens. Up to its 26th thing it was
read well. With b36035b, which leaves room for 8,000, the whole of it was read 3
times of 3, in 11.7 to 14 seconds.

The live version was asked in a trip that had other plans. Sentences that ran
into those, or that are about a Monday, were left out.

After the first run, some of the sentences for one plan at a time were replaced,
and some expected answers corrected for every way alike: photos taken on the way
may stand in the note, "Get ready" is a name, a wine tasting may count as food,
and a trolley ride may be named after where it goes. The marks stayed as they
were.

77aedb4 is the first reader that lets the AI read whatever the phone is not
sure of. Before it was scored, "Getting ready for dinner" stopped counting as the
dinner itself, for every version alike; the older numbers are the same either way.
Its writer has since been told the faults as patterns, without the sentences, so
new sentences belong beside these before the score is trusted much further.

After the second set was scored, its kinds of mistakes went to the reader's
writer too, and with them the wording of one sentence, `last-day`. The next score
needs that one replaced and some new ones.

The hour a stay is left (`draft.out`) is scored in the third set only; the first
answers were kept without it.
