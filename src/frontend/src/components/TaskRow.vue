<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "./AppIcon.vue";
import type { Task } from "../types/domain";
import { usePrototypeStore } from "../stores/prototype";
import { formatTaskDue } from "../utils/date";

const props = defineProps<{
  task: Task;
}>();

const store = usePrototypeStore();
const course = computed(() => store.courseById(props.task.courseId));
const group = computed(() => store.groupById(props.task.groupId));
</script>

<template>
  <article
    class="task-row"
    :class="{ 'task-row--completed': task.status === 'completed' }"
  >
    <button
      class="task-checkbox"
      :class="{ 'task-checkbox--checked': task.status === 'completed' }"
      :aria-label="task.status === 'completed' ? '恢复为未完成' : '标记为完成'"
      :aria-pressed="task.status === 'completed'"
      @click="store.toggleTask(task.id)"
    >
      <AppIcon
        v-if="task.status === 'completed'"
        name="check"
        :size="14"
        :stroke-width="2.4"
      />
    </button>
    <button class="task-row__content" @click="store.openTask(task.id)">
      <strong>{{ task.title }}</strong>
      <span>
        {{ course?.name ?? "待归类" }} · {{ group?.name ?? "个人" }}
        <template v-if="task.status === 'in_progress'"> · 进行中</template>
      </span>
    </button>
    <button class="task-row__due" @click="store.openTask(task.id)">
      <AppIcon v-if="task.dueAt" name="clock" :size="14" />
      {{ formatTaskDue(task.dueAt) }}
      <AppIcon name="chevron-right" :size="15" />
    </button>
  </article>
</template>
