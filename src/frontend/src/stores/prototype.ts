import { computed, ref, watch } from "vue";
import { defineStore } from "pinia";
import {
  demoTimestamp,
  prototypeWeekStart,
  seedCourses,
  seedGroups,
  seedMaterials,
  seedSchedule,
  seedTasks,
} from "../data/mockData";
import type {
  Course,
  Material,
  MaterialType,
  ScheduleBlock,
  StudyGroup,
  Task,
  TaskStatus,
} from "../types/domain";
import {
  CURRENT_USER_NAME,
  FOREIGN_COURSE_FALLBACK,
  MATERIALS_PAGE_LABEL,
  OTHER_CATEGORY_LABEL,
} from "../types/domain";
import { addDays, parseDateOnly, startOfWeek } from "../utils/date";
import { clearTaskComments } from "../data/taskComments";
import { clearMaterialCovers } from "../data/materialCoverStorage";

const STORAGE_KEY = "lattenote-prototype-v1";
const demoToday = demoTimestamp.slice(0, 10);
const demoWeekStart = startOfWeek(demoToday);
const demoTimeMs = Date.parse(demoTimestamp);
type CourseFields = Omit<Course, "id">;
type CourseSchedule = Omit<ScheduleBlock, "id" | "courseId">;

interface PersistedState {
  courses: Course[];
  groups: StudyGroup[];
  schedule: ScheduleBlock[];
  materials: Material[];
  tasks: Task[];
}

interface NewMaterialInput {
  id?: string;
  title: string;
  courseId: string | null;
  type: MaterialType;
  description: string;
  sourceUrl: string | null;
  tags: string[];
  attachmentNames: string[];
  shareGroupIds: string[];
}

interface AddMaterialContext {
  courseId?: string | null;
  groupId?: string | null;
}

interface NewTaskInput {
  title: string;
  courseId: string | null;
  groupId: string | null;
  dueAt: string | null;
  sourceMaterialId?: string | null;
  assignee?: string;
  description?: string;
}

type TaskDetailsInput = Pick<
  NewTaskInput,
  "title" | "courseId" | "dueAt" | "assignee" | "description"
>;

interface ToastItem {
  id: string;
  message: string;
  tone: "default" | "success" | "error";
}

function cloneSeed<T>(value: T): T {
  return structuredClone(value);
}

function loadState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PersistedState) : null;
  } catch {
    return null;
  }
}

function newDemoTasks(today: string): Task[] {
  const offset =
    (parseDateOnly(startOfWeek(today)).getTime() -
      parseDateOnly(prototypeWeekStart).getTime()) /
    (24 * 60 * 60 * 1000);
  return seedTasks.map((task) => ({
    ...task,
    dueAt: task.dueAt
      ? addDays(task.dueAt.slice(0, 10), offset) + task.dueAt.slice(10)
      : null,
  }));
}

