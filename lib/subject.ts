/**
 * Where the astronaut currently is on screen, in CSS pixels.
 *
 * Written once per frame from inside the R3F loop and read by the DOM overlay,
 * so the interface chrome can physically track the subject. A plain object
 * rather than state: this changes every frame and must never re-render React.
 */
export const subjectScreen = {
  x: 0,
  y: 0,
  /** apparent height of the figure in CSS pixels */
  h: 0,
  visible: false,
};
