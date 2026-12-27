import { read, reply } from "@/lib/form";
import { keep, open } from "@/lib/inbox";
import { fromHere, spend, visitor } from "@/lib/limits";
import { fits, MESSAGE, NAME, reachable } from "@/lib/rules";

const THANKS = "Your message was sent.";

/** A message from the contact form. It is kept for the owner and shown to nobody else. */
export async function POST(request: Request) {
  const { good, plain, text } = await read(request), no = (status: number, why: string) => reply(plain, status, why);
  if (!fromHere(request)) return no(403, "Please write from the site itself.");
  if (!good) return no(400, "That is not a message.");
  if (text("website")) return reply(plain, 200, THANKS); // a program, see api/question
  const name = text("name"), email = text("email"), message = text("message");
  if (!fits(name, NAME)) return no(400, `Please enter your name (${NAME[0]} to ${NAME[1]} characters).`);
  if (!reachable(email)) return no(400, "Please enter a complete e-mail address.");
  if (!fits(message, MESSAGE)) return no(400, `A message has ${MESSAGE[0]} to ${MESSAGE[1]} characters.`);
  if (!open()) return no(503, "This form is not connected yet.");
  if (!(await spend([{ key: `contact:${visitor(request)}`, most: 5, minutes: 60 }, { key: "inbox", most: 400, minutes: 1440 }]))) return no(429, "That is a lot of messages. Try again in an hour.");
  try {
    await keep({ kind: "message", body: message, name, email });
    return reply(plain, 200, THANKS);
  } catch (e) {
    console.error("contact: not kept,", e instanceof Error ? e.message : "unknown"); // never what was written
    return no(500, "Your message could not be saved just now.");
  }
}
