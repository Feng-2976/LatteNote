<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import AppIcon from "../components/AppIcon.vue";
import TaskRow from "../components/TaskRow.vue";
import { usePrototypeStore } from "../stores/prototype";
import {
  ALL_FILTER_LABEL,
  CURRENT_USER_NAME,
  EMPTY_TASKS_LABEL,
  UNASSIGNED_COURSE_LABEL,
} from "../types/domain";

const store = usePrototypeStore();
const scope = ref<"all" | "personal" | "group">("all");
const courseFilter = ref<string | null>(null);
const groupFilter = ref<string | null>(null);
const myGroups = computed(() =>
  store.groups.filter((group) => group.members.includes(CURRENT_USER_NAME)),
);
const showCompleted = ref(false);
const completedToggle = ref<HTMLButtonElement | null>(null);
const completionMessage = computed(() =>
  showCompleted.value ? "已移入下方「已完成」" : "已移入「已完成」，展开即可查看",
);
const completionPreviews = new Set<HTMLElement>();
const showComposer = ref(false);
const taskTitle = ref("");
const taskCourseId = ref<string | null>(null);
const taskDueDate = ref("");
const taskDueTime = ref("");
const taskDescription = ref("");
const taskError = ref("");
const deadlineError = ref("");
const titleInput = ref<HTMLInputElement | null>(null);

const filteredTasks = computed(() =>
  store.tasks.filter((task) => {
    if (scope.value === "personal" && task.groupId) return false;
    if (scope.value === "group" && !task.groupId) return false;
    if (
      scope.value === "personal" &&
      courseFilter.value &&
      task.courseId !== courseFilter.value
    )
      return false;
    if (
      scope.value === "group" &&
      groupFilter.value &&
      task.groupId !== groupFilter.value
    )
      return false;
    return true;
  }),
);
const openCourseCount = (courseId: string): number =>
  store.tasks.filter(
    (task) =>
      !task.groupId && task.courseId === courseId && task.status !== "completed",
  ).length;
const openGroupCount = (groupId: string): number =>
  store.tasks.filter((task) => task.groupId === groupId && task.status !== "completed")
    .length;

const withDue = computed(() =>
  filteredTasks.value
    .filter((task) => task.status !== "completed" && task.dueAt)
    .sort((left, right) => (left.dueAt ?? "").localeCompare(right.dueAt ?? "")),
);
const withoutDue = computed(() =>
  filteredTasks.value.filter((task) => task.status !== "completed" && !task.dueAt),
);
const completed = computed(() =>
  filteredTasks.value.filter((task) => task.status === "completed"),
);

async function showCompletion(row: HTMLElement, fromKeyboard: boolean): Promise<void> {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = row.getBoundingClientRect();
  const preview = reduceMotion ? null : (row.cloneNode(true) as HTMLElement);
  await nextTick();

  const heading = completedToggle.value;
  if (!heading) return;
  if (fromKeyboard) heading.focus({ preventScroll: true });
  if (!preview) return;

  const destination = heading.getBoundingClientRect();
  const visible = destination.bottom > 0 && destination.top < window.innerHeight;
  const y = visible
    ? destination.top + (destination.height - start.height) / 2 - start.top
    : 24;
  preview.classList.add("task-row--completion-preview");
  preview.inert = true;
  preview.setAttribute("aria-hidden", "true");
  Object.assign(preview.style, {
    left: `${start.left}px`,
    top: `${start.top}px`,
    width: `${start.width}px`,
    height: `${start.height}px`,
  });
  document.body.append(preview);
  completionPreviews.add(preview);

  const flight = preview.animate(
    [
      { opacity: 1, transform: "translateY(0) scaleY(1)" },
      {
        opacity: 0.9,
        transform: `translateY(${y * 0.82}px) scaleY(.94)`,
        offset: 0.7,
      },
      {
        opacity: 0,
        transform: `translateY(${y}px) scaleY(${visible ? 0.78 : 0.98})`,
      },
    ],
    { duration: 460, easing: "cubic-bezier(.22, .75, .3, 1)" },
  );
  try {
    await flight.finished;
    if (visible && heading.isConnected) {
      heading.animate(
        [
          { backgroundColor: "var(--success-soft)" },
          { backgroundColor: "var(--success-soft)", offset: 0.6 },
          { backgroundColor: "transparent" },
        ],
        { duration: 1400, easing: "ease-out" },
      );
    }
  } catch {
    // The animation can be interrupted when leaving the page.
  } finally {
    preview.remove();
    completionPreviews.delete(preview);
  }
}

