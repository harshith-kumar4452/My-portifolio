import "server-only";
import { collection } from "./mongodb";
import { connected, keepStored } from "./studio/database";

/**
 * Whether something a visitor writes can be kept: in the Studio's database, where the owner reads it, or else in the
 * MongoDB that the contact form began with. Without either the forms open the visitor's mail app.
 */
export const open = () => connected() || !!process.env.MONGODB_URI?.trim();

export type Letter = { kind: "question" | "message"; body: string; name: string; email: string };

export async function keep(letter: Letter) {
  if (connected()) { await keepStored(letter); return; }
  const { kind, body, name, email } = letter, createdAt = new Date();
  if (kind === "question") await (await collection("questions")).insertOne({ question: body, email, createdAt });
  else await (await collection("contact_messages")).insertOne({ name, email, message: body, createdAt });
}
