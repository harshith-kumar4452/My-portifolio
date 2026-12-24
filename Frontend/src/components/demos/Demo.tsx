"use client";

import dynamic from "next/dynamic";
import type { Project } from "@/lib/content/schema";

/** Each case study loads only its own demo. */
const PARTS = {
  delay: dynamic(() => import("./Delay")),
  nearby: dynamic(() => import("./Nearby")),
  tamper: dynamic(() => import("./Tamper")),
  intent: dynamic(() => import("./Intent")),
};

export function Demo({ kind }: { kind: NonNullable<Project["demo"]> }) {
  const Part = PARTS[kind];
  return <Part />;
}
