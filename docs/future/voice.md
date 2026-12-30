# Real voice input

A microphone in the app: talk, and watch the plans appear. Release 4.

## Why

The first real trip was told by voice, with the dictation of the phone's
keyboard. That works, and it has three weak spots: the keyboard has to be open,
its Done key also means "Add", so stopping too early saved half a sentence, and
the app can't tell a pause from the end.

## Ways to do it

| Way | For it | Against it |
|---|---|---|
| **The keyboard's dictation** (today) | Free, nothing to build, no new service | The three weak spots above |
| **The browser's own speech recognition** | Free | WebKit, which makes the iPhone's browser, said in 2021 that it is not available in web apps on the home screen, which is how Tripkit is used, and closed that report without a fix ([225298](https://bugs.webkit.org/show_bug.cgi?id=225298)). A second report, open since August 2026, says it stops giving results on iPhones, in Safari and from the home screen ([321436](https://bugs.webkit.org/show_bug.cgi?id=321436)) |
| **Record, then send it to a service that writes it down** | Works wherever a web app may record. The AI kit in the app can already do it ([Vercel's guide](https://vercel.com/docs/ai-gateway/modalities/speech-to-text)), whole recordings or live | A voice goes to an outside service. It costs by the minute. See "Privacy" |
| **A speech model on the phone itself**, such as Whisper through [Transformers.js](https://huggingface.co/docs/transformers.js/guides/webgpu) from Hugging Face | Private, and free to use | A large first download, and nobody has tried here how fast and how right it is on an iPhone |

**Suggestion:** record and send, if a service with the right privacy terms is
found. Otherwise the model on the phone. Not the browser's own recognition.

### Privacy

Every AI call in the app asks for services that keep nothing and don't train on
it (`zeroDataRetention` in `src/features/telling/by-model.ts`). None of the five
speech models checked in Vercel's
[list](https://vercel.com/ai-gateway/models?modality=audio:transcription) offered
that. The list is longer, so look again first. Without such a service, voice needs
a clear yes from the person speaking.

### Cost

The prices seen there were between a quarter and two thirds of a cent a minute, so
an hour of talking would cost 15 to 40 cents, well inside $5 a month. The app may only use
what is prepaid today (`only: ["token-pass"]`), and whether that covers speech is
not known.

## What it would do

- Hold or tap to talk. Words appear while talking.
- A pause does not end it. Only a tap, or a long silence, does.
- What was heard goes into the same list, "Is this right?", as typed words do.
- A name the app got wrong can be fixed with a tap, without starting over.
- Later: it asks its one question aloud and hears the answer.

## What exists already

- `src/features/telling/`: everything after the words are there.
- The AI kit (`ai`, version 7.1.22) is new enough to turn speech into text.

## Open questions

- **Drew:** may a voice be sent to an outside service at all? On which terms?
- **Drew:** may it cost money, inside the $5 a month?
- Does recording work, and keep working, from the home screen of a real iPhone?
- With no signal: keep the recording and read it later, or fall back to typing?

## First step

A test page on the preview copy, never on the live app: record ten made-up
sentences on a real iPhone, from the home screen, and compare three things with
the keyboard's dictation: how many names and hours come out right, how long it
takes, and what it costs.

## Done when

Ten sentences told in a row give the right plans at least as often as the
keyboard's dictation does, and nothing is saved because someone took a breath.
