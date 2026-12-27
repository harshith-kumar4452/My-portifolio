import { read, reply } from "@/lib/form";
import { keep, open } from "@/lib/inbox";
import { fromHere, spend, visitor } from "@/lib/limits";
import { fits, QUESTION, reachable } from "@/lib/rules";

const THANKS = "Your question is in the jar.";

/** A question for the jar. It is kept for the owner and shown to nobody else. */
export async function POST(request: Request) {
  const { good, plain, text } = await read(request), no = (status: number, why: string) => reply(plain, status, why);
  if (!fromHere(request)) return no(403, "Please write from the site itself.");
  if (!good) return no(400, "That is not a question.");
  // Only a program fills in the hidden field. It is thanked like everybody else, so that it does not try again.
  if (text("website")) return reply(plain, 200, THANKS);
  const question = text("question"), email = text("email");
  if (!fits(question, QUESTION)) return no(400, `A question has ${QUESTION[0]} to ${QUESTION[1]} characters.`);
  if (email && !reachable(email)) return no(400, "This e-mail address is not complete.");
  if (!open()) return no(503, "The jar is not open yet.");
  if (!(await spend([{ key: `question:${visitor(request)}`, most: 6, minutes: 60 }, { key: "inbox", most: 400, minutes: 1440 }]))) return no(429, "That is a lot of questions. Try again in an hour.");
  try {
    await keep({ kind: "question", body: question, name: "", email });
    return reply(plain, 200, THANKS);
  } catch (e) {
    console.error("question: not kept,", e instanceof Error ? e.message : "unknown"); // never what was written
    return no(500, "The jar could not be opened just now.");
  }
}
