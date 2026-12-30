import { expect, test, type Page } from "@playwright/test";

test.use({timezoneId:"UTC"});

async function snapshot(page: Page, name: string) {
  if (process.env.ROOM_SHOTS) await page.screenshot({path:"test-results-evidence/"+name+".png"});
}

test("local time relights the room across sunset",async({page})=>{
  await page.setViewportSize({width:1280,height:820});
  await page.clock.install({time:new Date("2026-06-10T12:00:00Z")});
  await page.goto("/");
  expect(await page.evaluate(()=>new Date().getHours())).toBeGreaterThanOrEqual(6);
  await expect(page.locator("html")).toHaveAttribute("data-theme","light");
  await expect(page.locator(".room[data-ready]")).toBeVisible({timeout:30000});
  await expect(page.locator(".room canvas")).toHaveCSS("opacity","1",{timeout:10000});
  await page.waitForTimeout(1700);
  await snapshot(page,"noon");
  const clip={x:720,y:200,width:500,height:480};
  const before=await page.screenshot({clip});
  await page.clock.fastForward(6 * 3600 * 1000);
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await page.waitForTimeout(1900);
  await snapshot(page,"midnight");
  expect((await page.screenshot({clip})).equals(before)).toBe(false);
  await page.clock.setSystemTime(new Date("2026-06-11T00:00:00Z"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
});

test("search, skills, shelf, notes and appreciation work on a narrow phone",async({page})=>{
  await page.setViewportSize({width:360,height:780});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  await page.locator(".find-trigger").click();
  const input=page.getByRole("searchbox");
  await input.fill("machine");
  await page.keyboard.press("Escape");
  await expect(page.locator(".finder")).not.toBeVisible();
  await page.locator(".find-trigger").click();
  await input.fill("python");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-about="python"]')).toBeVisible();
  await page.locator('[data-skill="python"]').scrollIntoViewIfNeeded();
  await snapshot(page,"tools");
  await page.keyboard.press("/");
  await input.fill("chess");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#hobbies$/);
  await expect(page.locator(".finder")).not.toBeVisible();
  await page.locator(".bookcase button").nth(2).click();
  await expect(page.getByText("Lewis Carroll",{exact:true}).last()).toBeVisible();
  await expect(page.getByRole("link",{name:/Read on Project Gutenberg/})).toHaveAttribute("href","https://www.gutenberg.org/ebooks/11");
  await snapshot(page,"books");
  await page.getByText("Return to shelf").click();
  await page.locator(".papers button").last().click();
  await expect(page.locator(".unfold")).toContainText("Former Vice Chair");
  await page.locator(".appreciate").click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.reload();
  await expect(page.locator(".appreciate")).toHaveAttribute("aria-pressed","true");
});

test("legal moves, computer response, cancelled hold and keyboard reset",async({page})=>{
  await page.goto("/#hobbies");
  await expect(page.locator(".room canvas")).toHaveAttribute("data-seat","window",{timeout:30000});
  await page.waitForTimeout(1600);
  await snapshot(page,"armchair");
  await page.getByRole("button",{name:"Chess",exact:true}).click();
  const square=(s:string)=>page.locator('.squares [aria-label^="'+s+'"]');
  await expect(page.locator(".wood[data-gl=true]")).toBeVisible({timeout:20000});
  await square("e2").click();
  await expect(square("e5")).not.toHaveAttribute("data-legal","true");
  await expect(square("e4")).toHaveAttribute("data-legal","true");
  await square("e4").click();
  await expect(page.locator(".moves span")).toContainText("e4 ·");
  await page.waitForTimeout(500);
  await snapshot(page,"game");
  await page.locator(".restart").click();
  await expect(square("e4")).toHaveAttribute("data-side","w");
  await page.locator(".restart").press("Enter");
  await page.locator(".restart").press("Enter");
  await expect(square("e2")).toHaveAttribute("data-side","w");
});

test("the six drawers open the corresponding groups from the room",async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/#stack");
  const drawers=page.locator(".drawer-hit");
  await expect(drawers).toHaveCount(6);
  await expect(page.locator(".room canvas")).toHaveCSS("opacity","1",{timeout:30000});
  await expect(drawers.first()).toBeVisible();
  await page.waitForTimeout(1000);
  await snapshot(page,"cabinet");
  await page.getByRole("link",{name:"Browse Databases"}).click();
  await expect(page.locator("#bay-4")).toBeInViewport({timeout:10000});
  await expect(page.locator("#bay-4[data-now] h3")).toHaveText("Databases");
  await expect(page.locator("#bay-4 [data-skill=supabase]")).toBeVisible();
});

test("spheres keep their accessible names and public references point to external resources", async ({ page }) => {
  await page.goto("/");
  const groups = page.locator(".shelf-group");
  await expect(groups).toHaveCount(6);
  for (const group of await groups.all()) {
    await expect(group.locator(":scope > ul")).toHaveCSS("background-image", "none");
    const names = await group.locator("button[data-skill] .sr-only").allTextContents();
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) await expect(group.getByRole("button", { name, exact: true })).toHaveCount(1);
  }
  const result = page.locator("#achievements a.reference");
  await expect(result).toContainText("VJ Hackathon");
  await expect(result).toHaveAttribute("href", "https://www.linkedin.com/feed/update/urn:li:activity:7432059571822690304/");
  for (const [section, count] of [["education", 2], ["leadership", 3], ["achievements", 1]] as const) {
    const links = page.locator("#" + section + " a.reference");
    await expect(links).toHaveCount(count);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute("href", /^https:\/\//);
      await expect(link).toHaveAttribute("rel", /noopener/);
    }
  }
});
