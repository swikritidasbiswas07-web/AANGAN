import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
page.on("pageerror", (e) => console.error(e));
page.setDefaultTimeout(4000);
await page.goto(process.env.BASE || "http://localhost:3000");
await page.waitForTimeout(650);
await page.screenshot({ path: "/tmp/home.png" });
const click = async (name) => {
  await page.getByRole("button", { name, exact: true }).first().click();
  await page.waitForTimeout(250);
};
try {
  await click("Send a Meal");
  await click("Family");
  await click("Match kitchens");
  console.log((await page.locator("main").innerText()).slice(0, 850));
  await page.getByLabel("Personal message").fill("Good luck Riya");
  await page.getByRole("checkbox").check();
  await page.getByText("Confirm simulated payment").click();
  await page.waitForTimeout(350);
  await page.reload();
  await click("Dashboard");
  await page.getByText("#501 · Aloo Posto").click();
  await click("Switch demo");
  await click("Kitchen A");
  await page.getByText("#501 · Aloo Posto").click();
  for (let name of [
    "Accept recipe",
    "Confirm ingredients",
    "Start preparation",
    "Mark ready",
    "Out for delivery",
    "Mark delivered",
  ])
    await click(name);
  await click("Switch demo");
  await click("Recipient");
  await page.getByText("#501 · Aloo Posto").click();
  await page.getByText("Good luck Riya").waitFor();
  await click("Submit feedback");
  await page.getByText("Recipe fidelity · 100%").waitFor();
  await click("Switch demo");
  await click("Administrator");
  console.log((await page.locator("main").innerText()).slice(0, 420));
  await page.setViewportSize({ width: 390, height: 844 });
  for (let name of ["Home", "Family Recipes", "Family", "Send a Meal"]) {
    await click(name);
    console.log(name, await page.evaluate(() => document.body.scrollWidth));
  }
} catch (e) {
  process.exitCode = 1;
  console.error(e, (await page.locator("body").innerText()).slice(0, 500));
}
await browser.close();