export const usePrototypeStore = defineStore("prototype", () => {
  const saved = loadState();
  const courses = ref<Course[]>(saved?.courses ?? cloneSeed(seedCourses));
  const groups = ref<StudyGroup[]>(saved?.groups ?? cloneSeed(seedGroups));
  const schedule = ref<ScheduleBlock[]>(saved?.schedule ?? cloneSeed(seedSchedule));
  const savedMaterials = saved?.materials ?? cloneSeed(seedMaterials);
  const prototypeTools = seedMaterials.find(
    (material) => material.id === "material-prototype-tools",
  );
  const materials = ref<Material[]>(
    prototypeTools &&
      !savedMaterials.some((material) => material.id === prototypeTools.id)
      ? [...savedMaterials, cloneSeed(prototypeTools)]
      : savedMaterials,
  );
  const sampleTask = seedTasks.find((task) => task.id === "task-demo-progress")!;
  const tasks = ref<Task[]>(
    saved?.tasks
      ? saved.tasks.some((task) => task.id === sampleTask.id)
        ? saved.tasks
        : [cloneSeed(sampleTask), ...saved.tasks]
      : newDemoTasks(demoToday),
  );
  const weekStart = ref(demoWeekStart);
  const calendarDate = ref(demoToday);
  const activeGroupId = ref(groups.value[0]?.id ?? "");
  const detailMaterialId = ref<string | null>(null);
  let materialToConvertId: string | null = null;
  const detailTaskId = ref<string | null>(null);
  const returnTaskId = ref<string | null>(null);
  const addMaterialOpen = ref(false);
  const addMaterialContext = ref<AddMaterialContext>({});
  const editMaterialId = ref<string | null>(null);
  const shareMaterialId = ref<string | null>(null);
  const courseDialogOpen = ref(false);
  const courseDialogCourseId = ref<string | null>(null);
  const groupDialogOpen = ref(false);
  const toasts = ref<ToastItem[]>([]);

  const detailMaterial = computed(
    () => materials.value.find((item) => item.id === detailMaterialId.value) ?? null,
  );
  const myGroupIds = computed(() =>
    groups.value
      .filter((group) => group.members.includes(CURRENT_USER_NAME))
      .map((group) => group.id),
  );
  const personalMaterials = computed(() =>
    materials.value.filter(
      (material) =>
        isOwnMaterial(material) ||
        material.shareGroupIds.some((id) => myGroupIds.value.includes(id)),
    ),
  );
  const detailTask = computed(
    () => tasks.value.find((item) => item.id === detailTaskId.value) ?? null,
  );
  const shareMaterial = computed(
    () => materials.value.find((item) => item.id === shareMaterialId.value) ?? null,
  );
  const activeGroup = computed(
    () => groups.value.find((item) => item.id === activeGroupId.value) ?? null,
  );

  watch(
    [courses, groups, schedule, materials, tasks],
    () => {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          courses: courses.value,
          groups: groups.value,
          schedule: schedule.value,
          materials: materials.value,
          tasks: tasks.value,
        } satisfies PersistedState),
      );
    },
    { deep: true },
  );

  function courseById(id: string | null): Course | null {
    return id ? (courses.value.find((course) => course.id === id) ?? null) : null;
  }

  function openCourseDialog(courseId: string | null = null): void {
    courseDialogCourseId.value = courseById(courseId)?.id ?? null;
    courseDialogOpen.value = true;
  }

  function closeCourseDialog(): void {
    courseDialogOpen.value = false;
    courseDialogCourseId.value = null;
  }

  function saveCourse(
    id: string | null,
    fields: CourseFields,
    meetings: CourseSchedule[],
  ): void {
    const existing = courseById(id);
    const courseId = existing?.id ?? `course-${Date.now()}`;
    if (existing) Object.assign(existing, fields);
    else courses.value.push({ id: courseId, ...fields });

    schedule.value = [
      ...schedule.value.filter((block) => block.courseId !== courseId),
      ...meetings.map((block, index) => ({
        ...block,
        id: `schedule-${courseId}-${index}`,
        courseId,
      })),
    ];
    closeCourseDialog();
    showToast(existing ? "课程已更新" : "课程已添加", "success");
  }

  function groupById(id: string | null): StudyGroup | null {
    return id ? (groups.value.find((group) => group.id === id) ?? null) : null;
  }

  function materialById(id: string | null): Material | null {
    return id ? (materials.value.find((material) => material.id === id) ?? null) : null;
  }

  function isOwnMaterial(material: Material): boolean {
    return (material.ownerName ?? CURRENT_USER_NAME) === CURRENT_USER_NAME;
  }

  function personalCategoryKey(material: Material): string {
    if (!isOwnMaterial(material)) return "shared";
    return courseById(material.courseId)?.id ?? "unassigned";
  }

  function materialCourseInfo(material: Material): {
    key: string;
    name: string;
    foreign: boolean;
    owner: string | null;
  } {
    const own = courseById(material.courseId);
    if (own) return { key: own.id, name: own.name, foreign: false, owner: null };
    if (!material.courseId) {
      return {
        key: "unassigned",
        name: OTHER_CATEGORY_LABEL,
        foreign: !isOwnMaterial(material),
        owner: material.ownerName ?? null,
      };
    }
    return {
      key: `foreign:${material.courseName ?? material.courseId}`,
      name: material.courseName ?? FOREIGN_COURSE_FALLBACK,
      foreign: true,
      owner: material.ownerName ?? null,
    };
  }

  function taskById(id: string | null): Task | null {
    return id ? (tasks.value.find((task) => task.id === id) ?? null) : null;
  }

  function isTaskOverdue(task: Task): boolean {
    return (
      task.status !== "completed" &&
      task.dueAt !== null &&
      Date.parse(task.dueAt) < demoTimeMs
    );
  }

  function showToast(message: string, tone: ToastItem["tone"] = "default"): void {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    toasts.value.push({ id, message, tone });
    window.setTimeout(() => {
      toasts.value = toasts.value.filter((toast) => toast.id !== id);
    }, 3400);
  }

  function openMaterial(id: string, options?: { startPersonalTask?: boolean }): void {
    materialToConvertId = options?.startPersonalTask ? id : null;
    returnTaskId.value = detailTaskId.value;
    detailTaskId.value = null;
    detailMaterialId.value = id;
  }

  function consumePersonalTaskConversion(materialId: string): boolean {
    if (materialToConvertId !== materialId) return false;
    materialToConvertId = null;
    return true;
  }

  function openTask(id: string): void {
    materialToConvertId = null;
    returnTaskId.value = null;
    detailMaterialId.value = null;
    detailTaskId.value = id;
  }

  function closeDetails(): void {
    materialToConvertId = null;
    returnTaskId.value = null;
    detailMaterialId.value = null;
    detailTaskId.value = null;
  }

  function openAddMaterial(context: AddMaterialContext = {}): void {
    addMaterialContext.value = context;
    addMaterialOpen.value = true;
  }

  function openEditMaterial(id: string): void {
    if (!materialById(id)) return;
    detailMaterialId.value = null;
    editMaterialId.value = id;
    addMaterialContext.value = {};
    addMaterialOpen.value = true;
  }

  function closeAddMaterial(): void {
    const editId = editMaterialId.value;
    editMaterialId.value = null;
    addMaterialOpen.value = false;
    if (editId) openMaterial(editId);
  }

  function openShare(id: string): void {
    detailMaterialId.value = null;
    shareMaterialId.value = id;
  }

  function closeShare(): void {
    const materialId = shareMaterialId.value;
    shareMaterialId.value = null;
    if (materialId) openMaterial(materialId);
  }

  function addMaterial(input: NewMaterialInput): Material {
    const material: Material = {
      id: input.id ?? `material-${Date.now()}`,
      title: input.title.trim(),
      courseId: input.courseId,
      courseName: courseById(input.courseId)?.name ?? null,
      ownerName: CURRENT_USER_NAME,
      type: input.type,
      preview: {
        kind: input.type === "assignment" ? "assignment" : "note",
        eyebrow:
          input.type === "assignment"
            ? "新作业"
            : input.type === "past_exam"
              ? "往年题"
              : "新资料",
        heading: input.title.trim(),
        lines: [
          input.description.trim() || "稍后补充说明",
          input.attachmentNames[0] ?? "仅文字与链接",
        ],
      },
      description: input.description.trim(),
      tags: input.tags.filter(Boolean),
      createdAt: demoTimestamp,
      attachmentNames: input.attachmentNames,
      sourceUrl: input.sourceUrl,
      shareGroupIds: input.shareGroupIds,
    };
    materials.value.unshift(material);
    closeAddMaterial();
    showToast(`已保存到${MATERIALS_PAGE_LABEL}`, "success");
    return material;
  }

  function updateMaterial(id: string, input: Omit<NewMaterialInput, "id">): void {
    const material = materialById(id);
    if (!material) return;
    material.title = input.title.trim();
    material.courseId = input.courseId;
    material.courseName = courseById(input.courseId)?.name ?? null;
    material.type = input.type;
    material.description = input.description.trim();
    material.sourceUrl = input.sourceUrl;
    material.tags = input.tags.filter(Boolean);
    material.attachmentNames = input.attachmentNames;
    material.shareGroupIds = [...input.shareGroupIds];
    material.preview = {
      ...material.preview,
      heading: input.title.trim(),
      lines: [
        input.description.trim() || "稍后补充说明",
        input.attachmentNames[0] ?? "仅文字与链接",
      ],
    };
    showToast("资料已更新", "success");
  }

  function toggleTask(id: string, completionMessage = "已标记为完成"): void {
    const task = taskById(id);
    if (!task) return;
    if (task.status === "completed") {
      task.status = task.previousStatus ?? "not_started";
    } else {
      task.previousStatus = task.status;
      task.status = "completed";
    }
    showToast(
      task.status === "completed" ? completionMessage : "已恢复为未完成",
      "success",
    );
  }

  function setTaskStatus(id: string, status: TaskStatus): void {
    const task = taskById(id);
    if (!task) return;
    if (status === "completed" && task.status !== "completed") {
      task.previousStatus = task.status;
    }
    task.status = status;
    showToast("任务进度已更新", "success");
  }

  function createTask(input: NewTaskInput): Task {
    const task: Task = {
      id: `task-${Date.now()}`,
      title: input.title.trim(),
      courseId: input.courseId,
      groupId: input.groupId,
      dueAt: input.dueAt,
      status: "not_started",
      sourceMaterialId: input.sourceMaterialId ?? null,
      assignee: input.assignee ?? "陈同学",
      description: input.description?.trim() ?? "",
    };
    tasks.value.unshift(task);
    showToast(input.groupId ? "小组任务已创建" : "待办已创建", "success");
    return task;
  }

  function personalTaskForMaterial(materialId: string): Task | undefined {
    return tasks.value.find(
      (task) => task.sourceMaterialId === materialId && task.groupId === null,
    );
  }

  function convertMaterialToTask(
    materialId: string,
    input: TaskDetailsInput,
    groupId: string | null = null,
  ): void {
    const material = materialById(materialId);
    if (
      !material ||
      (groupId && (!material.shareGroupIds.includes(groupId) || !groupById(groupId)))
    ) {
      showToast("资料未分享给该小组", "error");
      return;
    }
    const existing = tasks.value.find(
      (task) => task.sourceMaterialId === materialId && task.groupId === groupId,
    );
    if (existing) {
      openTask(existing.id);
      showToast(groupId ? "这条资料已经设为该小组的待办" : "这条资料已经设为个人待办");
      return;
    }
    const task = createTask({
      ...input,
      groupId,
      sourceMaterialId: materialId,
    });
    openTask(task.id);
  }

  function updateTask(id: string, input: TaskDetailsInput): void {
    const task = taskById(id);
    if (!task) return;
    task.title = input.title.trim();
    task.courseId = input.courseId;
    task.dueAt = input.dueAt;
    task.description = input.description?.trim() ?? "";
    task.assignee = input.assignee ?? task.assignee;
    showToast("待办已更新", "success");
  }

  function updateShares(materialId: string, groupIds: string[]): void {
    const material = materialById(materialId);
    if (!material) return;
    material.shareGroupIds = [...groupIds];
    closeShare();
    showToast(groupIds.length ? "可见范围已更新" : "资料已恢复为仅自己可见", "success");
  }

  function createGroup(name: string): void {
    const cleanName = name.trim();
    if (!cleanName) return;
    const group: StudyGroup = {
      id: `group-${Date.now()}`,
      name: cleanName,
      memberCount: 1,
      members: ["陈同学"],
    };
    groups.value.push(group);
    activeGroupId.value = group.id;
    groupDialogOpen.value = false;
    showToast("小组已创建", "success");
  }

  function moveWeek(offset: number): void {
    weekStart.value = addDays(weekStart.value, offset * 7);
    calendarDate.value =
      weekStart.value === demoWeekStart ? demoToday : weekStart.value;
  }

  function goToToday(): void {
    weekStart.value = demoWeekStart;
    calendarDate.value = demoToday;
  }

  async function resetDemo(): Promise<void> {
    localStorage.removeItem(STORAGE_KEY);
    courses.value = cloneSeed(seedCourses);
    groups.value = cloneSeed(seedGroups);
    schedule.value = cloneSeed(seedSchedule);
    materials.value = cloneSeed(seedMaterials);
    goToToday();
    tasks.value = newDemoTasks(demoToday);
    activeGroupId.value = groups.value[0]?.id ?? "";
    try {
      await Promise.all([clearTaskComments(), clearMaterialCovers()]);
      showToast("演示数据已恢复", "success");
    } catch {
      showToast("演示数据已恢复，但本地评论或封面未能清除", "error");
    }
  }

  return {
    demoNow: demoTimestamp.slice(0, 16),
    courses,
    groups,
    schedule,
    materials,
    personalMaterials,
    tasks,
    weekStart,
    today: demoToday,
    calendarDate,
    activeGroupId,
    activeGroup,
    detailMaterialId,
    detailMaterial,
    detailTaskId,
    returnTaskId,
    detailTask,
    shareMaterialId,
    shareMaterial,
    addMaterialOpen,
    editMaterialId,
    courseDialogOpen,
    courseDialogCourseId,
    openCourseDialog,
    closeCourseDialog,
    addMaterialContext,
    groupDialogOpen,
    toasts,
    courseById,
    saveCourse,
    groupById,
    materialById,
    isOwnMaterial,
    personalCategoryKey,
    materialCourseInfo,
    taskById,
    isTaskOverdue,
    showToast,
    openMaterial,
    consumePersonalTaskConversion,
    openTask,
    closeDetails,
    openAddMaterial,
    openEditMaterial,
    closeAddMaterial,
    openShare,
    closeShare,
    addMaterial,
    updateMaterial,
    toggleTask,
    setTaskStatus,
    createTask,
    personalTaskForMaterial,
    convertMaterialToTask,
    updateTask,
    updateShares,
    createGroup,
    moveWeek,
    goToToday,
    resetDemo,
  };
});
