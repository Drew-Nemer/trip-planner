/* biome-ignore-all lint/suspicious/noExplicitAny: for one try only */
/**
 * For one try on the simulated iPhone, never to join. Goes from Outfits to
 * Packing over and over by itself, each time by the phone's copy, and counts
 * how often Safari refused the address and how often the page broke.
 * Sent as text, so it can't use anything from outside.
 */
export function tryOut(page: any, build: string) {
  const KEY = "try-out";
  const { document, localStorage, sessionStorage, location, navigator } = page;
  const EMPTY = { left: 0, done: 0, by: {}, loads: 0, broke: 0, lines: [] };
  const read = () => {
    try {
      return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY)) };
    } catch {
      return { ...EMPTY };
    }
  };
  const change = (how: (run: any) => void) => {
    const run = read();
    how(run);
    localStorage.setItem(KEY, JSON.stringify(run));
    return run;
  };
  const isPacking = () => /\/packing$/.test(location.pathname);
  const isBroken = () => !!document.querySelector("html#__next_error__ form");
  const now = () => Math.round(page.performance.now());
  const add = (line: string) =>
    change((run) => {
      run.lines = [...run.lines, `${build} ${line}`].slice(-40);
    });

  page.tried = {
    broke: () => {
      change((run) => {
        run.broke += 1;
      });
      const html = document.documentElement;
      const key = Object.keys(html).find((it) => it.startsWith("__reactFiber"));
      let at = key && html[key];
      while (at && !at.stateNode?.state?.error) at = at.return;
      const fault = at?.stateNode.state.error;
      add(`BROKE at ${now()} ms: ${fault?.thrownValue ?? fault}`.slice(0, 300));
    },
  };

  /** Which build made the copies on this phone. */
  const copies = async () => {
    const made: Record<string, string> = {};
    const cache = await page.caches.open("pages-v1");
    for (const { url } of await cache.keys()) {
      const { pathname, search } = new URL(url);
      const name = /\/t\/[\w-]+\/(packing|outfits)$/.exec(pathname)?.[1];
      if (!name || (search && search !== "?bag=all")) continue;
      const html = await (await cache.match(url)).text();
      const by = /window%2C%22(R\d)%22/.exec(html)?.[1] ?? "older";
      made[name] = made[name] ? `${made[name]}+${by}` : by;
    }
    return made;
  };

  const step = () => {
    if (isBroken()) return;
    const run = read();
    if (run.left <= 0) return void show();
    show();
    sessionStorage.setItem("took-newest", "yes");
    sessionStorage.removeItem("opened-again");
    if (isPacking()) {
      const isCopy = !!document.documentElement.dataset.kept;
      change((it) => {
        const name = isCopy ? build : `${build} fresh`;
        it.by[name] = (it.by[name] ?? 0) + 1;
        it.done += 1;
        it.left -= 1;
      });
      navigator.serviceWorker.controller?.postMessage({ type: "slow" });
      location.replace(location.pathname.replace("packing", "outfits"));
      return;
    }
    const link = document.querySelector('nav a[href*="/packing"]');
    if (link) link.click();
    // Whatever went wrong, it goes on.
    page.setTimeout(
      () =>
        location.replace(
          location.pathname.replace(/\/t\/([\w-]+).*/, "/t/$1/packing"),
        ),
      link ? 15_000 : 1000,
    );
  };

  let box: any = null;
  const show = async () => {
    if (!/\/t\//.test(location.pathname)) return;
    const run = read();
    box ??= document.body.appendChild(document.createElement("div"));
    const isOn = run.left > 0;
    box.style.cssText = `position:fixed;${isOn ? "top:50px;right:6px" : "inset:auto 6px 90px;max-height:45%;overflow:auto"};z-index:99;padding:6px;font:12px/1.4 monospace;white-space:pre-wrap;word-break:break-word;background:#fff;color:#000;border:2px solid red`;
    if (isOn) {
      box.textContent = `${build} ${run.done}, ${run.left} to go. STOP`;
      box.onclick = () => {
        change((it) => {
          it.left = 0;
        });
        location.reload();
      };
      return;
    }
    const made = await copies();
    box.textContent = `This page: ${build}. On this phone: Packing by ${made.packing}, Outfits by ${made.outfits}.\nOpenings ${run.done} ${JSON.stringify(run.by)}, refused ${run.refused ?? 0}, broke ${run.broke}.\n${run.lines.join("\n")}\n`;
    box.onclick = null;
    const button = (text: string, act: () => void) => {
      const it = document.createElement("button");
      it.textContent = text;
      it.style.cssText =
        "display:inline-block;margin:6px 12px 0 0;padding:12px;border:1px solid #000;font:inherit";
      it.onclick = (event: Event) => {
        event.stopPropagation();
        act();
      };
      box.append(it);
    };
    const start = (many: number) => () => {
      localStorage.setItem(KEY, JSON.stringify({ ...EMPTY, left: many }));
      step();
    };
    button("TRY 100", start(100));
    button("TRY 10", start(10));
    button("HIDE", () => box.remove());
  };

  page.addEventListener("load", () => page.setTimeout(step, 2000));
}
