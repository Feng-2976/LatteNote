import { expect, test, type Page } from "@playwright/test";
import { seedGroups, seedMaterials } from "../src/data/mockData";
import { CURRENT_USER_NAME } from "../src/types/domain";

const myGroupIds = seedGroups
  .filter((group) => group.members.includes(CURRENT_USER_NAME))
  .map((group) => group.id);
const personalSeedCount = seedMaterials.filter(
  (material) =>
    (material.ownerName ?? CURRENT_USER_NAME) === CURRENT_USER_NAME ||
    material.shareGroupIds.some((id) => myGroupIds.includes(id)),
).length;

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));

  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
  expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport);
}

test("周历支持切周、回到今天并进入资料库", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-14T15:23:00+08:00"));
  await page.goto("/", { waitUntil: "networkidle" });

  await expect(page.getByRole("heading", { name: "周历" })).toBeVisible();
  await expect(page.locator(".calendar-column--today")).toHaveCount(1);
  await expect(page.locator(".calendar-day[aria-current='date']")).toContainText("03");
  await expect(page.locator(".course-block")).toHaveCount(6);
  await expect(page.getByText("用课程和任务看清这一周")).toHaveCount(0);
  await expectNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "下一周" }).click();
  await expect(page.locator(".page-subtitle")).toContainText("11.09");
  await expect(page.locator(".calendar-column--today")).toHaveCount(0);
  await page.getByRole("button", { name: "回到今天" }).click();
  await expect(page.locator(".page-subtitle")).toContainText("11.02");
  await expect(
    page.locator(".calendar-column--today.calendar-column--selected"),
  ).toHaveCount(1);

  const courseBlock = page
    .locator(".course-block")
    .filter({ hasText: "数据库原理" })
    .first();
  const details = page.getByRole("dialog", { name: "数据库原理" });
  await courseBlock.click();
  await expect(page).toHaveURL(/\/week$/);
  await expect(details.locator(".detail-hero")).toContainText("数据库原理");
  await expect(details.locator(".detail-hero")).toContainText("王老师");
  await expect(details.locator(".detail-list dt")).toHaveText([
    "上课日期",
    "上课时间",
    "教室",
  ]);
  await expect(details).toContainText("11 月 3 日");
  await expect(details).toContainText("10:00–12:00");
  await expect(details).toContainText("教二 105");
  await page.keyboard.press("Escape");
  await expect(details).toHaveCount(0);
  await expect(courseBlock).toBeFocused();
  await courseBlock.click();
  await details.getByRole("button", { name: "查看课程资料" }).click();
  await expect(page).toHaveURL(/\/materials\?course=course-db$/);
  await expect(page.getByRole("button", { name: "数据库", exact: true })).toHaveClass(
    /is-active/,
  );
  await expect(page.getByRole("heading", { name: "资料库" })).toBeVisible();

  await page.locator(".filter-row .filter-pill").filter({ hasText: "全部" }).click();
  await page.getByPlaceholder("搜索标题、说明、课程或标签").fill("SQL");
  await expect(page.locator(".material-card")).toHaveCount(1);

  await page.getByPlaceholder("搜索标题、说明、课程或标签").fill("无匹配结果");
  await expect(page.getByRole("heading", { name: "没有匹配的资料" })).toBeVisible();
  await page.getByRole("button", { name: "清除筛选" }).click();
  await expect(page.locator(".material-card")).toHaveCount(personalSeedCount);
});

