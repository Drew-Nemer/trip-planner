# An assistant under the surface

The app looks at the whole trip, notices what is missing, prepares the fix, and
asks for one tap. Release 3.

## Why

In the first real use, someone told the app a whole trip in one sitting, by
dictation, on a phone. Almost everything was saved without a question, and the
trouble showed only later, on other screens. For each spot, this is what an
assistant would have done:

| What happened | What it would have done | Extra steps |
|---|---|---|
| Two or three things in one breath became one plan | Split them, and show the rows once before saving | None |
| The hour of arriving was saved as the hour of leaving | "Is that when you arrive?" | One tap |
| A plan landed on the evening before the day it was meant for | Ask when an early hour follows a late one: this day or the next | One tap |
| The same dinner was added twice, once by name and once by hour | "Is this the same dinner?" and join them | One tap |
| A hotel was saved like any other plan | Make it a stay, ask if it is booked and when they leave | Two taps |
| Half a sentence was saved as a plan | Wait for the rest | None |
| The way home was never mentioned | One line after the last day has plans: "How are you getting home?" | One tap, or none |

Single sentences are being fixed this week (C38, C39). So is a small start: the
panel behind the plus opens with "What do you want to do?" and three buttons that
fit the moment, and it warns before a change is saved that collides with
something. What is left for this page is the view of the **whole trip**.

## What it would do

- **Ask what you want to work on.** Opening a trip offers plans, outfits or
  packing, and the app walks along with the one that was picked. It goes by
  what is there: with finished plans it offers packing first.
- **Notice a gap and bring the fix with it.** Not "a night has no bed" but
  "Stay one more night at the hotel?" with yes and no.
- **Suggest the next step** from what was entered: a day outdoors offers what to
  bring for it, a booked dinner offers something to wear.
- **Rearrange a day** when something runs late or falls through.

### When it speaks

- One line, one thing, near the top. Never two at once.
- When a trip is opened, or right after something was added. Never while someone
  is typing, talking or dragging.
- "No" is remembered for that trip. Two in a row and it stays quiet until
  something changes.
- Someone who gets along without it never notices it.

### What it may do

| By itself | Only after a yes | Never |
|---|---|---|
| Sort, split and name what was told | Add, change or remove anything | Book, pay, or write to anyone |
| Find what is missing | Send anything new to an outside service | Make up a place, an hour or a price |
| Prepare a change, ready to look at | | Show up as a character, or as a chat to manage |

## What exists already

- `src/features/telling/`: reads what was told, by rules (`by-rules.ts`) or by a
  model (`by-model.ts`). Both give the same rows, `work-out.ts` turns them into
  steps, `carry-out.ts` saves them, with one list to confirm and one Undo.
- `src/features/itinerary/trip-check.ts` and `trip-problems.ts`: find a night
  without a bed, two plans at once, a booking without a number, no way home.
  They are rules, so they are free and always give the same answer.
- `src/features/next-step/`: the order a trip is easiest to put together in, and
  what was waved away. It is planned for this week's releases.
- `src/features/packing/suggest/`: what to bring, from the plans and the weather.

So the parts that see and the parts that act are there. What is missing is the
part in between, which picks the one thing worth saying now.

## How it could be built

Give the model a few read-only tools (the plans, the findings, the packing list)
and a single tool that **proposes**. A proposal is the same kind of row that
telling already makes, so it goes through the same list, the same yes and the
same Undo. The model can then never do what a person could not do by hand.

Rules first, the model second. Rules find the gaps. The model only words the fix
and handles what the rules can't read.

Ideas to borrow, none of whose code can be seen: Numo (pour everything out by
voice, it sorts), Goblin Tools (one large task into small steps), Tiimo (the day
rearranges itself), Fits (an assistant works with your closet). Open projects
with agentic AI have not been studied yet. Check each licence before taking code:
only MIT-style, with a line in `THIRD_PARTY_NOTICES.md`.

## Open questions

- **Drew:** should the opening question come every time, or only while a trip is
  new or a long time has passed?
- **Drew:** may the packing list be sent to the model? Today only the words told,
  the days, and the names and hours of plans are sent.
- How often may it speak before it is a nuisance? [Learn from use](learn-from-use.md)
  can answer this.
- Looking at a whole trip costs more than reading one sentence. Does it fit in
  $5 a month?

## First step

One gap, no AI: when the last day has plans and no way home, show one line with a
prepared answer, "Add a ride home?", with yes, no and "not sure yet". Watch
whether people tap it.

## Done when

On five made-up trips, each with one thing missing, the app names the right thing,
and one tap fixes it. On a trip with nothing missing it says nothing.
