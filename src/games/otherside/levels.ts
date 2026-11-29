/**
 * Legend:
 *  # wall   . floor   ~ water (Ripple only)   ^ fire (Ember only)   E exit (both must stand on exits)
 *  1 Ember start   2 Ripple start   o pushable block (Ember pushes)
 *  p q r s  hidden pressure plates (only the Scout sees them)
 *  P Q R S  doors, held open while the matching plate is pressed (only the Keymaster sees the wiring)
 *  x decoy plate (does nothing)
 */
export interface LevelDef {
  name: string;
  grid: string[];
  /** What each plate is "near", for Keymaster's wiring list. */
  wiring: Record<string, string>;
  intro: string;
}

export const DOOR_SYMBOL: Record<string, { sym: string; color: string; name: string }> = {
  p: { sym: "☀", color: "#F4A261", name: "Sun" },
  q: { sym: "☾", color: "#5B7DB1", name: "Moon" },
  r: { sym: "★", color: "#9C89B8", name: "Star" },
  s: { sym: "♥", color: "#E76F51", name: "Heart" },
};

export const LEVELS: LevelDef[] = [
  {
    name: "Two Sides",
    intro: "Ember walks through fire, Ripple swims through water. Hidden switches hold doors open — but only one of you can see them.",
    grid: [
      "###########",
      "#1.^^q#EE.#",
      "#..####...#",
      "#..P..p...#",
      "#########Q#",
      "#2.~~.....#",
      "###########",
    ],
    wiring: {
      q: "Moon door (Ripple's way up) ← the switch past the fire",
      p: "Sun door (Ember's way out) ← a switch in the corridor behind the Moon door",
    },
  },
  {
    name: "Heavy Lifting",
    intro: "Ember can push blocks. A block on a switch holds a door open for good.",
    grid: [
      "###########",
      "#1..P..o.r#",
      "#...####.##",
      "#.x.#..EE.#",
      "#####R#####",
      "#2~~...p..#",
      "###########",
    ],
    wiring: {
      p: "Sun door (Ember's way right) ← a switch on Ripple's side, past the water",
      r: "Star door (Ripple's way to the exit) ← the far end of the top corridor",
      x: "The switch in Ember's start room is a dud — ignore it",
    },
  },
  {
    name: "Relay",
    intro: "Everything you've learned, in one room. Talk it through before you move!",
    grid: [
      "#############",
      "#1..^^q#..~2#",
      "#...####..~.#",
      "#...P...Q.~.#",
      "#.x.#.o.#.~.#",
      "#...#..p#.~.#",
      "#####.s.#####",
      "#####S#######",
      "####.EE.#####",
      "#############",
    ],
    wiring: {
      q: "Moon door (Ripple into the middle) ← the switch past the fire",
      p: "Sun door (Ember into the middle) ← a switch in the middle room's corner",
      s: "Heart door (the exit) ← a switch under the block — needs something heavy",
      x: "The switch in Ember's start room is a dud",
    },
  },
];
