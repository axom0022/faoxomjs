import { chromium } from "playwright";

const baseURL = process.env.FAOXOM_TEST_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
try {
    const page = await browser.newPage();
    await page.goto(baseURL + "/tests/v9-shader-compat-browser.html", { waitUntil: "load" });
    await page.waitForFunction(() => window.__faoxomResult !== undefined);
    const result = await page.evaluate(() => window.__faoxomResult);
    if (!result.ok) throw new Error(result.error || "browser validation failed");
    console.log(JSON.stringify(result));
} finally {
    await browser.close();
}
