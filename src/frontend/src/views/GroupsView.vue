<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import AppIcon from "../components/AppIcon.vue";
import MaterialCard from "../components/MaterialCard.vue";
import TaskRow from "../components/TaskRow.vue";
import { usePrototypeStore } from "../stores/prototype";
import { ALL_FILTER_LABEL, UNASSIGNED_COURSE_LABEL } from "../types/domain";

const store = usePrototypeStore();
const route = useRoute();
const tab = ref<"materials" | "tasks">("materials");
const showTaskComposer = ref(false);
const taskTitle = ref("");
const taskDueDate = ref("");
const taskDueTime = ref("");
const taskDescription = ref("");
const taskError = ref("");
const deadlineError = ref("");
const selectedCourseKey = ref<string | null>(null);
const taskTitleInput = ref<HTMLInputElement | null>(null);
const taskCourseId = ref<string | null>(null);
const taskAssignee = ref("陈同学");

watch(
  () => route.params.groupId,
  (groupId) => {
    if (typeof groupId === "string" && store.groupById(groupId)) {
      store.activeGroupId = groupId;
    }
    selectedCourseKey.value = null;
  },
  { immediate: true },
);

const group = computed(() => store.activeGroup);
const sharedMaterials = computed(() =>
  group.value
    ? store.materials.filter((material) =>
        material.shareGroupIds.includes(group.value!.id),
      )
    : [],
);
const courseOptions = computed(() => {
  const options = new Map<string, string>();
  for (const material of sharedMaterials.value) {
    const info = store.materialCourseInfo(material);
    if (!options.has(info.key)) options.set(info.key, info.name);
  }
  return [...options.entries()]
    .map(([key, name]) => ({ key, name }))
    .sort((a, b) => Number(a.key === "unassigned") - Number(b.key === "unassigned"));
});
const visibleMaterials = computed(() =>
  selectedCourseKey.value
    ? sharedMaterials.value.filter(
        (material) =>
          store.materialCourseInfo(material).key === selectedCourseKey.value,
      )
    : sharedMaterials.value,
);
const groupTasks = computed(() =>
  group.value ? store.tasks.filter((task) => task.groupId === group.value!.id) : [],
);
const openTasks = computed(() =>
  groupTasks.value.filter((task) => task.status !== "completed"),
);

function createGroupTask(): void {
  if (!group.value) return;
  if (!taskTitle.value.trim()) {
    taskError.value = "请输入待办标题";
    taskTitleInput.value?.focus();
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
    groupId: group.value.id,
    dueAt: taskDueDate.value
      ? `${taskDueDate.value}T${taskDueTime.value}:00+08:00`
      : null,
    assignee: taskAssignee.value,
  });
  taskTitle.value = "";
  taskCourseId.value = null;
  taskDueDate.value = "";
  taskDueTime.value = "";
  taskDescription.value = "";
  taskError.value = "";
  deadlineError.value = "";
  showTaskComposer.value = false;
}
</script>

<template>
  <section v-if="group" class="page groups-page">
    <header class="group-hero">
      <div class="group-hero__identity">
        <span class="group-hero__mark"><AppIcon name="users" :size="24" /></span>
        <div>
          <p class="eyebrow">我的小组</p>
          <h1>{{ group.name }}</h1>
          <p>{{ group.memberCount }} 位成员</p>
        </div>
      </div>
      <div class="member-stack" :aria-label="`${group.memberCount} 位成员`">
        <span v-for="member in group.members.slice(0, 3)" :key="member">
          {{ member.slice(0, 1) }}
        </span>
        <small v-if="group.memberCount > 3">+{{ group.memberCount - 3 }}</small>
      </div>
    </header>

    <div class="group-tabs">
      <button :class="{ 'is-active': tab === 'materials' }" @click="tab = 'materials'">
        共享资料库
        <span>{{ sharedMaterials.length }}</span>
      </button>
      <button :class="{ 'is-active': tab === 'tasks' }" @click="tab = 'tasks'">
        小组待办
        <span>{{ openTasks.length }}</span>
      </button>
    </div>

    <template v-if="tab === 'materials'">
      <div class="group-section-heading">
        <div>
          <h2>共享资料</h2>
        </div>
        <button
          class="secondary-button"
          @click="store.openAddMaterial({ groupId: group.id })"
        >
          <AppIcon name="plus" :size="16" />
          添加并分享
        </button>
      </div>
      <div
        v-if="courseOptions.length > 1"
        class="filter-row group-course-filter"
        aria-label="小组课程筛选"
      >
        <button
          class="filter-pill"
          :class="{ 'is-active': selectedCourseKey === null }"
          @click="selectedCourseKey = null"
        >
          {{ ALL_FILTER_LABEL }}
        </button>
        <button
          v-for="option in courseOptions"
          :key="option.key"
          class="filter-pill"
          :class="{ 'is-active': selectedCourseKey === option.key }"
          @click="selectedCourseKey = option.key"
        >
          {{ option.name }}
        </button>
      </div>
      <div v-if="visibleMaterials.length" class="material-grid material-grid--group">
        <MaterialCard
          v-for="material in visibleMaterials"
          :key="material.id"
          :material="material"
          context="group"
        />
      </div>
      <div v-else-if="sharedMaterials.length" class="empty-state">
        <span class="empty-state__icon"><AppIcon name="search" :size="30" /></span>
        <h2>没有匹配的资料</h2>
        <p>换一个课程，或清除筛选后重新查找。</p>
        <button class="secondary-button" @click="selectedCourseKey = null">
          清除筛选
        </button>
      </div>
      <div v-else class="empty-state empty-state--large">
        <span class="empty-state__icon"><AppIcon name="library" :size="30" /></span>
        <h2>还没有共享资料</h2>
        <p>添加资料时选择这个小组，或在资料详情中调整分享范围。</p>
        <button
          class="primary-button"
          @click="store.openAddMaterial({ groupId: group.id })"
        >
          添加资料
        </button>
      </div>
    </template>

    <template v-else>
      <div class="group-section-heading">
        <div>
          <h2>小组待办</h2>
          <p>负责人退出后任务仍保留，并回到待分派状态。</p>
        </div>
        <button class="primary-button" @click="showTaskComposer = !showTaskComposer">
          <AppIcon name="plus" :size="16" />
          新建小组待办
        </button>
      </div>

      <form
        v-if="showTaskComposer"
        class="quick-task-form group-task-composer"
        @submit.prevent="createGroupTask"
      >
        <label>
          <span>待办标题</span>
          <input
            ref="taskTitleInput"
            v-model="taskTitle"
            autofocus
            placeholder="例如：完成可用性测试脚本"
          />
          <small v-if="taskError" class="field-error" role="alert">{{
            taskError
          }}</small>
        </label>
        <label>
          <span>负责人</span>
          <select v-model="taskAssignee">
            <option v-for="member in group.members" :key="member" :value="member">
              {{ member }}
            </option>
          </select>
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
        <label class="group-task-composer__deadline">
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

      <div v-if="groupTasks.length" class="task-list group-task-list">
        <TaskRow v-for="task in groupTasks" :key="task.id" :task="task" />
      </div>
      <div v-else class="empty-state empty-state--large">
        <span class="empty-state__icon"
          ><AppIcon name="check-square" :size="30"
        /></span>
        <h2>还没有小组待办</h2>
        <p>从共享资料创建任务，或直接写下一个下一步。</p>
        <button class="primary-button" @click="showTaskComposer = true">
          新建待办
        </button>
      </div>
    </template>
  </section>
</template>