test("手机周历从所选日期打开课程详情，关闭时保留原日期", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/week");
  const friday = page
    .locator(".mobile-week-strip")
    .getByRole("button", { name: "五 06" });
  await friday.click();
  const courseBlock = page
    .locator(".mobile-agenda")
    .getByRole("button", { name: /数据库原理/ });
  await courseBlock.click();
  const details = page.getByRole("dialog", { name: "数据库原理" });
  await expect(details).toContainText("11 月 6 日");
  await expect(details).toContainText("10:00–12:00");
  await expectNoHorizontalOverflow(page);
  await details.getByRole("button", { name: "关闭课程详情" }).click();
  await expect(details).toHaveCount(0);
  await courseBlock.click();
  await details.getByRole("button", { name: "编辑课程" }).click();
  const editor = page.getByRole("dialog", { name: "编辑课程" });
  await expect(editor.getByLabel("课程名称")).toHaveValue("数据库原理");
  await expectNoHorizontalOverflow(page);
  await editor.getByRole("button", { name: "取消", exact: true }).click();
  await expect(editor).toBeHidden();
  await expect(friday).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/week$/);
  await page.getByRole("button", { name: "管理课程" }).click();
  await expect(
    page.getByRole("dialog", { name: "管理课程" }).getByLabel("新建或编辑"),
  ).toHaveValue("");
});

