import localFont from "next/font/local";

/*
 * Kept in the project, so that a build never depends on another company's server. Both are under the SIL Open Font
 * License 1.1 (see the files beside them); these are Google Fonts' "latin" cuts. A name with other letters falls back
 * to the visitor's own system font for those letters.
 */

/** Headlines. Weight 200 to 900, width 75 to 125. */
export const hubot = localFont({
  src: "./hubot-sans.woff2",
  variable: "--font-hubot",
  weight: "200 900",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
});

/** Everything else. Weight 200 to 900. */
export const mona = localFont({ src: "./mona-sans.woff2", variable: "--font-mona", weight: "200 900" });
