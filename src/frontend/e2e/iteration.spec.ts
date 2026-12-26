import { expect, test } from "@playwright/test";

test("待办说明可编辑并持久保存，截止日期和时间须同时填写", async ({ page }) => {
  await page.goto("/tasks");
  await page.getByRole("button", { name: "新建待办", exact: true }).click();
  const form = page.locator(".quick-task-form");
  await expect(form.locator("select option:checked")).toHaveText("暂不选课程");
  await expect(form.locator('input[type="date"]')).toHaveValue("");
  await expect(form.locator('input[type="time"]')).toHaveValue("");
  await form.getByPlaceholder("下一步要做什么？").fill("记录分工");
  await form.getByLabel("补充说明（选填）").fill("整理访谈记录");
  await form.locator('input[type="date"]').fill("2026-11-10");
  await form.getByRole("button", { name: "创建待办" }).click();
  await expect(form.getByRole("alert")).toContainText("同时填写截止日期和时间");
  await form.locator('input[type="time"]').fill("15:00");
  await form.getByRole("button", { name: "创建待办" }).click();
  const row = page.locator(".task-row").filter({ hasText: "记录分工" });
  await row.locator(".task-row__open").click();
  const detail = page.getByRole("dialog", { name: "详情" });
  await expect(detail).toContainText("整理访谈记录");
  await detail.getByRole("button", { name: "编辑待办" }).click();
  await detail.getByLabel("补充说明（选填）").fill("已整理访谈记录");
  await detail.getByRole("button", { name: "保存修改" }).click();
  await page.reload();
  await row.locator(".task-row__open").click();
  await expect(detail).toContainText("已整理访谈记录");
});

test("恢复完成的任务会保留原先的进度", async ({ page }) => {
  await page.goto("/groups/group-hci");
  await page.getByRole("button", { name: /^小组待办/ }).click();
  const row = page.locator(".task-row").filter({ hasText: "整理访谈发现与设计建议" });
  await row.getByRole("button", { name: "标记为完成" }).click();
  await page.reload();
  await page.getByRole("button", { name: /^小组待办/ }).click();
  await row.getByRole("button", { name: "恢复为未完成" }).click();
  await row.locator(".task-row__open").click();
  await expect(
    page
      .getByRole("dialog", { name: "详情" })
      .getByText("进行中", { exact: true })
      .first(),
  ).toBeVisible();
});
