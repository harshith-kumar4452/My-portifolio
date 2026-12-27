import type { Metadata } from "next";
import { getContent } from "@/lib/content";
import { open } from "@/lib/inbox";
import { services } from "@/lib/guide/brief";
import { connected } from "@/lib/studio/database";

export async function generateMetadata(): Promise<Metadata> {
  const { profile: p } = await getContent(), title = "Privacy", description = `What the portfolio of ${p.name} counts, what it keeps when you write, and what it never does.`, images = [p.share.src];
  return {
    title, description, alternates: { canonical: "/privacy" },
    openGraph: { type: "website", title, description, url: "/privacy", images }, twitter: { card: "summary_large_image", title, description, images },
  };
}

/** What this site does with what it learns, in the state it is in: parts that are not set up are not mentioned as if they were. */
export default async function Privacy() {
  const c = await getContent(), { profile: p, site, voice } = c, { text, voice: calls } = services(c), counting = site.counting && connected(), forms = open();
  const mail = <a href={`mailto:${p.email}`}>{p.email}</a>;
  return (
    <div className="plain">
      <h1>Privacy</h1>
      <p className="lead">No advertising, no trackers from other companies, and no cookies for visitors. Here is what happens instead.</p>

      <h2>Counting</h2>
      {counting ? (
        <>
          <p>This site adds up how often it is visited and what is opened, as totals for each day. It does not keep who you are: no name, no internet address, and no number that stands for you.</p>
          <p>So that you are not counted twice, your own browser remembers the day you were last here and what was already counted in this visit. With a visit, the site only learns whether you are new or how many days ago you came, the kind of device and browser, the country, the site whose link you followed, which parts you read, and for how long. Each of these goes into its own total, so they cannot be put together again.</p>
          <p>Browsers that send &ldquo;Do Not Track&rdquo; or &ldquo;Global Privacy Control&rdquo; are not counted at all.</p>
        </>
      ) : <p>This site does not count visits at the moment.</p>}

      <h2>When you write</h2>
      {forms ? (
        <p>A question for the jar or a message from the contact form is kept with the name and email address you put on it, until it has been dealt with. Only {p.name} can read them. Write to {mail} to have yours deleted.</p>
      ) : (
        <p>The question box and the contact form open your own mail program. Nothing you write is kept on this site.</p>
      )}

      {site.guide && (
        <>
          <h2>The guide</h2>
          <p>{text
            ? "Most questions are answered inside your browser. A question he is not sure about goes to OpenAI to be worded, without your name or address. This site keeps no copy of it."
            : "Your questions are answered inside your browser and are not sent anywhere."}
          </p>
          <p>{calls
            ? "The microphone is only used after you have allowed it. During a live call the sound goes to OpenAI, which answers. This site records nothing."
            : "The microphone is only used after you have allowed it. Your browser then turns speech into text, and some browsers send the sound to their maker to do that. This site records nothing."}
          </p>
        </>
      )}

      <h2>What stays in your browser</h2>
      <p>Your choices{voice.on ? ", such as whether you want to hear his voice" : ""}. You can delete them with the site data in your browser&rsquo;s settings.</p>

      <h2>Against misuse</h2>
      <p>The site is hosted by Vercel, which needs your internet address to send you the pages. {(forms || text || calls) && "The forms and the guide also remember a one-way code made from that address for up to a day, so that nobody can flood them."}</p>

      <p>Anything unclear? Write to {mail}.</p>
    </div>
  );
}
