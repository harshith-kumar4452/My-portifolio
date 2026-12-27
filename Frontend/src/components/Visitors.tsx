"use client";

import { useEffect, useRef, useState } from "react";
import { numbers } from "@/lib/numbers";

/** How many visitors there have been, if the owner shows it. The server decides that, and it is asked once the end of the page is near. */
export function Visitors() {
  const el = useRef<HTMLParagraphElement>(null), [n, setN] = useState(0);
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      watch.disconnect();
      void numbers().then((all) => setN(all?.visitors ?? 0));
    }, { rootMargin: "800px" });
    watch.observe(el.current!);
    return () => watch.disconnect();
  }, []);
  return <p className="so-far" ref={el}>{n > 0 && `${n.toLocaleString("en-IN")} ${n === 1 ? "visitor" : "visitors"} so far`}</p>;
}
