/**
 * The six acts of the flight. `vh` sets each act's scroll length, which is what
 * controls the scroll-to-animation ratio: Discovery is deliberately the longest
 * so the emotional peak plays back slowest.
 */
export type Act = {
  id: string;
  index: number;
  label: string;
  title: string;
  line: string;
  /** scroll length in viewport heights */
  vh: number;
  accent: string;
  /** camera distance from the astronaut at the act's midpoint */
  camZ: number;
};

export const ACTS: Act[] = [
  {
    id: "ignition",
    index: 0,
    label: "T-00:00:09",
    title: "Ignition",
    line: "Nine seconds of held breath, then seven million pounds of thrust.",
    vh: 130,
    accent: "#dbeafe",
    camZ: 5.6,
  },
  {
    id: "ascent",
    index: 1,
    label: "T+00:02:41",
    title: "Ascent",
    line: "The blue thins to nothing. Nobody tells you how fast it goes.",
    vh: 160,
    accent: "#3b82f6",
    camZ: 6.2,
  },
  {
    id: "zero-g",
    index: 2,
    label: "T+00:11:07",
    title: "Zero Gravity",
    line: "Down stops existing. You are simply falling, forever, around a planet.",
    vh: 200,
    accent: "#60a5fa",
    camZ: 5.0,
  },
  {
    id: "deep-space",
    index: 3,
    label: "T+04:18:33",
    title: "The Unknown",
    line: "Out here the dark has colour in it, if you look long enough.",
    vh: 180,
    accent: "#c084fc",
    camZ: 8.5,
  },
  {
    id: "discovery",
    index: 4,
    label: "T+09:52:00",
    title: "Discovery",
    line: "Something is out there. It has been waiting longer than we have existed.",
    vh: 220,
    accent: "#22d3ee",
    camZ: 4.5,
  },
  {
    id: "return",
    index: 5,
    label: "T+11:04:16",
    title: "Return",
    line: "Fire, then silence, then the sound of water against the hull.",
    vh: 190,
    accent: "#fb923c",
    camZ: 5.6,
  },
];

export const TOTAL_VH = ACTS.reduce((sum, a) => sum + a.vh, 0);

/** Cumulative [start, end] of each act as a fraction of total page scroll. */
export const ACT_RANGES: Array<[number, number]> = (() => {
  let acc = 0;
  return ACTS.map((a) => {
    const start = acc / TOTAL_VH;
    acc += a.vh;
    return [start, acc / TOTAL_VH] as [number, number];
  });
})();
