import { computed, ref, watch } from "vue";
import { defineStore } from "pinia";
import {
  prototypeToday,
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
import { addDays } from "../utils/date";

const STORAGE_KEY = "lattenote-prototype-v1";

interface PersistedState {
  courses: Course[];
  groups: StudyGroup[];
  schedule: ScheduleBlock[];
  materials: Material[];
  tasks: Task[];
}

interface NewMaterialInput {
  title: string;
  courseId: string | null;
  weekNumber: number | null;
  type: MaterialType;
  description: string;
  sourceUrl: string | null;
  tags: string[];
  attachmentNames: string[];
  shareGroupIds: string[];
}

interface NewTaskInput {
  title: string;
  courseId: string | null;
  groupId: string | null;
  dueAt: string | null;
  sourceMaterialId?: string | null;
  assignee?: string;
}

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

export const usePrototypeStore = defineStore("prototype", () => {
  const saved = loadState();
  const courses = ref<Course[]>(saved?.courses ?? cloneSeed(seedCourses));
  const groups = ref<StudyGroup[]>(saved?.groups ?? cloneSeed(seedGroups));
  const schedule = ref<ScheduleBlock[]>(saved?.schedule ?? cloneSeed(seedSchedule));
  const materials = ref<Material[]>(saved?.materials ?? cloneSeed(seedMaterials));
  const tasks = ref<Task[]>(saved?.tasks ?? cloneSeed(seedTasks));
  const weekStart = ref("2026-11-02");
  const activeGroupId = ref(groups.value[0]?.id ?? "");
  const detailMaterialId = ref<string | null>(null);
  const detailTaskId = ref<string | null>(null);
  const addMaterialOpen = ref(false);
  const shareMaterialId = ref<string | null>(null);
  const groupDialogOpen = ref(false);
  const toasts = ref<ToastItem[]>([]);

  const detailMaterial = computed(
    () => materials.value.find((item) => item.id === detailMaterialId.value) ?? null,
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

  function groupById(id: string | null): StudyGroup | null {
    return id ? (groups.value.find((group) => group.id === id) ?? null) : null;
  }

  function materialById(id: string | null): Material | null {
    return id ? (materials.value.find((material) => material.id === id) ?? null) : null;
  }

  function taskById(id: string | null): Task | null {
    return id ? (tasks.value.find((task) => task.id === id) ?? null) : null;
  }

  function showToast(message: string, tone: ToastItem["tone"] = "default"): void {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    toasts.value.push({ id, message, tone });
    window.setTimeout(() => {
      toasts.value = toasts.value.filter((toast) => toast.id !== id);
    }, 3400);
  }

  function openMaterial(id: string): void {
    detailTaskId.value = null;
    detailMaterialId.value = id;
  }

  function openTask(id: string): void {
    detailMaterialId.value = null;
    detailTaskId.value = id;
  }

  function closeDetails(): void {
    detailMaterialId.value = null;
    detailTaskId.value = null;
  }

  function openAddMaterial(): void {
    addMaterialOpen.value = true;
  }

  function closeAddMaterial(): void {
    addMaterialOpen.value = false;
  }

  function openShare(id: string): void {
    detailMaterialId.value = null;
    shareMaterialId.value = id;
  }

  function closeShare(): void {
    shareMaterialId.value = null;
  }

  function addMaterial(input: NewMaterialInput): Material {
    const material: Material = {
      id: `material-${Date.now()}`,
      title: input.title.trim(),
      courseId: input.courseId,
      weekNumber: input.weekNumber,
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
      createdAt: prototypeToday,
      attachmentNames: input.attachmentNames,
      sourceUrl: input.sourceUrl,
      shareGroupIds: input.shareGroupIds,
    };
    materials.value.unshift(material);
    closeAddMaterial();
    showToast("资料已保存到课程资料", "success");
    return material;
  }

  function toggleTask(id: string): void {
    const task = taskById(id);
    if (!task) return;
    task.status = task.status === "completed" ? "not_started" : "completed";
    showToast(
      task.status === "completed" ? "已标记为完成" : "已恢复为未完成",
      "success",
    );
  }

  function setTaskStatus(id: string, status: TaskStatus): void {
    const task = taskById(id);
    if (!task) return;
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
    };
    tasks.value.unshift(task);
    showToast(input.groupId ? "小组任务已创建" : "待办已创建", "success");
    return task;
  }

  function convertMaterialToTask(material: Material): Task {
    const existing = tasks.value.find(
      (task) => task.sourceMaterialId === material.id && task.groupId === null,
    );
    if (existing) {
      openTask(existing.id);
      showToast("这条资料已经转为个人待办");
      return existing;
    }
    const task = createTask({
      title: material.title,
      courseId: material.courseId,
      groupId: null,
      dueAt: material.type === "assignment" ? "2026-11-03T18:00:00+08:00" : null,
      sourceMaterialId: material.id,
    });
    detailMaterialId.value = null;
    openTask(task.id);
    return task;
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
  }

  function goToToday(): void {
    weekStart.value = "2026-11-02";
  }

  function resetDemo(): void {
    localStorage.removeItem(STORAGE_KEY);
    courses.value = cloneSeed(seedCourses);
    groups.value = cloneSeed(seedGroups);
    schedule.value = cloneSeed(seedSchedule);
    materials.value = cloneSeed(seedMaterials);
    tasks.value = cloneSeed(seedTasks);
    weekStart.value = "2026-11-02";
    activeGroupId.value = groups.value[0]?.id ?? "";
    showToast("演示数据已恢复", "success");
  }

  return {
    prototypeToday,
    courses,
    groups,
    schedule,
    materials,
    tasks,
    weekStart,
    activeGroupId,
    activeGroup,
    detailMaterialId,
    detailMaterial,
    detailTaskId,
    detailTask,
    shareMaterialId,
    shareMaterial,
    addMaterialOpen,
    groupDialogOpen,
    toasts,
    courseById,
    groupById,
    materialById,
    taskById,
    showToast,
    openMaterial,
    openTask,
    closeDetails,
    openAddMaterial,
    closeAddMaterial,
    openShare,
    closeShare,
    addMaterial,
    toggleTask,
    setTaskStatus,
    createTask,
    convertMaterialToTask,
    updateShares,
    createGroup,
    moveWeek,
    goToToday,
    resetDemo,
  };
});
