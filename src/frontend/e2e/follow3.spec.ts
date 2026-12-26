import { expect, test } from "@playwright/test";

test("演示小组任务含进度评论和可下载附件", async ({ page }) => {
  await page.goto("/groups/group-hci");
  await page.getByRole("button", { name: /小组待办/ }).click();
  await page.getByRole("button", { name: /整理访谈发现与设计建议/ }).click();
  const dialog = page.getByRole("dialog", { name: "详情" });
  await expect(dialog.getByText("进行中", { exact: true }).first()).toBeVisible();
  const comments = dialog.getByRole("region", { name: "评论" });
  await expect(comments.getByText("林同学", { exact: true })).toBeVisible();
  await expect(comments.getByText("赵同学", { exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await comments.getByRole("button", { name: "访谈发现初稿.md" }).click();
  expect((await download).suggestedFilename()).toBe("访谈发现初稿.md");
});

test("设置封面后刷新可见，组内资料可设为小组待办", async ({ page }) => {
  await page.goto("/groups/group-study");
  await expect(page.getByText("来自不同课程的资料仍然保留课程标识。")).toHaveCount(0);
  await page.getByRole("button", { name: "添加并分享" }).click();
  const add = page.getByRole("dialog", { name: "添加课程资料" });
  await add.getByPlaceholder("例如：第十一周汇报要求").fill("共享学习资料");
  await add.getByRole("button", { name: /更多选项/ }).click();
  await add.getByLabel("封面图（选填）").setInputFiles({
    name: "cover.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(add.getByAltText("所选封面预览")).toBeVisible();
  await add
    .getByPlaceholder("文本正文，或简单介绍这份资料“讲了什么”，“什么时候会用到”等信息")
    .fill("小组共享的课堂笔记。");
  await add.getByRole("button", { name: "仅保存资料", exact: true }).click();
  const card = page.locator(".material-card").filter({ hasText: "共享学习资料" });
  await expect(card.getByAltText("共享学习资料的封面")).toBeVisible();
  await page.reload();
  await expect(card.getByAltText("共享学习资料的封面")).toBeVisible();
  await card.click();
  const dialog = page.getByRole("dialog", { name: "详情" });
  await expect(dialog.getByAltText("共享学习资料的封面")).toBeVisible();
  await dialog.getByRole("button", { name: "设为小组待办" }).click();
  await expect(dialog.getByLabel("目标小组")).toHaveValue("group-study");
  await dialog.getByRole("button", { name: "创建待办" }).click();
  await expect(dialog.getByText("学习搭子", { exact: false }).first()).toBeVisible();
  await expect(dialog.getByRole("button", { name: /打开来源资料/ })).toBeVisible();
  await dialog.getByRole("button", { name: "关闭详情" }).click();
  await page.getByRole("button", { name: /小组待办/ }).click();
  await expect(
    page.locator(".task-row").filter({ hasText: "共享学习资料" }),
  ).toBeVisible();
});