onBeforeUnmount(() => {
  for (const preview of completionPreviews) preview.remove();
  completionPreviews.clear();
});

function createQuickTask(): void {
  if (!taskTitle.value.trim()) {
    taskError.value = "请输入待办标题";
    titleInput.value?.focus();
    return;
  }
  taskError.value = "";
  if (Boolean(taskDueDate.value) !== Boolean(taskDueTime.value)) {
    deadlineError.value = "请同时填写截止日期和时间，或将两项留空。";
    return;
  }
  deadlineError.value = "";
  store.createTask({
    title: taskTitle.value,
    description: taskDescription.value,
    courseId: taskCourseId.value,
    groupId: null,
    dueAt: taskDueDate.value
      ? `${taskDueDate.value}T${taskDueTime.value}:00+08:00`
      : null,
  });
  taskTitle.value = "";
  taskDueDate.value = "";
  taskDueTime.value = "";
  taskCourseId.value = null;
  taskDescription.value = "";
  showComposer.value = false;
}
</script>

<template>
  <section class="page tasks-page">
    <header class="page-header page-header--with-action">
      <div>
        <p class="eyebrow">按截止时间排列</p>
        <h1>待办</h1>
      </div>
      <button
        class="primary-button page-header__action"
        @click="showComposer = !showComposer"
      >
        <AppIcon name="plus" :size="17" />
        新建待办
      </button>
    </header>

    <form v-if="showComposer" class="quick-task-form" @submit.prevent="createQuickTask">
      <label>
        <span>待办标题</span>
        <input
          ref="titleInput"
          v-model="taskTitle"
          autofocus
          placeholder="下一步要做什么？"
        />
        <small v-if="taskError" class="field-error" role="alert">{{ taskError }}</small>
      </label>
      <label>
        <span>课程</span>
        <select v-model="taskCourseId">
          <option :value="null">{{ UNASSIGNED_COURSE_LABEL }}</option>
          <option v-for="course in store.courses" :key="course.id" :value="course.id">
            {{ course.name }}
          </option>
        </select>
      </label>
      <label>
        <span>截止时间（选填）</span>
        <div class="date-time-pair">
          <input v-model="taskDueDate" type="date" />
          <input v-model="taskDueTime" type="time" />
        </div>
        <small v-if="deadlineError" class="field-error" role="alert">{{
          deadlineError
        }}</small>
      </label>
      <label class="task-description-field">
        <span>补充说明（选填）</span>
        <textarea v-model="taskDescription" rows="2" />
      </label>
      <button type="submit" class="primary-button">创建待办</button>
    </form>

    <div class="task-layout">
      <div class="task-main">
        <div class="subtoolbar">
          <div class="segmented-control">
            <button :class="{ 'is-active': scope === 'all' }" @click="scope = 'all'">
              全部
            </button>
            <button
              :class="{ 'is-active': scope === 'personal' }"
              @click="scope = 'personal'"
            >
              个人
            </button>
            <button
              :class="{ 'is-active': scope === 'group' }"
              @click="scope = 'group'"
            >
              小组
            </button>
          </div>
          <span>{{ withDue.length + withoutDue.length }} 项待完成</span>
        </div>

        <div
          v-if="scope !== 'all'"
          class="mobile-course-filters"
          :aria-label="scope === 'personal' ? '按课程筛选' : '按小组筛选'"
        >
          <template v-if="scope === 'personal'">
            <button
              class="filter-pill"
              :class="{ 'is-active': courseFilter === null }"
              :aria-pressed="courseFilter === null"
              @click="courseFilter = null"
            >
              {{ ALL_FILTER_LABEL }}
            </button>
            <button
              v-for="course in store.courses"
              :key="course.id"
              class="filter-pill"
              :class="{ 'is-active': courseFilter === course.id }"
              :aria-pressed="courseFilter === course.id"
              @click="courseFilter = course.id"
            >
              {{ course.shortName || course.name }}
            </button>
          </template>
          <template v-else>
            <button
              class="filter-pill"
              :class="{ 'is-active': groupFilter === null }"
              :aria-pressed="groupFilter === null"
              @click="groupFilter = null"
            >
              {{ ALL_FILTER_LABEL }}
            </button>
            <button
              v-for="group in myGroups"
              :key="group.id"
              class="filter-pill"
              :class="{ 'is-active': groupFilter === group.id }"
              :aria-pressed="groupFilter === group.id"
              @click="groupFilter = group.id"
            >
              {{ group.name }}
            </button>
          </template>
        </div>

        <section v-if="withDue.length" class="task-section">
          <div class="section-heading">
            <h2>有截止时间</h2>
            <span>{{ withDue.length }}</span>
          </div>
          <div class="task-list">
            <TaskRow
              v-for="task in withDue"
              :key="task.id"
              :task="task"
              :completion-message="completionMessage"
              @completing="showCompletion"
            />
          </div>
        </section>

        <section v-if="withoutDue.length" class="task-section">
          <div class="section-heading">
            <h2>无截止时间</h2>
            <span>{{ withoutDue.length }}</span>
          </div>
          <div class="task-list">
            <TaskRow
              v-for="task in withoutDue"
              :key="task.id"
              :task="task"
              :completion-message="completionMessage"
              @completing="showCompletion"
            />
          </div>
        </section>

        <div
          v-if="!withDue.length && !withoutDue.length"
          class="empty-state empty-state--compact"
        >
          <strong>{{ EMPTY_TASKS_LABEL }}</strong>
        </div>

        <button
          ref="completedToggle"
          class="completed-toggle"
          :aria-expanded="showCompleted"
          aria-controls="completed-task-list"
          @click="showCompleted = !showCompleted"
        >
          <AppIcon
            :name="showCompleted ? 'chevron-down' : 'chevron-right'"
            :size="16"
          />
          已完成
          <span>{{ completed.length }}</span>
        </button>
        <div
          v-show="showCompleted && completed.length"
          id="completed-task-list"
          class="task-list"
        >
          <TaskRow v-for="task in completed" :key="task.id" :task="task" />
        </div>
      </div>

      <aside class="course-filter-panel">
        <template v-if="scope === 'personal'">
          <p class="section-label">按课程</p>
          <button
            class="filter-pill filter-pill--wide"
            :class="{ 'is-active': courseFilter === null }"
            @click="courseFilter = null"
          >
            {{ ALL_FILTER_LABEL }}
          </button>
          <button
            v-for="course in store.courses"
            :key="course.id"
            class="filter-pill filter-pill--wide"
            :class="{ 'is-active': courseFilter === course.id }"
            @click="courseFilter = course.id"
          >
            <span>{{ course.shortName || course.name }}</span>
            <small>{{ openCourseCount(course.id) }}</small>
          </button>
        </template>
        <template v-else-if="scope === 'group'">
          <p class="section-label">按小组</p>
          <button
            class="filter-pill filter-pill--wide"
            :class="{ 'is-active': groupFilter === null }"
            @click="groupFilter = null"
          >
            {{ ALL_FILTER_LABEL }}
          </button>
          <button
            v-for="group in myGroups"
            :key="group.id"
            class="filter-pill filter-pill--wide"
            :class="{ 'is-active': groupFilter === group.id }"
            @click="groupFilter = group.id"
          >
            <span>{{ group.name }}</span>
            <small>{{ openGroupCount(group.id) }}</small>
          </button>
        </template>
        <div class="inline-note">
          点击任务行查看详情；点击左侧复选框即可完成或恢复。
        </div>
      </aside>
    </div>
  </section>
</template>
