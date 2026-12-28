import sharp from "sharp";
import { readFileSync } from "node:fs";
import { expect, notice, publish, sql, test, words } from "./studio";

const PDF = "public/assets/Harshith_Resume.pdf";
const link = (html: string) => /href="([^"]+\.pdf)"/.exec(html)?.[1];

test("a new résumé goes out, and the earlier one can come back", async ({ desk, request }) => {
  await desk.goto("/admin/resume");
  await desk.locator("input[type=file]").setInputFiles({ name: "Résumé December.pdf", mimeType: "application/pdf", buffer: readFileSync(PDF) });
  await expect(notice(desk)).toContainText("Uploaded. Publish to put it on the site.", { timeout: 20_000 });
  await expect(desk.getByText("This one is not published yet.")).toBeVisible();
  await expect(desk.locator("iframe[title='The résumé']")).toHaveAttribute("src", /token=/); // private, lent to the owner
  await publish(desk);
  const mine = link(await words(request))!;
  expect(mine).toMatch(/\/public\/site\/r-sum-december-[0-9a-f]{12}\.pdf$/);
  const got = await request.get(mine);
  expect([got.status(), got.headers()["content-type"]]).toEqual([200, "application/pdf"]);
  expect((await got.body()).equals(readFileSync(PDF))).toBe(true);

  await desk.locator(".rows li", { hasText: "The one that came with the site" }).getByRole("button", { name: "Use this one" }).click();
  await publish(desk);
  expect(link(await words(request))).toBe("/assets/Harshith_Resume.pdf");
  expect((await request.get(mine)).status()).toBe(400); // no longer public, and still in the list
  await expect(desk.locator(".rows li", { hasText: "Résumé December" }).getByRole("button", { name: "Use this one" })).toBeVisible();
});

test("a file that is not what it says is refused", async ({ desk }) => {
  await desk.goto("/admin/resume");
  const input = desk.locator("input[type=file]");
  await input.setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("<script>alert(1)</script>") });
  await expect(desk.locator(".upload [role=alert]")).toHaveText("That file is not a PDF, whatever its name says. It was not kept.");
  await desk.goto("/admin/media");
  await input.setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("not a picture") });
  await expect(desk.locator(".upload [role=alert]")).toContainText("Could not convert that picture to WebP.");
  await input.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(desk.locator(".upload [role=alert]")).toHaveText("The site cannot use that kind of file.");
  await input.setInputFiles({ name: "film.mp4", mimeType: "video/mp4", buffer: Buffer.from("MZ this is a program") });
  await expect(desk.locator(".upload [role=alert]")).toContainText("whatever its name says");
  expect(await sql("select path from studio.files")).toEqual([]);
  expect(await sql("select name from storage.objects")).toEqual([]);
});

test("a photo leaves behind what the camera wrote into it", async ({ desk, request }) => {
  const photo = await sharp("public/work/maarg-home.webp").jpeg({ quality: 96 }).toBuffer(), note = Buffer.from("Exif\0\0GPS 17.4065,78.4772 at home");
  const told = Buffer.concat([photo.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, note.length + 2]), note, photo.subarray(2)]);
  await desk.goto("/admin/media");
  await desk.locator("input[type=file]").setInputFiles({ name: "IMG_2041.jpg", mimeType: "image/jpeg", buffer: told });
  await expect(notice(desk)).toContainText("Uploaded IMG 2041.", { timeout: 20_000 });
  const card = desk.locator(".library li");
  const kept = await (await request.get((await card.locator("a.file").getAttribute("href"))!)).body();
  expect(kept.subarray(8, 12).toString()).toBe("WEBP");
  expect(kept.includes("GPS")).toBe(false);
  expect(kept.length).toBeLessThan(told.length);

  // Its name is for the owner only, and it can be thrown away while nothing uses it.
  await card.getByLabel("Name").fill("Dashboard, dark");
  await card.getByLabel("Name").press("Enter");
  await expect.poll(async () => (await sql<{ name: string }>("select name from studio.files"))[0].name).toBe("Dashboard, dark");
  await card.getByRole("button", { name: "Delete" }).click();
  await expect(card).toContainText("Delete it for good?");
  await card.getByRole("button", { name: "Delete" }).click();
  await expect(notice(desk)).toContainText("Deleted Dashboard, dark.");
  await expect(desk.locator(".library")).toHaveCount(0);
  expect(await sql("select path from studio.files")).toEqual([]);
});

test("a certificate can be a scan, with a page that confirms it", async ({ desk, visitor, request }) => {
  await desk.goto("/admin/achievements");
  await desk.getByRole("button", { name: /^Add a certificat/ }).click();
  const at = "certifications.0", f = (name: string) => desk.locator(`[id="f-${at}.${name}"]`);
  await f("title").fill("Deep Learning Basics");
  await f("issuer").fill("A Course Site");
  await f("date").fill("May 2026");
  await f("link").fill("https://example.com/verify/123");
  await f("file").getByRole("button", { name: "Choose a PDF" }).click();
  const shelf = desk.getByRole("dialog", { name: "Choose a PDF" });
  await shelf.locator("input[type=file]").setInputFiles({ name: "certificate.pdf", mimeType: "application/pdf", buffer: readFileSync(PDF) });
  await expect(shelf).toBeHidden({ timeout: 20_000 });
  await expect(f("file").locator("a.paper")).toHaveText("certificate");
  await desk.getByRole("button", { name: "Show it" }).click(); // the section was hidden while it was empty
  await publish(desk);
  await visitor.goto("/#certifications");
  await expect(visitor.getByRole("heading", { name: "Deep Learning Basics" })).toBeVisible();
  await expect(visitor.getByRole("link", { name: "Verify Deep Learning Basics" })).toHaveAttribute("href", "https://example.com/verify/123");
  const scan = await visitor.getByRole("link", { name: "Certificate for Deep Learning Basics" }).getAttribute("href");
  expect((await request.get(scan!)).headers()["content-type"]).toBe("application/pdf");
});
