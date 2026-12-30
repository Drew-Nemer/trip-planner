# A specialized language model

A model that has learned how people talk about trips, trip planning and packing.
Release 5, and only if it turns out to be needed.

## Why

People don't talk in fields. They pile up three plans in one breath, correct
themselves halfway, and say "the hotel" or "that dinner". A ready-made model
handles much of this. Where it keeps making the same mistakes, a model taught on
trips could do better, answer faster and cost less for each sentence.

## The words, in plain language

- **Token.** The small pieces a model cuts text into. Every model brings its own
  way of cutting, so there is nothing to build here. What matters for us is the
  examples.
- **RAG** (retrieval-augmented generation). Looking up the right facts first and
  handing them to the model with the question.
- **Fine-tuning.** Taking a finished model and teaching it one job with many
  examples.
- **Hugging Face.** A place to find open models and collections of examples, to
  teach a model, and to run it.

## The ladder

Climb only as far as needed. Each step costs more, and is worth it only when the
one before it has stopped helping.

1. **Measure.** A set of made-up sentences with the right answers, and a score.
   Without it nobody can say whether a model got better.
2. **Better instructions and rules** for the ready-made model.
3. **Look things up (RAG).** One trip is small enough to hand over whole. Looking
   up pays off once there are many past trips, packing lists and hotels, for
   example "the boots I took last winter".
4. **Fine-tune a small open model** on a few hundred to a few thousand examples.
5. **Train one from nothing.** Not for this app. It costs far more than the app
   is worth, and gives back what the ready-made ones already know.

Andrew Ng gives similar advice: try instructions and simple steps first, look
things up when knowledge is missing, and fine-tune when the last few percent, a
style, speed or cost matter
([When to fine-tune, and when not to](https://www.deeplearning.ai/the-batch/when-to-fine-tune-and-when-not-to)).

## The examples are the real work

- Each example is what someone said, about which trip, and the right rows.
- Cover the patterns, not only the words: several plans in one breath, a
  correction, an hour without morning or evening, a thing that is only a wish,
  packing and plans mixed, the same plan told twice.
- **Where they come from:** made up by hand, varied by a model and checked by a
  person, and later from people who said yes to their words being used.
- **Where they live:** made-up ones can be in this repository. Real ones never
  can, because it is public, and need a private place and a way to delete them.
- Keep some aside that no model is ever taught on. Only those count for the score.

## What exists already

- `src/features/telling/by-model.ts` works with any model that the `TELLING_MODEL`
  setting names, and falls back to rules (`by-rules.ts`) when none answers within
  8 seconds. A new model can be tried without changing the app.
- Its answer has a fixed shape, `reading`, which is also the shape an example
  needs.
- The tests beside those files hold many made-up sentences.
- A scored test with made-up dictations is being made this week.

## Open questions

- **Drew:** is the goal a better app, or also to learn how this is done and to show
  it? Both are good reasons, and the second makes step 4 worth doing sooner.
- What score is good enough? To be set before the first run, not after.
- Running a model of our own means paying for a computer that waits for the next
  sentence. What does that cost next to the $5 a month of today?
- The licence of the open model, and of every collection of examples.

## First step

Run the scored test on the live model and sort the mistakes by kind. If better
instructions fix most of them, stop here.

## Done when

On sentences it has never seen, the taught model scores clearly better than the
ready-made one with our best instructions, at a cost Drew has agreed to.
