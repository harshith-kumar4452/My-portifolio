"use client";

import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect } from "react";
import { countOnce } from "@/lib/count";
import { setLines, useNarrator } from "@/lib/voice/store";
import type { Line } from "@/lib/voice/take";

const VoiceBox = dynamic(() => import("./VoiceBox").then((m) => m.VoiceBox), { ssr: false });

/** What Mini Harshith can say on this site. Until somebody wants to hear him, this is only a list. */
export function Voice({ lines, note, face }: { lines: Record<string, Line>; note?: string; face: string }) {
  const narrator = useNarrator();
  useLayoutEffect(() => setLines(lines), [lines]);
  useEffect(() => { if (narrator) countOnce("voice"); }, [narrator]);
  return narrator && <VoiceBox narrator={narrator} note={note} face={face} />;
}
