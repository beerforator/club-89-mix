import { describe, expect, it } from "vitest";
import { reviewHash, splitInvitation } from "./invitation";

const token = "b".repeat(48);
describe("Review fragment", () => {
  it.each(["/", "/feed", "/regions?kind=places", "/register?next=%2Fplace%2Fp0-0", "/city/%D0%9E%D0%BC%D1%81%D0%BA"])("keeps %s usable in both modes", path => {
    expect(splitInvitation(path)).toEqual({path,token:undefined});
    const hash=reviewHash(path,token);
    expect(hash.startsWith("#/")).toBe(true);
    expect(splitInvitation(hash.slice(1))).toEqual({path,token});
  });
  it("preserves query fields after the invitation", () => {
    expect(splitInvitation("/regions?review="+token+"&kind=routes")).toEqual({path:"/regions?kind=routes",token});
  });
  it("does not take a broken invite into the app route", () => {
    expect(splitInvitation("/feed?review=oops")).toEqual({path:"/feed", token:undefined});
  });
});
