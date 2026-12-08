import { expect, test, type Page } from "@playwright/test";

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));

  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
  expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport);
}

test("本周视图支持切周并进入课程资料", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  await expect(page.getByRole("heading", { name: "本周" })).toBeVisible();
  await expect(page.locator(".course-block")).toHaveCount(6);
  await expectNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "下一周" }).click();
  await expect(page.locator(".page-subtitle")).toContainText("11.09");
  await page.getByRole("button", { name: "今天" }).click();
  await expect(page.locator(".page-subtitle")).toContainText("11.02");

  await page.locator(".course-block").first().click();
  await expect(page).toHaveURL(/\/materials\?course=/);
  await expect(page.getByRole("heading", { name: "课程资料" })).toBeVisible();

  await page
    .locator(".filter-row .filter-pill")
    .filter({ hasText: "全部课程" })
    .click();
  await page.getByPlaceholder("搜索标题、说明、课程或标签").fill("SQL");
  await expect(page.locator(".material-card")).toHaveCount(1);

  await page.getByPlaceholder("搜索标题、说明、课程或标签").fill("无匹配结果");
  await expect(page.getByRole("heading", { name: "没有匹配的资料" })).toBeVisible();
  await page.getByRole("button", { name: "清除筛选" }).click();
  await expect(page.locator(".material-card")).toHaveCount(6);
});

test("资料可以新增、调整分享并转换为待办", async ({ page }) => {
  await page.goto("/materials", { waitUntil: "networkidle" });

  await page.locator(".page-header__action").click();
  const addDialog = page.getByRole("dialog", { name: "添加课程资料" });
  await addDialog.getByPlaceholder("例如：第十一周汇报要求").fill("可用性测试记录");
  await addDialog
    .getByPlaceholder("补充课堂上下文、作业要求或阅读摘记")
    .fill("记录五位同学的任务完成路径与主要误操作。");
  await addDialog.locator(".check-row").filter({ hasText: "交互设计小组" }).click();
  await addDialog.getByRole("button", { name: "保存资料" }).click();

  await expect(page.getByText("资料已保存到课程资料")).toBeVisible();
  await expect(page.locator(".material-card")).toHaveCount(7);

  const materialCard = page
    .locator(".material-card")
    .filter({ hasText: "可用性测试记录" });
  await materialCard.click();

  const detailDrawer = page.getByRole("dialog", { name: "详情" });
  await expect(
    detailDrawer.getByRole("heading", { name: "可用性测试记录" }),
  ).toBeVisible();
  await detailDrawer.getByRole("button", { name: "调整分享" }).click();

  const shareDialog = page.getByRole("dialog", { name: /分享/ });
  await expect(shareDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(shareDialog).toBeHidden();

  await materialCard.click();
  await detailDrawer.getByRole("button", { name: /转为个人待办/ }).click();
  await expect(
    detailDrawer.getByRole("heading", { name: "可用性测试记录" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await page.locator(".primary-nav .nav-item").filter({ hasText: "待办" }).click();
  const taskRow = page.locator(".task-row").filter({ hasText: "可用性测试记录" });
  await expect(taskRow).toBeVisible();
  await taskRow.locator(".task-checkbox").click();
  await expect(page.getByText("已标记为完成")).toBeVisible();
});

test("小组可以创建共享任务", async ({ page }) => {
  await page.goto("/groups/group-hci", { waitUntil: "networkidle" });

  await expect(page.getByRole("heading", { name: "交互设计小组" })).toBeVisible();
  await page.getByRole("button", { name: /小组待办/ }).click();
  await page.getByRole("button", { name: "新建小组任务" }).click();

  const quickForm = page.locator(".quick-task-form");
  await quickForm
    .getByPlaceholder("例如：完成可用性测试脚本")
    .fill("整理可用性测试问题清单");
  await quickForm.getByRole("button", { name: "创建" }).click();

  await expect(page.getByText("小组任务已创建")).toBeVisible();
  await expect(
    page.locator(".task-row").filter({ hasText: "整理可用性测试问题清单" }),
  ).toBeVisible();
});

test("移动端导航和新增弹窗可用且无横向溢出", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();

  try {
    await page.goto("/week", { waitUntil: "networkidle" });
    await expect(page.locator(".week-calendar__mobile")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByRole("button", { name: "打开菜单" }).click();
    await expect(page.locator(".sidebar--open")).toBeVisible();
    await page.getByRole("button", { name: "关闭菜单" }).last().click();

    await page.getByRole("button", { name: "添加资料" }).click();
    const addDialog = page.getByRole("dialog", { name: "添加课程资料" });
    await expect(addDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(addDialog).toBeHidden();

    await page.goto("/materials", { waitUntil: "networkidle" });
    await expectNoHorizontalOverflow(page);
  } finally {
    await context.close();
  }
});
