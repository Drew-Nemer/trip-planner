// Makes the one secret reminders need, on the computer of the person who will
// paste it into the host's settings. It is never shown, stored or sent.

import { makePrivateKey, settingsLink } from "./make-key.js";

const root = document.getElementById("app");
const place = location.hash.slice(1);
const link = settingsLink(place);
/** One key for as long as the page is open, so a second copy is the same. */
const key = makePrivateKey();

function show(copied) {
  root.innerHTML = `<div class="screen">
    <p class="label">Trip planner reminders</p>
    <h1>Add the key for reminders</h1>
    <p>Reminders need one secret key. It's made on this computer, and this page can't send it anywhere. Please don't paste it in our chat.</p>
    <ol class="do steps">
      <li>
        <button type="button" id="copy"${copied ? ' class="plain"' : ""}>${copied ? "Copied. Copy again" : "Copy a new key"}</button>
      </li>
      <li>
        <a class="button${copied ? "" : " plain"}" href="${link}" target="_blank" rel="noopener">Open the form in Vercel</a>
        <span>The name is already filled in. Paste the key into <strong>Value</strong> and choose <strong>Save</strong>.</span>
      </li>
      <li>Tell me <strong>"the key is in"</strong> in our chat. I'll do the rest.</li>
    </ol>
    <p id="trouble" class="note problem" role="alert" hidden></p>
  </div>`;
  document.getElementById("copy").addEventListener("click", copy);
}

async function copy() {
  try {
    await navigator.clipboard.writeText(await key);
    show(true);
    document.getElementById("copy").focus();
  } catch {
    const trouble = document.getElementById("trouble");
    trouble.textContent =
      "This browser wouldn't copy the key. Try again, or open this page in Chrome or Safari.";
    trouble.hidden = false;
  }
}

if (link) show(false);
else
  root.innerHTML = `<div class="screen">
    <p class="label">Trip planner reminders</p>
    <h1>This link is missing its end</h1>
    <p>Open the full link from our chat. The part after # says which copy of the app the key is for.</p>
  </div>`;
