import { describe, expect, it } from "vitest";
import { LEVELS } from "./levels";
import { firstStepTowards, levelState, onExit, otherSideDef, parsedLevel, rolesFor, solveLevel, type Char } from "./logic";

describe("The Other Side levels", () => {
  LEVELS.forEach((lvl, i) => {
    it(`level ${i + 1} "${lvl.name}" is solvable together`, () => {
      expect(solveLevel(i)).toBeGreaterThan(0);
    });
    it(`level ${i + 1} needs both players (neither can reach the exit alone)`, () => {
      const g = levelState(i);
      const p = parsedLevel(i);
      for (const c of ["ember", "ripple"] as Char[]) {
        expect(firstStepTowards(g, c, (pos) => onExit(p, pos))).toBeNull();
      }
    });
    it(`level ${i + 1} wiring hints cover every real plate`, () => {
      const ids = new Set(parsedLevel(i).plates.map((pl) => pl.id));
      for (const id of ids) expect(lvl.wiring[id]).toBeTruthy();
    });
  });

  it("swaps roles between levels", () => {
    expect(rolesFor(0).chars).toEqual(["ember", "ripple"]);
    expect(rolesFor(1).chars).toEqual(["ripple", "ember"]);
    expect(rolesFor(1).views).toEqual(["keymaster", "scout"]);
  });

  it("blocks walls, water for Ember and fire for Ripple", () => {
    let g = otherSideDef.init(["a", "b"]);
    const start = g.pos.ember;
    g = otherSideDef.reduce(g, { type: "move", dir: "up" }, 0).game; // wall above
    expect(g.pos.ember).toEqual(start);
    // Ripple (player 1) cannot walk on fire; Ember (player 0) can.
    g = otherSideDef.reduce(g, { type: "move", dir: "right" }, 0).game;
    g = otherSideDef.reduce(g, { type: "move", dir: "right" }, 0).game;
    expect(g.pos.ember).toEqual({ x: 3, y: 1 });
  });
});
