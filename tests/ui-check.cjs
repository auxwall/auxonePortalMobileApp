const { chromium, expect } = require("@playwright/test");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const checks = [];
const errors = [];
const blocked = [];
function check(value, label) {
  assert.ok(value, label);
  checks.push(label);
}
// Native-stack keeps earlier routes in the web DOM. Scope actions to a
// rendered element instead of a previous hidden screen during transitions.
const text = (page, s) =>
  page.getByText(s, { exact: true }).and(page.locator(":visible")).last();
const button = (page, s) =>
  page
    .getByRole("button", { name: s, exact: true })
    .and(page.locator(":visible"))
    .last();
async function menu(page, s) {
  // Re-resolve after a route transition rather than waiting on a cached
  // handle to the previous native-stack header.
  await expect(async () => {
    if (!(await button(page, "Menu " + s).count()))
      await button(page, "Open menu").click({ timeout: 1000 });
    await expect(button(page, "Menu " + s)).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 8000 });
  await button(page, "Menu " + s).click();
  const area =
    {
      Dashboard: "overview",
      "Site attendance": "attendance",
      "Work updates": "updates",
      "Users & access": "users",
    }[s] || s.toLowerCase();
  await page.waitForURL(
    (u) => u.pathname === "/module" && u.searchParams.get("area") === area,
  );
  await expect(text(page, s)).toBeVisible();
}
async function calls(page) {
  return page.evaluate(() => globalThis.__AUXONE_DEMO_CALLS || []);
}
async function main() {
  const preview = process.env.AUXONE_WEB_EXPORT || path.join(root, "dist");
  const server = spawn(
    process.execPath,
    [path.join(root, "scripts/serve-web-preview.cjs"), preview],
    { cwd: root, env: process.env, stdio: ["ignore", "pipe", "pipe"] },
  );
  await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.once("error", reject);
    server.once("exit", (code) =>
      reject(Error("Preview server exited " + code)),
    );
  });
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.AUXONE_CHROMIUM
      ? { executablePath: process.env.AUXONE_CHROMIUM }
      : {}),
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    async function session(role, width = 393) {
      const context = await browser.newContext({
        viewport: { width, height: 852 },
      });
      await context.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (!["127.0.0.1", "localhost"].includes(u.hostname)) {
          blocked.push(u.origin);
          return route.abort();
        }
        return route.continue();
      });
      const p = await context.newPage();
      if (width >= 1000) await p.clock.install();
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("dialog", (d) => d.accept());
      await p.goto("http://127.0.0.1:8793");
      await text(p, role + " demo").click();
      await button(p, "Sign in").click();
      await p.waitForURL(/module/);
      return { page: p, context };
    }
    const { page: p, context } = await session("admin");
    await p.getByTestId("dashboard-metrics").waitFor();
    check(
      (await p.locator('[data-testid^="metric-"]').count()) === 12,
      "mobile dashboard shows exactly twelve cards including expired trackers",
    );
    const boxes = await p
      .locator('[data-testid^="metric-"]')
      .evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return { x: r.x, y: r.y, right: r.right };
        }),
      );
    check(
      boxes[0].y === boxes[1].y &&
        boxes[2].y > boxes[0].y &&
        boxes.every((r) => r.right <= 393),
      "mobile metric grid is two columns within the viewport",
    );
    check(
      (await p.getByTestId("record-tickets-2").count()) === 0 &&
        (await p.getByTestId("record-projects-3").count()) === 0 &&
        (await p.getByTestId("record-tasks-2").count()) === 0,
      "dashboard hides closed tickets, completed projects and completed tasks",
    );
    await expect(
      text(
        p,
        "Purchase two network switches and confirm delivery before the site visit.",
      ),
    ).toBeVisible();
    checks.push("task description is visible on dashboard");
    await p.getByTestId("metric-expired").click();
    await expect(text(p, "Expired")).toBeVisible();
    check(
      (await calls(p)).some(
        (c) => c.action === "amcs" && c.params?.status === "expired",
      ),
      "expired card opens the matching Tracker filter",
    );
    await menu(p, "Projects");
    await p.getByTestId("record-projects-1").waitFor();
    const members = await p
      .getByTestId("record-projects-1")
      .getByText(/^(Alex|Sam|Taylor) Example$/)
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().y));
    check(
      members.length === 3 && Math.max(...members) - Math.min(...members) < 2,
      "project team names run horizontally in three columns",
    );
    await p.getByTestId("record-projects-1").click();
    await p
      .getByRole("textbox", { name: "Work update", exact: true })
      .fill("@Sam");
    await button(p, "Mention Sam Example").click();
    await expect(
      p.getByRole("textbox", { name: "Work update", exact: true }),
    ).toHaveValue("@Sam Example ");
    await button(p, "Post update").click();
    check(
      (await calls(p)).some(
        (c) =>
          c.action === "project_update" && c.body?.mention_ids?.includes(3),
      ),
      "selected @mention is sent with its person ID",
    );
    await menu(p, "Tickets");
    await p.getByTestId("record-tickets-3").click();
    await p
      .getByRole("textbox", { name: "Reply message", exact: true })
      .fill("Draft saved while linking");
    await button(p, "Link existing customer").click();
    await text(p, "Customer Example").waitFor();
    await p
      .getByRole("checkbox", { name: "Example Customer L.L.C.", exact: true })
      .click();
    await button(p, "Link customer").click();
    await expect(
      p.getByRole("textbox", { name: "Reply message", exact: true }),
    ).toHaveValue("Draft saved while linking");
    checks.push("ticket reply draft survives linking an existing customer");
    check(
      (await calls(p)).some(
        (c) =>
          c.action === "ticket_customer_attach" && c.body.customer_id === 8,
      ),
      "admin links the selected existing customer",
    );
    await menu(p, "Tasks");
    await expect(text(p, "Measure the rack and cable routes.")).toBeVisible();
    await p.getByTestId("record-tasks-1").click();
    await expect(text(p, "Update task")).toBeVisible();
    await expect(
      text(
        p,
        "Purchase two network switches and confirm delivery before the site visit.",
      ),
    ).toBeVisible();
    checks.push("task list and detail both show descriptions");
    await menu(p, "Calendar");
    await expect(
      p.getByRole("button", { name: /^Calendar \d{4}-\d{2}-\d{2}$/ }),
    ).toHaveCount(42);
    checks.push(
      "calendar month grid contains forty-two tappable dates above events",
    );
    await button(p, "Add reminder").click();
    await button(p, "Date · YYYY-MM-DD").click();
    await expect(
      p.getByRole("button", { name: /^Choose \d{4}-\d{2}-\d{2}$/ }).first(),
    ).toBeVisible();
    await text(p, "Close").last().click();
    await button(p, "Back").click();
    await button(p, "Connect phone calendar").click();
    await button(p, "Create calendar link").click();
    await expect(
      text(
        p,
        "https://workspace.example.invalid/portal/calendar_feed.php?token=" +
          "a".repeat(64),
      ),
    ).toBeVisible();
    checks.push(
      "calendar uses a date picker and creates the phone subscription link",
    );
    await menu(p, "Site attendance");
    await button(p, "Weekly").click();
    await expect
      .poll(
        async () =>
          (await calls(p)).filter((c) => c.action === "attendance_days").at(-1)
            ?.params?.from,
      )
      .toBeTruthy();
    await button(p, "Monthly").click();
    await button(p, "Live site").click();
    await expect(text(p, "Employee work hours")).toBeVisible();
    checks.push(
      "attendance offers daily, weekly, monthly, live site and employee hours",
    );
    await p
      .getByRole("button", { name: /^Notifications \d+ unread$/ })
      .and(p.locator(":visible"))
      .last()
      .click();
    await p.getByTestId("notification-51").waitFor();
    await expect(text(p, "Sam Example checked in")).toBeVisible();
    await p
      .getByTestId("notification-51")
      .getByRole("button", { name: "Mark read", exact: true })
      .click();
    await expect(
      p
        .getByTestId("notification-51")
        .getByRole("button", { name: "Mark unread", exact: true }),
    ).toBeVisible();
    await p
      .getByTestId("notification-51")
      .getByRole("button", { name: "Mark unread", exact: true })
      .click();
    await expect(
      p
        .getByTestId("notification-51")
        .getByRole("button", { name: "Mark read", exact: true }),
    ).toBeVisible();
    checks.push("notifications show event details and support read and unread");
    await menu(p, "Tracker");
    await p.getByTestId("record-tracker-1").click();
    await button(p, "Send customer email").click();
    await p
      .getByRole("textbox", { name: "Optional customer message", exact: true })
      .fill("Synthetic reminder");
    await button(p, "Preview email").click();
    await p.getByTestId("email-preview").waitFor();
    check(
      !(await calls(p)).some((c) => c.action === "manual_send"),
      "manual email preview does not send a message",
    );
    await button(p, "Send email now").click();
    check(
      (await calls(p)).filter((c) => c.action === "manual_send").length === 1,
      "manual email sends only after the Send button",
    );
    await menu(p, "Dashboard");
    await p.getByTestId("dashboard-metrics").waitFor();
    await menu(p, "Settings");
    await button(p, "Customize company settings").click();
    await p
      .getByRole("textbox", { name: "Company name", exact: true })
      .fill("Acme Independent Demo");
    await p
      .getByRole("textbox", {
        name: "Primary colour (for example #245E79)",
        exact: true,
      })
      .fill("#1E5A72");
    await button(p, "Save company settings").click();
    await expect(text(p, "Company settings saved.")).toBeVisible();
    await expect(button(p, "Save company settings")).toHaveCSS(
      "background-color",
      "rgb(30, 90, 114)",
    );
    check(
      (await calls(p)).some(
        (c) =>
          c.file === "workspace_api.php" &&
          c.action === "save" &&
          c.body.company_name === "Acme Independent Demo",
      ),
      "mobile company Settings saves preferences and applies its primary colour",
    );
    await expect(
      text(p, "Powered by Aux One Information Technology L.L.C"),
    ).toBeVisible();
    checks.push(
      "mobile retains original Aux One logo and supplier footer after customization",
    );
    if (process.env.AUXONE_QA_SCREENSHOTS) {
      fs.mkdirSync(process.env.AUXONE_QA_SCREENSHOTS, { recursive: true });
      await button(p, "Save company settings").scrollIntoViewIfNeeded();
      await p.screenshot({
        path: path.join(
          process.env.AUXONE_QA_SCREENSHOTS,
          "mobile-company-settings.png",
        ),
      });
    }
    await button(p, "Close company settings").click();
    await button(p, "Full screen").click();
    const scroll = p
      .locator("div")
      .filter({ has: p.getByText("Phone notifications", { exact: true }) });
    void scroll;
    await expect(button(p, "Exit full screen")).toBeVisible();
    check(
      (await button(p, "Open menu").count()) === 0,
      "full screen removes the header and retains an explicit exit button",
    );
    await button(p, "Exit full screen").click();
    await button(p, "Sign out").click();
    await text(p, "customer demo").click();
    await button(p, "Sign in").click();
    await p.waitForURL(/module/);
    await button(p, "Open menu").click();
    await expect(p.getByRole("button", { name: /^Menu / })).toHaveCount(3);
    const names = await p
      .getByRole("button", { name: /^Menu / })
      .allTextContents();
    check(
      names.length === 3 && !names.some((s) => s.includes("Projects")),
      "customer menu contains Tickets, Tracker and Settings only after account switch",
    );
    await button(p, "Menu Tracker").click();
    await p.getByTestId("record-tracker-1").click();
    await expect(text(p, "Payment details")).toBeVisible();
    await expect(text(p, "DEMO-PAY-500")).toBeVisible();
    check(
      !(await p.locator("body").innerText()).includes("INTERNAL STAFF NOTE") &&
        (await button(p, "Record payment").count()) === 0 &&
        (await button(p, "Send customer email").count()) === 0,
      "customer sees own payment history without staff notes or edit controls",
    );
    await p.evaluate(() => {
      history.pushState({}, "", "/module?area=projects");
      dispatchEvent(new PopStateEvent("popstate"));
    });
    await expect(
      text(p, "This area is not available for your account."),
    ).toBeVisible();
    checks.push("direct customer project navigation is blocked");
    await context.close();
    const tablet = await session("admin", 1280);
    await tablet.page.getByTestId("dashboard-metrics").waitFor();
    const top = await tablet.page
      .locator('[data-testid^="metric-"]')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().y));
    check(
      top.slice(0, 6).every((y) => y === top[0]) &&
        top.slice(6).every((y) => y > top[0]),
      "wide dashboard uses two rows of six cards",
    );
    await button(tablet.page, "Full screen").click();
    const positions = await tablet.page.locator("div").evaluateAll((els) =>
      els
        .filter(
          (e) =>
            e.scrollHeight > e.clientHeight + 100 &&
            getComputedStyle(e).overflowY === "auto",
        )
        .map((e) => {
          e.scrollTop = 500;
          return { top: e.scrollTop };
        }),
    );
    check(
      positions.some((x) => x.top > 0),
      "full-screen dashboard can be manually scrolled",
    );
    const beforePoll = (await calls(tablet.page)).filter(
      (c) => c.action === "notifications",
    ).length;
    await tablet.page.clock.fastForward(61000);
    await expect
      .poll(
        async () =>
          (await calls(tablet.page)).filter((c) => c.action === "notifications")
            .length,
      )
      .toBeGreaterThan(beforePoll);
    const still = await tablet.page
      .locator("div")
      .evaluateAll((els) =>
        els
          .filter(
            (e) =>
              e.scrollHeight > e.clientHeight + 100 &&
              getComputedStyle(e).overflowY === "auto",
          )
          .map((e) => e.scrollTop),
      );
    check(
      still.some((y) => y === 500),
      "background data refresh preserves manual full-screen scroll position",
    );
    if (process.env.AUXONE_QA_SCREENSHOTS) {
      fs.mkdirSync(process.env.AUXONE_QA_SCREENSHOTS, { recursive: true });
      await tablet.page.screenshot({
        path: path.join(process.env.AUXONE_QA_SCREENSHOTS, "tablet-expo.png"),
      });
    }
    await tablet.context.close();
    check(errors.length === 0, "no browser runtime exceptions");
    check(
      blocked.length === 0,
      "synthetic UI tests make no live portal or external API requests",
    );
    fs.writeFileSync(
      path.join(root, "validation/ui-validation.json"),
      JSON.stringify(
        {
          checks_passed: checks.length,
          checks,
          production_accessed: false,
          real_notifications_sent: false,
        },
        null,
        2,
      ),
    );
    console.log(JSON.stringify({ ui_checks_passed: checks.length }));
  } catch (e) {
    for (const page of browser.contexts().flatMap((c) => c.pages())) {
      console.error("UI failure route", page.url());
      console.error((await page.locator("body").innerText()).slice(0, 2600));
      console.error(
        await page
          .getByRole("button", {
            name: "Open menu",
            exact: true,
            includeHidden: true,
          })
          .evaluateAll((els) =>
            els.map((e) => ({
              rect: e.getBoundingClientRect().toJSON(),
              display: getComputedStyle(e).display,
              visibility: getComputedStyle(e).visibility,
            })),
          ),
      );
      if (process.env.AUXONE_QA_SCREENSHOTS) {
        fs.mkdirSync(process.env.AUXONE_QA_SCREENSHOTS, { recursive: true });
        await page.screenshot({
          path: path.join(process.env.AUXONE_QA_SCREENSHOTS, "ui-failure.png"),
        });
      }
    }
    throw e;
  } finally {
    await browser.close();
    server.kill();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
