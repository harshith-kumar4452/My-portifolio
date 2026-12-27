"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect } from "react";
import { setLines, useNarrator } from "@/lib/voice/store";
import type { Line } from "@/lib/voice/take";

const VoiceBox = dynamic(() => import("./VoiceBox").then((m) => m.VoiceBox), { ssr: false });

/** What Mini Harshith can say on this site. Until somebody wants to hear him, this is only a list. */
export function Voice({ lines, note, face }: { lines: Record<string, Line>; note?: string; face: string }) {
  const narrator = useNarrator();
  useLayoutEffect(() => setLines(lines), [lines]);
  return narrator && <VoiceBox narrator={narrator} note={note} face={face} />;
}
