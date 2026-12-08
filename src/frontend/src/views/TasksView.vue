<script setup lang="ts">
import { computed, ref } from "vue";
import AppIcon from "../components/AppIcon.vue";
import TaskRow from "../components/TaskRow.vue";
import { usePrototypeStore } from "../stores/prototype";

const store = usePrototypeStore();
const scope = ref<"all" | "personal" | "group">("all");
const courseFilter = ref<string | null>(null);
const showCompleted = ref(false);
const showComposer = ref(false);
const taskTitle = ref("");
const taskCourseId = ref<string | null>("course-hci");
const taskDueDate = ref("2026-11-07");
const taskDueTime = ref("18:00");

const filteredTasks = computed(() =>
  store.tasks.filter((task) => {
    if (scope.value === "personal" && task.groupId) return false;
    if (scope.value === "group" && !task.groupId) return false;
    if (courseFilter.value && task.courseId !== courseFilter.value) return false;
    return true;
  }),
);

const upcoming = computed(() =>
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

function createQuickTask(): void {
  if (!taskTitle.value.trim()) {
    store.showToast("请输入待办标题", "error");
    return;
  }
  store.createTask({
    title: taskTitle.value,
    courseId: taskCourseId.value,
    groupId: null,
    dueAt: taskDueDate.value
      ? `${taskDueDate.value}T${taskDueTime.value}:00+08:00`
      : null,
  });
  taskTitle.value = "";
  showComposer.value = false;
}
</script>

<template>
  <section class="page tasks-page">
    <header class="page-header page-header--with-action">
      <div>
        <p class="eyebrow">按截止时间排列</p>
        <h1>待办</h1>
        <p class="page-subtitle">个人待办与小组任务统一查看，完成状态可以随时恢复。</p>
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
        <input v-model="taskTitle" autofocus placeholder="下一步要做什么？" />
      </label>
      <label>
        <span>课程</span>
        <select v-model="taskCourseId">
          <option :value="null">未归课程</option>
          <option v-for="course in store.courses" :key="course.id" :value="course.id">
            {{ course.name }}
          </option>
        </select>
      </label>
      <label>
        <span>截止</span>
        <div class="date-time-pair">
          <input v-model="taskDueDate" type="date" />
          <input v-model="taskDueTime" type="time" />
        </div>
      </label>
      <button type="submit" class="primary-button">添加</button>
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
              团队
            </button>
          </div>
          <span>{{ upcoming.length + withoutDue.length }} 项待完成</span>
        </div>

        <section class="task-section">
          <div class="section-heading">
            <h2>即将截止</h2>
            <span>{{ upcoming.length }}</span>
          </div>
          <div v-if="upcoming.length" class="task-list">
            <TaskRow v-for="task in upcoming" :key="task.id" :task="task" />
          </div>
          <div v-else class="empty-state empty-state--compact">
            <strong>当前筛选下没有即将截止的待办</strong>
            <p>可以切换筛选或新建一项。</p>
          </div>
        </section>

        <section v-if="withoutDue.length" class="task-section">
          <div class="section-heading">
            <h2>无截止时间</h2>
            <span>{{ withoutDue.length }}</span>
          </div>
          <div class="task-list">
            <TaskRow v-for="task in withoutDue" :key="task.id" :task="task" />
          </div>
        </section>

        <button class="completed-toggle" @click="showCompleted = !showCompleted">
          <AppIcon
            :name="showCompleted ? 'chevron-down' : 'chevron-right'"
            :size="16"
          />
          已完成
          <span>{{ completed.length }}</span>
        </button>
        <div v-if="showCompleted && completed.length" class="task-list">
          <TaskRow v-for="task in completed" :key="task.id" :task="task" />
        </div>
      </div>

      <aside class="course-filter-panel">
        <p class="section-label">按课程</p>
        <button
          class="filter-pill filter-pill--wide"
          :class="{ 'is-active': courseFilter === null }"
          @click="courseFilter = null"
        >
          全部
        </button>
        <button
          v-for="course in store.courses"
          :key="course.id"
          class="filter-pill filter-pill--wide"
          :class="{ 'is-active': courseFilter === course.id }"
          @click="courseFilter = course.id"
        >
          <span>{{ course.shortName }}</span>
          <small>{{
            store.tasks.filter(
              (task) => task.courseId === course.id && task.status !== "completed",
            ).length
          }}</small>
        </button>
        <div class="inline-note">
          点击任务行查看详情；点击左侧复选框即可完成或恢复。
        </div>
      </aside>
    </div>
  </section>
</template>
