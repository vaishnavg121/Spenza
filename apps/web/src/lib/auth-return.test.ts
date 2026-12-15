import { describe, expect, it } from "vitest";
import { safeAuthReturnPath } from "./auth-return";

describe("safeAuthReturnPath", () => {
  it("preserves local invite and protected dashboard destinations", () => {
    expect(safeAuthReturnPath("/join/abc.DEF_123-xyz")).toBe("/join/abc.DEF_123-xyz");
    expect(safeAuthReturnPath("/dashboard/search?q=weekend%20trip")).toBe("/dashboard/search?q=weekend%20trip");
    expect(safeAuthReturnPath("https://spenza-nu.vercel.app/dashboard/groups/group-id?view=expenses", "spenza-nu.vercel.app"))
      .toBe("/dashboard/groups/group-id?view=expenses");
    expect(safeAuthReturnPath("http://localhost:3000/join/abc", "localhost:3000")).toBe("/join/abc");
  });

  it("rejects foreign hosts, ambiguous input and non-application routes", () => {
    expect(safeAuthReturnPath("https://attacker.example/join/token")).toBeUndefined();
    expect(safeAuthReturnPath("https://spenza-nu.vercel.app@attacker.example/dashboard", "spenza-nu.vercel.app")).toBeUndefined();
    expect(safeAuthReturnPath("https://spenza-nu.vercel.app:8080/dashboard", "spenza-nu.vercel.app")).toBeUndefined();
    expect(safeAuthReturnPath("//attacker.example/join/token")).toBeUndefined();
    expect(safeAuthReturnPath("/\\attacker.example/dashboard")).toBeUndefined();
    expect(safeAuthReturnPath(["/dashboard", "/join/token"])).toBeUndefined();
    expect(safeAuthReturnPath("/dashboardone")).toBeUndefined();
    expect(safeAuthReturnPath("/dashboard/%2F%2Fattacker.example")).toBeUndefined();
    expect(safeAuthReturnPath("/join/.")).toBeUndefined();
    expect(safeAuthReturnPath("/join/..")).toBeUndefined();
  });
});
