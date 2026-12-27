import { expect, test } from "@playwright/test";

test("周历可新建并编辑课程与上课时段", async ({ page }) => {
  await page.goto("/week");
  await page.getByRole("button", { name: "管理课程" }).click();
  const dialog = page.getByRole("dialog", { name: "管理课程" });
  await dialog.getByLabel("课程名称").fill("信息可视化");
  await expect(dialog.getByLabel("开始时间")).toHaveValue("09:00");
  await dialog.getByLabel("星期").selectOption({ label: "周二" });
  await dialog.getByLabel("开始时间").fill("15:30");
  await dialog.getByLabel("结束时间").fill("14:00");
  await dialog.getByRole("button", { name: "添加课程", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("结束时间须晚于开始时间");
  await dialog.getByLabel("结束时间").fill("17:15");
  await dialog.getByRole("button", { name: "添加课程", exact: true }).click();
  const block = page.locator(".course-block").filter({ hasText: "信息可视化" });
  await expect(block).toContainText("15:30 — 17:15");
  await block.click();
  const courseDetails = page.getByRole("dialog", { name: "信息可视化" });
  await expect(courseDetails).toHaveClass(/detail-drawer/);
  await expect(courseDetails).toHaveCSS("right", "0px");
  await courseDetails.getByRole("button", { name: "编辑课程" }).click();
  const editor = page.getByRole("dialog", { name: "编辑课程" });
  await expect(courseDetails).toBeHidden();
  await expect(editor).toHaveClass(/detail-drawer/);
  await expect(editor.getByLabel("新建或编辑").locator("option:checked")).toHaveText(
    "编辑 · 信息可视化",
  );
  await expect(editor.getByLabel("开始时间")).toHaveValue("15:30");
  await editor.getByLabel("课程名称").fill("信息设计");
  await editor.getByRole("button", { name: "保存修改" }).click();
  await expect(block).toHaveCount(0);
  await page.reload();
  await page.locator(".course-block").filter({ hasText: "信息设计" }).click();
  const details = page.getByRole("dialog", { name: "信息设计" });
  await expect(details).toContainText("15:30–17:15");
  await details.getByRole("button", { name: "查看课程资料" }).click();
  await expect(
    page.getByRole("button", { name: "信息设计", exact: true }),
  ).toBeVisible();
});

test("新增资料保持弹窗、附件续加、两张卡在宽屏并排", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/materials?course=course-probability");
  await page.getByRole("button", { name: "添加资料" }).click();
  const dialog = page.getByRole("dialog", { name: "添加课程资料" });
  await expect(dialog.getByLabel("资料类型")).toHaveValue("study_material");
  await dialog.getByPlaceholder("例如：第十一周汇报要求").fill("课后题");
  await page.keyboard.press("Enter");
  await page.mouse.click(5, 5);
  await expect(dialog).toBeVisible();
  const picker = dialog.getByLabel("添加附件");
  await picker.setInputFiles({
    name: "板书.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(dialog.getByRole("img", { name: "板书.png缩略图" })).toBeVisible();
  await picker.setInputFiles([
    { name: "笔记.md", mimeType: "text/markdown", buffer: Buffer.from("课堂笔记") },
    { name: "习题.txt", mimeType: "text/plain", buffer: Buffer.from("课堂习题") },
  ]);
  await expect(dialog.locator(".selected-files li")).toHaveCount(3);
  await dialog.getByRole("button", { name: "仅保存资料", exact: true }).click();
  const cards = page.locator(".material-card");
  await expect(cards).toHaveCount(2);
  const [first, second] = await cards.evaluateAll((items) =>
    items.map((item) => ({
      x: (item as HTMLElement).offsetLeft,
      y: (item as HTMLElement).offsetTop,
    })),
  );
  expect(first.y).toBe(second.y);
  expect(first.x).toBeLessThan(second.x);
  await cards.first().click();
  const details = page.getByRole("dialog", { name: "详情" });
  await expect(details.locator(".attachment-row")).toHaveCount(3);
});

test("整条待办打开详情，个人和小组评论可发布、下载、修改和撤回", async ({ page }) => {
  await page.goto("/tasks");
  const personal = page.locator(".task-row").filter({ hasText: "提交关系代数作业" });
  await personal.click({ position: { x: 100, y: 2 } });
  const dialog = page.getByRole("dialog", { name: "详情" });
  const comments = dialog.getByRole("region", { name: "评论" });
  await expect(dialog.getByRole("heading", { name: "提交关系代数作业" })).toBeVisible();
  await comments.getByLabel("添加评论").fill("整理后的结果");
  await comments.getByLabel("评论附件（可多选）").setInputFiles({
    name: "任务说明.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("# 测试附件"),
  });
  await comments.getByRole("button", { name: "发布评论" }).click();
  const entry = comments.locator(".task-comment");
  await expect(entry).toContainText("陈同学");
  await expect(entry.locator(".task-comment__avatar")).toHaveText("陈");
  await expect(entry).toContainText("整理后的结果");
  await page.reload();
  await personal.getByRole("button", { name: /提交关系代数作业/ }).click();
  const download = page.waitForEvent("download");
  await entry.getByRole("button", { name: "任务说明.md" }).click();
  expect((await download).suggestedFilename()).toBe("任务说明.md");
  await entry.getByRole("button", { name: "编辑评论" }).click();
  await comments.getByLabel("编辑评论").fill("更新后的结果");
  await comments.getByRole("button", { name: "保存评论" }).click();
  await expect(entry).toContainText("更新后的结果");
  await entry.getByRole("button", { name: "撤回评论" }).click();
  await entry.getByRole("button", { name: "确认撤回" }).click();
  await expect(entry).toHaveCount(0);

  await page.goto("/groups/group-hci");
  await page.getByRole("button", { name: /小组待办/ }).click();
  await page.getByRole("button", { name: /完成需求分析初稿/ }).click();
  await comments.getByLabel("评论附件（可多选）").setInputFiles({
    name: "大作业.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA==", "base64"),
  });
  await comments.getByRole("button", { name: "发布评论" }).click();
  await expect(entry).toContainText("陈同学");
  await expect(entry.getByRole("button", { name: "大作业.zip" })).toBeVisible();
});

test("无截止资料转待办时截止时间留空", async ({ page }) => {
  await page.goto("/materials");
  await page.getByRole("heading", { name: "原型工具" }).click();
  const drawer = page.getByRole("dialog", { name: "详情" });
  await drawer.getByRole("button", { name: "设为个人待办" }).click();
  await expect(
    page.getByRole("form", { name: "设为个人待办" }).getByLabel("截止时间（选填）"),
  ).toHaveValue("");
  await page.getByRole("button", { name: "关闭待办表单" }).click();
  await drawer.getByRole("button", { name: "关闭详情" }).click();

  await page.getByRole("heading", { name: "第十一周 · 汇报要求" }).click();
  await page
    .getByRole("dialog", { name: "详情" })
    .getByRole("button", { name: "设为小组待办" })
    .click();
  await expect(
    page.getByRole("form", { name: "设为小组待办" }).getByLabel("截止时间（选填）"),
  ).toHaveValue("");
});

test("窄屏关闭态菜单隐藏且焦点随开合移动", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/week");
  const nav = page.getByRole("navigation", { name: "主要导航" });
  await expect(nav).toBeHidden();
  await page.getByRole("button", { name: "打开菜单" }).click();
  await expect(nav).toBeVisible();
  await expect(page.locator(".sidebar__close")).toBeFocused();
  await page
    .getByRole("navigation", { name: "主要导航" })
    .getByRole("button", { name: "待办" })
    .click();
  await expect(nav).toBeHidden();
  await expect(page.getByRole("button", { name: "打开菜单" })).toBeFocused();
});

test("新增资料选填折叠保留已填值且可见范围摘要实时", async ({ page }) => {
  await page.goto("/materials");
  await page.getByRole("button", { name: "添加资料" }).click();
  const dialog = page.getByRole("dialog", { name: "添加课程资料" });
  const toggle = dialog.getByRole("button", { name: /更多选项/ });
  await expect(dialog.getByLabel("资料类型")).toHaveValue("study_material");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(dialog.getByLabel("封面图（选填）")).toBeHidden();
  await toggle.click();
  await dialog.getByLabel("封面图（选填）").setInputFiles({
    name: "封面.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await dialog.getByLabel("标签").fill("汇报");
  await toggle.click();
  await expect(toggle).toContainText("已填 2 项");
  await expect(dialog.getByAltText("所选封面预览")).toBeHidden();
  await toggle.click();
  await expect(dialog.getByAltText("所选封面预览")).toBeVisible();
  await expect(dialog.getByLabel("标签")).toHaveValue("汇报");
  await expect(dialog.getByText("可见范围：仅自己")).toBeVisible();
  const adjust = dialog.getByRole("button", { name: "调整", exact: true });
  await adjust.click();
  await dialog.locator(".check-row").filter({ hasText: "交互设计小组" }).click();
  await expect(dialog.getByText("可见范围：交互设计小组")).toBeVisible();
  await adjust.click();
  await expect(dialog.locator(".check-row").first()).toBeHidden();
  await expect(dialog.getByText("可见范围：交互设计小组")).toBeVisible();
});

test("内容必填：仅标题不可保存，提供任一内容后放行", async ({ page }) => {
  await page.goto("/materials");
  await page.getByRole("button", { name: "添加资料" }).click();
  const dialog = page.getByRole("dialog", { name: "添加课程资料" });
  await dialog.getByPlaceholder("例如：第十一周汇报要求").fill("只有标题");
  await dialog.getByRole("button", { name: "仅保存资料", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "请至少提供说明、链接或附件中的一项",
  );
  await expect(
    page.locator(".material-card").filter({ hasText: "只有标题" }),
  ).toHaveCount(0);
  await dialog.getByRole("textbox", { name: "说明" }).fill("课堂要点。");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await dialog.getByRole("button", { name: "仅保存资料", exact: true }).click();
  await expect(
    page.locator(".material-card").filter({ hasText: "只有标题" }),
  ).toBeVisible();
});

test("编辑资料：预填与取消丢弃草稿，保存后详情、列表与搜索同步", async ({ page }) => {
  await page.goto("/materials");
  await page.getByRole("button", { name: "添加资料" }).click();
  const add = page.getByRole("dialog", { name: "添加课程资料" });
  await add.getByPlaceholder("例如：第十一周汇报要求").fill("编辑回路资料");
  await add.getByRole("textbox", { name: "说明" }).fill("初版说明。");
  await add.getByLabel("添加附件").setInputFiles({
    name: "旧附件.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await add.getByRole("button", { name: "仅保存资料", exact: true }).click();
  await page.locator(".material-card").filter({ hasText: "编辑回路资料" }).click();
  const drawer = page.getByRole("dialog", { name: "详情" });
  await drawer.getByRole("button", { name: "编辑资料" }).click();
  const edit = page.getByRole("dialog", { name: "编辑资料" });
  await expect(edit.getByPlaceholder("例如：第十一周汇报要求")).toHaveValue(
    "编辑回路资料",
  );
  await expect(edit.getByRole("textbox", { name: "说明" })).toHaveValue("初版说明。");
  await expect(edit.getByText("旧附件.png")).toBeVisible();
  await expect(edit.getByRole("button", { name: "保存资料并设为待办" })).toHaveCount(0);
  await edit.getByPlaceholder("例如：第十一周汇报要求").fill("不应保留的标题");
  await edit.getByRole("button", { name: "取消" }).click();
  await expect(
    drawer.getByRole("heading", { name: "编辑回路资料", exact: true }),
  ).toBeVisible();
  await drawer.getByRole("button", { name: "编辑资料" }).click();
  await edit.getByPlaceholder("例如：第十一周汇报要求").fill("编辑回路资料改");
  await edit.getByRole("textbox", { name: "说明" }).fill("修订后的说明。");
  await edit.getByRole("button", { name: "移除 旧附件.png" }).click();
  await edit.getByRole("button", { name: "保存修改" }).click();
  await expect(
    drawer.getByRole("heading", { name: "编辑回路资料改", exact: true }),
  ).toBeVisible();
  await expect(drawer.getByText("修订后的说明。")).toBeVisible();
  await expect(drawer.getByText("旧附件.png")).toHaveCount(0);
  await expect(page.getByText("资料已更新")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.locator(".material-card").filter({ hasText: "编辑回路资料改" }),
  ).toBeVisible();
  await page.reload();
  await page.getByPlaceholder("搜索标题、说明、课程或标签").fill("修订后的说明");
  await expect(page.locator(".material-card")).toHaveCount(1);
});

test("他人分享自动入个人库：他人分享类、小组出处标签、其他桶与所有者权限", async ({
  page,
}) => {
  await page.goto("/groups/group-study");
  const foreignCard = page
    .locator(".material-card")
    .filter({ hasText: "编译原理 · LR 解析笔记" });
  await expect(foreignCard).toBeVisible();
  await expect(foreignCard.locator(".meta-provenance")).toContainText(
    "许同学 · 编译原理",
  );
  const groupFilter = page.locator(".group-course-filter");
  await groupFilter.getByRole("button", { name: "编译原理", exact: true }).click();
  await expect(page.locator(".material-card")).toHaveCount(1);
  await foreignCard.click();
  const drawer = page.getByRole("dialog", { name: "详情" });
  await expect(drawer.getByText(/已自动存入你的资料库「他人分享」类/)).toBeVisible();
  await expect(drawer.getByRole("button", { name: "编辑资料" })).toHaveCount(0);
  await expect(drawer.getByRole("button", { name: "调整分享" })).toHaveCount(0);
  await expect(drawer.getByRole("button", { name: "设为个人待办" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/materials");
  await expect(
    page.locator(".material-card").filter({ hasText: "编译原理 · LR 解析笔记" }),
  ).toBeVisible();
  const personalFilter = page.locator(".filter-row[aria-label='课程筛选']");
  await personalFilter.getByRole("button", { name: "他人分享", exact: true }).click();
  await expect(page.locator(".material-card")).toHaveCount(1);
  await expect(page.locator(".material-card .meta-provenance")).toContainText(
    "他人分享 · 许同学",
  );
  await personalFilter.getByRole("button", { name: "概率", exact: true }).click();
  await expect(
    page.locator(".material-card").filter({ hasText: "编译原理" }),
  ).toHaveCount(0);
  await personalFilter.getByRole("button", { name: "其他", exact: true }).click();
  await expect(page.locator(".material-card")).toHaveCount(1);
  await expect(page.locator(".meta-slot")).toHaveCount(1);
  await page.locator(".material-card").click();
  await expect(
    page
      .getByRole("dialog", { name: "详情" })
      .getByText("尚未归入课程，可在编辑中归类。"),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "添加资料" }).click();
  const add = page.getByRole("dialog", { name: "添加课程资料" });
  await add.getByPlaceholder("例如：第十一周汇报要求").fill("未归类共享资料");
  await add.getByRole("textbox", { name: "说明" }).fill("暂不归属课程。");
  await add.getByRole("button", { name: "调整", exact: true }).click();
  await add.locator(".check-row").filter({ hasText: "学习搭子" }).click();
  await add.getByRole("button", { name: "仅保存资料", exact: true }).click();
  await page.goto("/groups/group-study");
  const unassigned = page
    .locator(".group-course-filter")
    .getByRole("button", { name: "其他", exact: true });
  await expect(unassigned).toBeVisible();
  await expect(page.locator(".group-course-filter .filter-pill").last()).toHaveText(
    "其他",
  );
  await unassigned.click();
  await expect(page.locator(".material-card")).toHaveCount(1);
  await expect(page.locator(".material-card")).toContainText("未归类共享资料");
});

test("待办二级筛选跟随标签：个人按课程、小组按小组、全部无筛选", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/tasks");
  const tabs = page.locator(".subtoolbar .segmented-control");
  const panel = page.locator(".course-filter-panel");
  await expect(panel.getByRole("button")).toHaveCount(0);
  await expect(page.locator(".mobile-course-filters")).toBeHidden();

  await tabs.getByRole("button", { name: "个人", exact: true }).click();
  await expect(panel.locator(".section-label")).toHaveText("按课程");
  await panel.getByRole("button").filter({ hasText: "概率" }).click();
  const probabilityRow = page.locator(".task-row").filter({ hasText: "练习条件概率" });
  await expect(probabilityRow).toBeVisible();
  await expect(probabilityRow).toContainText("概率论");
  await expect(probabilityRow).not.toContainText("个人");
  await expect(
    page.locator(".task-row").filter({ hasText: "提交关系代数作业" }),
  ).toHaveCount(0);

  await tabs.getByRole("button", { name: "小组", exact: true }).click();
  await expect(panel.locator(".section-label")).toHaveText("按小组");
  await expect(panel.getByRole("button").filter({ hasText: "概率" })).toHaveCount(0);
  await panel.getByRole("button").filter({ hasText: "交互设计小组" }).click();
  const hciRow = page.locator(".task-row").filter({ hasText: "完成需求分析初稿" });
  await expect(hciRow).toBeVisible();
  await expect(hciRow).toContainText("交互设计小组");
  await expect(hciRow).not.toContainText("人机交互");
  await panel.getByRole("button").filter({ hasText: "学习搭子" }).click();
  await expect(page.locator(".task-row")).toHaveCount(0);
  await expect(page.getByText("暂无待办")).toBeVisible();
  await expect(page.locator(".task-section")).toHaveCount(0);
  await expect(page.locator(".completed-toggle")).toBeVisible();

  await tabs.getByRole("button", { name: "全部", exact: true }).click();
  await expect(panel.getByRole("button")).toHaveCount(0);
  await expect(
    page.locator(".task-row").filter({ hasText: "完成需求分析初稿" }),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await tabs.getByRole("button", { name: "小组", exact: true }).click();
  const groupFilters = page.getByLabel("按小组筛选");
  await expect(groupFilters).toBeVisible();
  await expect(
    groupFilters.getByRole("button", { name: "学习搭子", exact: true }),
  ).toBeVisible();
  await tabs.getByRole("button", { name: "个人", exact: true }).click();
  await expect(page.getByLabel("按课程筛选")).toBeVisible();
  await expect(page.getByLabel("按小组筛选")).toHaveCount(0);
});
