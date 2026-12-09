import { afterEach, describe, expect, it, vi } from "vitest";
import { persistTheme, readTheme } from "./theme";

afterEach(() => vi.unstubAllGlobals());
describe("Local theme preference", () => {
  it("defaults to the light theme for missing, unknown or unavailable settings", () => {
    for (const value of [null, "unknown", "light"]) {
      vi.stubGlobal("localStorage", { getItem: () => value });
      expect(readTheme()).toBe("light");
    }
    vi.stubGlobal("localStorage", { getItem: () => { throw Error("blocked"); } });
    expect(readTheme()).toBe("light");
  });
  it("persists only the separate theme preference and reports a failed write", () => {
    const values = new Map([["club89-theme-v1", "light"]]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => values.get(key), setItem: (key: string, value: string) => values.set(key, value) });
    expect(readTheme()).toBe("light");
    persistTheme("dark");
    expect(readTheme()).toBe("dark");
    expect([...values]).toEqual([["club89-theme-v1", "dark"]]);
    vi.stubGlobal("localStorage", { setItem: () => { throw Error("blocked"); } });
    expect(() => persistTheme("light")).toThrow("blocked");
  });
});

import { irisGeometry } from "./theme-iris";
it("locates the button within a scrolled surface and reaches all visible corners",()=>{
  const g=irisGeometry({left:20,top:-180,right:340,bottom:800},{left:260,top:115,right:304,bottom:159},{width:375,height:667});
  expect([g.x,g.y]).toEqual([262,317]);
  expect(g.radius).toBe(Math.ceil(Math.hypot(262,530))+1);
});
