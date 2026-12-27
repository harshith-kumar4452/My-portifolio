import { expect, field, publish, save, sql, test } from "./studio";

test("publish a jar answer, mark answered and delete the private copy", async ({ desk, request }) => {
  await sql("truncate studio.inbox");
  await sql("insert into studio.inbox(kind,body,email,name) values ('question','Which colour today?','ada@example.com','Ada')");
  await desk.setViewportSize({ width: 320, height: 700 });
  await desk.goto("/admin/messages");
  const letter = desk.locator(".letter");
  await expect(letter.getByRole("link")).toHaveAttribute("href", /^mailto:ada@example.com/);
  const done = letter.getByText("Answered"), remove = letter.getByText("Delete", { exact: true });
  expect((await done.boundingBox())!.y).toBeCloseTo((await remove.boundingBox())!.y, 0);
  await letter.getByText("Answer it on the site").click();
  await desk.locator('textarea[id$=".answer"]:visible').last().fill("I picked indigo today.");
  await publish(desk);
  expect(await (await request.get("/api/guide")).text()).toContain("I picked indigo today.");
  await desk.goto("/admin/messages");
  await done.click();
  await expect.poll(() => sql("select state from studio.inbox")).toEqual([{ state: "answered" }]);
  await remove.click();
  await remove.click();
  await expect(letter).toHaveCount(0);
  expect(await sql("select id from studio.inbox")).toEqual([]);
});

test("a jacket change updates the published button", async ({ desk, visitor }) => {
  await desk.goto("/admin/avatar");
  await expect(desk.locator(".him[data-here]")).toBeVisible({ timeout: 20000 });
  await desk.getByLabel("Movement").selectOption("laptop");
  await field(desk, "avatar.colours.jacket").fill("#347abc");
  await save(desk);
  await publish(desk);
  const response = await visitor.goto("/");
  expect(await response!.text()).toContain("#347abc");
  const face = visitor.locator(".dock-face img");
  await expect(face).toHaveAttribute("src", /mini-harshith-[a-f0-9]{8}/);
  await expect.poll(() => face.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test("upload and play a recording through the visitor audio graph", async ({ desk, visitor }) => {
  await desk.goto("/admin/voice");
  await desk.getByLabel(/George/).first().check();
  await desk.locator(".spoken input[type=file]").first().setInputFiles("public/voice/george/0ca6a16a.mp3");
  await expect(desk.locator(".spoken").first()).toContainText("In your recording");
  await publish(desk);
  await visitor.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.getChannelData(0).some(v => Math.abs(v) > 0.01)) document.body.dataset.heard = "yes";
      return start.apply(this, args);
    };
  });
  await visitor.goto("/");
  const file = visitor.waitForResponse(r => r.url().includes("/storage/") && r.url().includes(".mp3"));
  await visitor.getByRole("button", { name: /^Let me talk you through it/ }).click();
  expect((await file).ok()).toBeTruthy();
  await expect(visitor.locator("body")).toHaveAttribute("data-heard", "yes", { timeout: 15000 });
});
