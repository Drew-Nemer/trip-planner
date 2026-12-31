import { describe, expect, it } from "vitest";
import { arrivalIn } from "./gets-in";
import { isTheirRide } from "./whose-ride";

/** Asked of the last part of what was told, the one that says it. */
const isTheirs = (text: string) => {
  const said = text.split("| ").at(-1) ?? "";
  const told = arrivalIn(said);
  return told && isTheirRide(told, said, text.replace("| ", ""));
};

describe("whose arrival it is", () => {
  it.each([
    "we land at 1:05",
    "I think we land at 1:05",
    "Friday at 1:05 PM we land",
    "land at 1:05",
    "our connecting flight should land at 1:05",
    "Delta flight 212 lands at 1:05",
    "Friday's flight lands at 1:05",
    "the coach home gets in at 5:10",
    "the train to Lakeport arrives at 5:10",
    "My mom and | I land at 1:05",
    "Our flight leaves at 9 and | lands at 11:30",
    "June brings her skis. | The coach gets in at 5:10",
    "The rental car is at 2, | the plane lands at 1:05",
    "Then we’ll land at 1:05",
    "Get Thai food at 5, | the flight lands at 1:05",
    "Wait for the shuttle at 5:30, | the coach gets in at 5:10",
    "My sister and I pack at 9, | our flight lands at 1:05",
  ])("is theirs: %s", (text) => {
    expect(isTheirs(text)).toBe(true);
  });

  it.each([
    "she lands at 3",
    "they land at 3",
    "my mom lands at 3",
    "everyone lands at 3",
    "the kids land at 4",
    "June's flight lands at 3",
    "June’s flight is Friday and | the flight lands at 3",
    "her flight lands at 3",
    "the kids bus gets in at 5:10",
    "the bus with the band pulls in at 8",
    "June is on the 9 AM flight and | lands at 11:30",
    "Pick up June at 3:30, | the flight lands at 3",
    "Meet them at the station, | the train gets in at 5:10",
    "My sister is coming Friday, | the flight lands at 3",
    "Pick up my parents Friday at 3:30, | the flight lands at 3",
    "Pick my sister up at 3:30, | the flight lands at 3",
    "Go get Mom at 3:30, | the plane lands at 3",
    "Go get June at 3:30, | the plane lands at 3",
    "Wait for Grandma, | the train gets in at 5:10",
    "Drive to the station to meet Grandma, | the train arrives at 4:20",
    "Airport run for June at 3:30, | the flight lands at 3",
  ])("is somebody else's, or could be: %s", (text) => {
    expect(isTheirs(text)).toBe(false);
  });

  it.each([
    "pack snacks because the train gets in at 9",
    "if we land at 1:05 we can get lunch",
    "dinner is late since our flight lands at 8",
  ])("is only mentioned: %s", (text) => {
    expect(isTheirs(text)).toBe(false);
  });
});