test("待办按固定的演示时间判断是否逾期", async ({ page }) => {
  await page.goto("/tasks");
  const form = page.locator(".quick-task-form");
  const cases = [
    ["早一分钟的任务", "09:40", true],
    ["刚好到点的任务", "09:41", false],
    ["晚一分钟的任务", "09:42", false],
  ] as const;
  for (const [index, [title, time, overdue]] of cases.entries()) {
    await page.clock.setFixedTime(new Date(`2026-12-14T15:23:0${index}+08:00`));
    await page.getByRole("button", { name: "新建待办", exact: true }).click();
    await expect(form.locator('input[type="date"]')).toHaveValue("");
    await expect(form.locator('input[type="time"]')).toHaveValue("");
    await form.locator('input[type="date"]').fill("2026-11-03");
    await form.getByPlaceholder("下一步要做什么？").fill(title);
    await form.locator('input[type="time"]').fill(time);
    await form.getByRole("button", { name: "创建待办" }).click();
    const row = page.locator(".task-row").filter({ hasText: title });
    await expect(row.getByText("已逾期", { exact: true })).toHaveCount(overdue ? 1 : 0);
  }

  const overdueRow = page.locator(".task-row").filter({ hasText: "早一分钟的任务" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await overdueRow.getByRole("button", { name: "标记为完成" }).click();
  await page.getByRole("button", { name: /^已完成/ }).click();
  const archivedRow = page.locator("#completed-task-list .task-row").filter({
    hasText: "早一分钟的任务",
  });
  await expect(archivedRow).toBeVisible();
  await expect(archivedRow.getByText("已逾期", { exact: true })).toHaveCount(0);
});

test("资料可以新增、调整分享并设为待办", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-03T10:00:00+08:00"));
  await page.goto("/materials", { waitUntil: "networkidle" });

  await page.locator(".page-header__action").click();
  const addDialog = page.getByRole("dialog", { name: "添加课程资料" });
  await addDialog.getByPlaceholder("例如：第十一周汇报要求").fill("可用性测试记录");
  await addDialog
    .getByPlaceholder("文本正文，或简单介绍这份资料“讲了什么”，“什么时候会用到”等信息")
    .fill("记录五位同学的任务完成路径与主要误操作。");
  await addDialog.getByRole("button", { name: "调整", exact: true }).click();
  await addDialog.locator(".check-row").filter({ hasText: "交互设计小组" }).click();
  await addDialog.getByRole("button", { name: "仅保存资料", exact: true }).click();

  await expect(page.getByText("已保存到资料库")).toBeVisible();
  await expect(page.locator(".material-card")).toHaveCount(personalSeedCount + 1);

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
  await expect(shareDialog.getByText("选择后会立即更新", { exact: false })).toHaveCount(
    0,
  );
  await shareDialog.getByRole("checkbox", { name: /学习搭子/ }).check();
  await page.keyboard.press("Escape");
  await expect(shareDialog).toBeHidden();
  await expect(
    detailDrawer.getByRole("heading", { name: "可用性测试记录" }),
  ).toBeVisible();
  await expect(detailDrawer.getByText("交互设计小组", { exact: true })).toBeVisible();
  await expect(detailDrawer.getByText("学习搭子", { exact: false })).toHaveCount(0);

  await detailDrawer.getByRole("button", { name: "调整分享" }).click();
  await shareDialog.getByRole("checkbox", { name: /学习搭子/ }).check();
  await shareDialog.getByRole("button", { name: "更新可见范围" }).click();
  await expect(shareDialog).toBeHidden();
  await expect(
    detailDrawer.getByRole("heading", { name: "可用性测试记录" }),
  ).toBeVisible();
  await expect(
    detailDrawer.getByText("交互设计小组、学习搭子", { exact: true }),
  ).toBeVisible();
  await detailDrawer.getByRole("button", { name: /设为个人待办/ }).click();
  await expect(detailDrawer.getByLabel("待办标题")).toHaveValue("可用性测试记录");
  await expect(detailDrawer.getByLabel("截止时间（选填）")).toHaveValue("");
  await detailDrawer.getByRole("button", { name: "创建待办" }).click();
  await expect(
    detailDrawer.getByRole("heading", { name: "可用性测试记录" }),
  ).toBeVisible();
  await detailDrawer.getByRole("button", { name: "编辑待办" }).click();
  await detailDrawer.getByLabel("待办标题").fill("整理可用性测试记录");
  await detailDrawer.getByLabel("截止时间（选填）").fill("2026-11-04T09:45");
  await detailDrawer.getByRole("button", { name: "保存修改" }).click();
  await expect(
    detailDrawer.getByRole("heading", { name: "整理可用性测试记录" }),
  ).toBeVisible();
  await expect(detailDrawer.getByText(/09:45/)).toBeVisible();
  await expect(
    detailDrawer.getByRole("button", { name: /打开来源资料/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".primary-nav .nav-item").filter({ hasText: "周历" }).click();
  await expect(
    page.locator(".deadline-block").filter({ hasText: "整理可用性测试记录" }),
  ).toContainText("09:45");
  await page.locator(".primary-nav .nav-item").filter({ hasText: "待办" }).click();
  const taskRow = page.locator(".task-row").filter({ hasText: "整理可用性测试记录" });
  await expect(taskRow).toBeVisible();
  await taskRow.getByRole("button", { name: /整理可用性测试记录/ }).click();
  await detailDrawer.getByRole("button", { name: "编辑待办" }).click();
  await detailDrawer.getByRole("button", { name: "清除截止时间" }).click();
  await detailDrawer.getByRole("button", { name: "保存修改" }).click();
  await expect(detailDrawer.getByText("无截止时间", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  const archive = page.getByRole("button", { name: /^已完成/ });
  const archiveList = page.locator("#completed-task-list");
  await expect(archive).toHaveAttribute("aria-expanded", "false");
  await archive.scrollIntoViewIfNeeded();
  const archiveBounds = await archive.boundingBox();
  const taskBounds = await taskRow.boundingBox();
  expect(archiveBounds?.x).toBe(taskBounds?.x);
  expect(archiveBounds?.width).toBe(taskBounds?.width);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const completionPreview = page.locator(".task-row--completion-preview");
  await Promise.all([
    completionPreview.waitFor({ state: "visible" }),
    taskRow.locator(".task-checkbox").click(),
  ]);
  await expect(page.getByText("已移入「已完成」，展开即可查看")).toBeVisible();
  await expect(completionPreview).toHaveCount(0);
  await expect
    .poll(() =>
      archive.evaluate((element) =>
        element
          .getAnimations()
          .some((animation) => animation.effect?.getTiming().duration === 1400),
      ),
    )
    .toBe(true);
  await expect(archiveList).toBeHidden();
  await archive.click();
  const archivedRow = archiveList
    .locator(".task-row")
    .filter({ hasText: "整理可用性测试记录" });
  const archivedTask = archivedRow.getByRole("button", { name: /整理可用性测试记录/ });
  await expect(archivedTask).toBeVisible();
  await archivedRow.getByRole("button", { name: "恢复为未完成" }).click();
  await expect(archivedTask).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  const check = taskRow.getByRole("button", { name: "标记为完成" });
  await check.focus();
  await check.press("Space");
  await expect(archive).toBeFocused();
  await expect(completionPreview).toHaveCount(0);
  await expect(archivedTask).toBeVisible();
});

test("保存资料并设为待办时，保留原始通知并能从待办详情上方回看", async ({ page }) => {
  await page.goto("/materials?course=course-db");
  await page.getByRole("button", { name: "添加资料", exact: true }).click();
  const add = page.getByRole("dialog", { name: "添加课程资料" });
  const convert = add.getByRole("button", { name: "保存资料并设为待办", exact: true });
  const saveOnly = add.getByRole("button", { name: "仅保存资料", exact: true });
  await expect(convert).toHaveClass(/secondary-button/);
  await expect(saveOnly).toHaveClass(/primary-button/);
  await expect(add.locator(".add-material-actions button")).toHaveText([
    "取消",
    "保存资料并设为待办",
    "仅保存资料",
  ]);
  const noticeTitle = "第十二周实验：图书借阅数据库";
  const taskTitle = "图书借阅数据库实验";
  await convert.click();
  await expect(add.getByText("请填写资料标题")).toBeVisible();
  await add.getByPlaceholder("例如：第十一周汇报要求").fill(noticeTitle);
  await add.getByLabel("资料类型").selectOption("announcement");
  await add.getByRole("textbox", { name: "说明" }).fill("提交 SQL 脚本及简要说明。");
  await convert.click();

  const detail = page.getByRole("dialog", { name: "详情" });
  const titleField = detail.getByLabel("待办标题");
  await expect(add).toBeHidden();
  await expect(titleField).toHaveValue(noticeTitle);
  await expect(titleField).toBeFocused();
  await expect(
    detail.getByRole("combobox", { name: "所属课程", exact: true }),
  ).toHaveValue("course-db");
  await expect(detail.getByLabel("截止时间（选填）")).toHaveValue("");
  await titleField.fill(taskTitle);
  await detail.getByLabel("截止时间（选填）").fill("2026-11-12T20:00");
  await detail.getByRole("button", { name: "创建待办", exact: true }).click();

  await expect(
    detail.getByRole("heading", { name: taskTitle, exact: true }),
  ).toBeVisible();
  await expect(detail.getByText(/11\/12.*20:00/)).toBeVisible();
  const source = detail.getByRole("button", { name: /打开来源资料/ });
  await expect(source).toBeInViewport();
  const sourceBounds = await source.boundingBox();
  const commentsBounds = await detail
    .getByRole("heading", { name: "评论", exact: true })
    .boundingBox();
  expect(sourceBounds?.y ?? Infinity).toBeLessThan(commentsBounds?.y ?? 0);
  await source.click();
  await expect(
    detail.getByRole("heading", { name: noticeTitle, exact: true }),
  ).toBeVisible();
  await detail.getByRole("button", { name: "返回待办", exact: true }).click();
  await expect(
    detail.getByRole("heading", { name: taskTitle, exact: true }),
  ).toBeVisible();

  await page.goto("/tasks");
  const task = page.locator(".task-row").filter({ hasText: taskTitle });
  await expect(task).toHaveCount(1);
  await task.getByRole("button", { name: new RegExp(taskTitle) }).click();
  await expect(detail.getByRole("button", { name: /打开来源资料/ })).toBeInViewport();
});

test("手机保存并进入待办表单后，取消会保留已保存的资料", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/materials?course=course-db");
  await page.getByRole("button", { name: "添加资料", exact: true }).click();
  const add = page.getByRole("dialog", { name: "添加课程资料" });
  const title = "只保存的课程通知";
  await add.getByPlaceholder("例如：第十一周汇报要求").fill(title);
  await add
    .getByPlaceholder("文本正文，或简单介绍这份资料“讲了什么”，“什么时候会用到”等信息")
    .fill("课堂通知存档。");
  await expect(
    add.getByRole("button", { name: "仅保存资料", exact: true }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await add.getByRole("button", { name: "保存资料并设为待办", exact: true }).click();
  const detail = page.getByRole("dialog", { name: "详情" });
  await expect(detail.getByLabel("待办标题")).toHaveValue(title);
  await expectNoHorizontalOverflow(page);
  await detail.getByRole("button", { name: "取消", exact: true }).click();
  await expect(detail.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await page.getByRole("button", { name: "关闭详情", exact: true }).last().click();
  await expect(page.locator(".material-card").filter({ hasText: title })).toHaveCount(
    1,
  );
  await page.goto("/tasks");
  await expect(page.locator(".task-row").filter({ hasText: title })).toHaveCount(0);
});

test("新增资料预选所在的课程或小组，并显示实际受众", async ({ page }) => {
  await page.goto("/materials?course=course-db", { waitUntil: "networkidle" });
  const form = page.getByRole("dialog", { name: "添加课程资料" });
  await page.locator(".page-header__action").click();
  const course = form.getByRole("combobox", { name: "课程", exact: true });
  await expect(course).toHaveValue("course-db");
  await form.getByRole("button", { name: "取消" }).click();
  await page.getByRole("button", { name: "全部", exact: true }).click();
  await page.locator(".page-header__action").click();
  await expect(course.locator("option:checked")).toHaveText("暂不选课程");
  await expect(form.getByText("可见范围：仅自己")).toBeVisible();
  await form.getByRole("button", { name: "取消" }).click();

  await page.goto("/groups/group-hci", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "添加并分享" }).click();
  const group = form.getByRole("checkbox", { name: /交互设计小组/ });
  await expect(group).toBeChecked();
  await expect(form.getByText("可见范围：交互设计小组")).toBeVisible();
  await group.uncheck();
  await expect(form.getByText("可见范围：仅自己")).toBeVisible();
  await group.check();
  await form.getByPlaceholder("例如：第十一周汇报要求").fill("组内演示材料");
  await form
    .getByPlaceholder("文本正文，或简单介绍这份资料“讲了什么”，“什么时候会用到”等信息")
    .fill("组内演示用材料。");
  await form.getByRole("button", { name: "仅保存资料", exact: true }).click();
  await expect(
    page.locator(".material-card").filter({ hasText: "组内演示材料" }),
  ).toBeVisible();
});

test("小组可以创建共享任务", async ({ page }) => {
  await page.goto("/groups/group-hci", { waitUntil: "networkidle" });

  await expect(page.getByRole("heading", { name: "交互设计小组" })).toBeVisible();
  await page.getByRole("button", { name: /小组待办/ }).click();
  await page.getByRole("button", { name: "新建小组待办" }).click();

  const quickForm = page.locator(".quick-task-form");
  await quickForm
    .getByPlaceholder("例如：完成可用性测试脚本")
    .fill("整理可用性测试问题清单");
  await quickForm.getByRole("button", { name: "创建待办" }).click();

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
    for (const name of ["打开菜单", "管理课程", "上一周", "下一周"]) {
      const target = page.getByRole("button", { name, exact: true });
      const bounds = await target.boundingBox();
      expect(bounds?.width).toBeGreaterThanOrEqual(44);
      expect(bounds?.height).toBeGreaterThanOrEqual(44);
    }

    await page.getByRole("button", { name: "打开菜单" }).click();
    await expect(page.locator(".sidebar--open")).toBeVisible();
    await page.getByRole("button", { name: "关闭菜单" }).last().click();

    await page.getByRole("button", { name: "管理课程" }).click();
    const courseDialog = page.getByRole("dialog", { name: "管理课程" });
    await expect(courseDialog).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.keyboard.press("Escape");
    await expect(courseDialog).toBeHidden();

    await page.goto("/materials?course=course-db", { waitUntil: "networkidle" });
    await expectNoHorizontalOverflow(page);
    const addMaterial = page.getByRole("button", { name: "添加资料", exact: true });
    const addDialog = page.getByRole("dialog", { name: "添加课程资料" });
    await expect(addMaterial).toHaveCount(1);
    await addMaterial.click();
    await expect(
      addDialog.getByRole("combobox", { name: "课程", exact: true }),
    ).toHaveValue("course-db");
    await page.keyboard.press("Escape");
    await page
      .locator(".material-card")
      .filter({ hasText: "实验二 · SQL 查询" })
      .click();
    const codePreview = page.locator(".detail-preview.material-preview--sql");
    await expect(codePreview).toHaveCSS("background-color", "rgb(32, 32, 30)");
    await expect(codePreview.locator("p").first()).toHaveCSS(
      "color",
      "rgb(248, 248, 245)",
    );
    await expectNoHorizontalOverflow(page);

    await page.goto("/materials", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "课程通知", exact: true }).click();
    await expect(page.getByRole("heading", { name: "没有匹配的资料" })).toBeVisible();
    await page.getByRole("button", { name: "全部类型", exact: true }).click();
    const search = page.getByPlaceholder("搜索标题、说明、课程或标签");
    await search.fill("操作路径");
    const clear = page.getByRole("button", { name: "清除搜索" });
    await expect(clear).toHaveCSS("min-width", "44px");
    await expect(clear).toHaveCSS("min-height", "44px");
    await expect(page.getByRole("button", { name: "资料操作" })).toHaveCount(0);
    await page
      .locator(".material-card")
      .filter({ hasText: "信息到行动的操作路径" })
      .click();
    const detail = page.getByRole("dialog", { name: "详情" });
    await expect(detail.locator(".preview-path span")).toHaveText([
      "收集",
      "关联课程",
      "资料 / 待办",
    ]);
    await expect(detail.getByRole("button", { name: "关闭详情" })).toHaveCSS(
      "width",
      "44px",
    );
    await expectNoHorizontalOverflow(page);

    await page.goto("/tasks", { waitUntil: "networkidle" });
    await page
      .locator(".subtoolbar .segmented-control")
      .getByRole("button", { name: "个人", exact: true })
      .click();
    const courseFilters = page.getByLabel("按课程筛选");
    await expect(courseFilters).toBeVisible();
    await courseFilters.getByRole("button", { name: "数据库", exact: true }).click();
    await expect(
      page.locator(".task-row").filter({ hasText: "练习条件概率" }),
    ).toHaveCount(0);
    await courseFilters.getByRole("button", { name: "全部", exact: true }).click();
    await expect(
      page.locator(".task-row").filter({ hasText: "练习条件概率" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "新建待办", exact: true }),
    ).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: "添加资料", exact: true }),
    ).toHaveCount(0);
    const taskCheckbox = page.getByRole("button", { name: "标记为完成" }).first();
    await expect(page.locator(".task-row__due").first()).toHaveCSS("font-size", "13px");
    await expect(taskCheckbox).toHaveCSS("width", "44px");
    await expect(taskCheckbox).toHaveCSS("height", "44px");
    await taskCheckbox.click({ position: { x: 39, y: 22 } });
    await expect(page.getByText("已移入「已完成」，展开即可查看")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page
      .locator(".subtoolbar .segmented-control")
      .getByRole("button", { name: "全部", exact: true })
      .click();
    await page.getByRole("button", { name: "打开菜单" }).click();
    await page.getByRole("button", { name: "重置演示数据" }).click();
    const confirmation = page.getByRole("dialog", { name: "重置演示数据？" });
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole("button", { name: "取消" }).click();
    await expect(confirmation).toBeHidden();
    await expect(page.getByRole("button", { name: /已完成/ })).toContainText("2");
    await page.getByRole("button", { name: "重置演示数据" }).click();
    await confirmation.getByRole("button", { name: "确认重置" }).click();
    await expect(page.getByRole("button", { name: /已完成/ })).toContainText("1");
  } finally {
    await context.close();
  }
});
