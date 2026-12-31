import { test } from "@playwright/test";

/** For one run only: how wide Safari's engine makes a person's box. */
const FIG = (svg = "", box = "") =>
  `<div class="box ${box}"><svg class="full ${svg}" viewBox="0 0 240 560"><rect width="240" height="560"/></svg></div>`;
const SHAPES: Record<string, string> = {
  "cq group, goer": `<div class="group cq"><div class="goer">${FIG()}</div></div>`,
  "fixed group, goer": `<div class="group" style="height:200px"><div class="goer">${FIG()}</div></div>`,
  "flow flex, goer": `<div class="flex" style="height:200px"><div class="goer">${FIG()}</div></div>`,
  "flex, block of its own height": `<div class="flex"><span class="block" style="height:200px">${FIG()}</span></div>`,
  "flex, box alone": `<div class="flex" style="height:200px">${FIG()}</div>`,
  "absolute, box alone": `<div class="abs" style="height:200px">${FIG()}</div>`,
  "stand with a ratio": `<div class="flex"><span class="block ratio" style="height:200px">${FIG()}</span></div>`,
  "repair: width on goer": `<div class="group cq"><div class="goer wide">${FIG()}</div></div>`,
  "repair: ratio on goer": `<div class="group cq"><div class="goer ratio">${FIG()}</div></div>`,
  "repair: drawing out of the flow": `<div class="group cq"><div class="goer">${FIG("out")}</div></div>`,
  "repair: drawing says its size": `<div class="group cq"><div class="goer">${FIG("auto")}</div></div>`,
  "repair: box stretches": `<div class="group cq"><div class="goer flex">${FIG()}</div></div>`,
};

test("widths", async ({ page, browser }, { project }) => {
  test.skip(project.name === "computer");
  await page.setContent(`<!doctype html><style>
*{box-sizing:border-box}svg{display:block}body{margin:0}
.trip{position:relative;height:260px;width:390px;container-type:inline-size;overflow:hidden}
.group{position:absolute;right:11px;bottom:0;display:flex;align-items:flex-end}
.cq{--tall:min(12.8rem,calc((100cqw - 11rem)/.6));height:var(--tall)}
.goer{position:relative;height:100%}.wide{width:calc(var(--tall)*240/560)}
.ratio{aspect-ratio:240/560}.flex{display:flex}.block{display:block}.abs{position:absolute}
.box{position:relative;aspect-ratio:240/560;height:100%}.full{width:100%;height:100%}
.out{position:absolute;inset:0}.auto{width:auto}</style>
${Object.entries(SHAPES)
  .map(([name, it]) => `<div class="trip" data-name="${name}">${it}</div>`)
  .join("")}`);
  const said = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".trip")].map((trip) => {
      const wide = (it?: Element | null) =>
        Math.round(it?.getBoundingClientRect().width ?? -1);
      const box = trip.querySelector(".box");
      return `${trip.dataset.name}: holder ${wide(box?.parentElement)}, box ${wide(box)}, drawing ${wide(box?.querySelector("svg"))}`;
    }),
  );
  console.log(
    `\n::notice title=Widths ${project.name} ${browser.version()}::${said.join("%0A")}\n`,
  );
});
