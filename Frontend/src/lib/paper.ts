/**
 * A question that should already be on the paper when the visitor gets there. The guide leaves one here when they ask him to,
 * because he could not answer it himself. It goes no further than their own page until they drop it in the jar.
 */
let waiting = "";
let writer: ((question: string) => void) | null = null;

export function writeDown(question: string) {
  if (writer) writer(question); else waiting = question;
}

/** The sheet of paper takes what comes, and what has come before it was there. */
export function onWriteDown(f: (question: string) => void) {
  writer = f;
  if (waiting) { f(waiting); waiting = ""; }
  return () => { if (writer === f) writer = null; };
}
