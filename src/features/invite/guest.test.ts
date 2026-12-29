import { describe, expect, it } from "vitest";
import { readInvite } from "./guest";

const maya = { id: "maya", name: "Maya" };
const alex = { id: "alex", name: "Alex" };
const kim = { id: "kim", name: "Kim" };
const unnamed = { id: "unnamed", name: "Me" };

describe("readInvite", () => {
  it("says who sent it and who it is for", () => {
    expect(readInvite([maya, alex, kim], { by: "maya", to: "alex" })).toEqual({
      sender: "Maya",
      guest: "alex",
      people: [maya, alex, kim],
    });
  });

  it("knows the guest when only one other person is there", () => {
    expect(readInvite([maya, alex], { by: "maya" }).guest).toBe("alex");
  });

  it("asks when it could be more than one of them", () => {
    expect(readInvite([maya, alex, kim], { by: "maya" }).guest).toBeNull();
    expect(readInvite([maya, alex], {}).guest).toBeNull();
  });

  it("takes the guest for someone new when only the sender is there", () => {
    expect(readInvite([maya], { by: "maya" }).guest).toBe("new");
    expect(readInvite([maya], {}).guest).toBe("new");
  });

  it("shrugs at people who are not there any more", () => {
    expect(readInvite([maya, alex, kim], { by: "x", to: "y" })).toMatchObject({
      sender: null,
      guest: null,
    });
  });

  it("never offers a guest to be the one whose name is still “Me”", () => {
    expect(readInvite([unnamed, alex, kim], { by: "unnamed" })).toEqual({
      sender: null,
      guest: null,
      people: [alex, kim],
    });
    expect(readInvite([unnamed], {}).guest).toBe("new");
  });
});
