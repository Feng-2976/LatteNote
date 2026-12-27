<script setup lang="ts">
import { computed, ref } from "vue";
import AppIcon from "./AppIcon.vue";
import type { Task } from "../types/domain";
import { TASK_STATUS_LABELS } from "../types/domain";
import { usePrototypeStore } from "../stores/prototype";
import { formatTaskDue } from "../utils/date";

const props = defineProps<{
  task: Task;
  completionMessage?: string;
}>();

const emit = defineEmits<{ completing: [row: HTMLElement, fromKeyboard: boolean] }>();
const row = ref<HTMLElement | null>(null);
const store = usePrototypeStore();
const course = computed(() => store.courseById(props.task.courseId));
const group = computed(() => store.groupById(props.task.groupId));
const contextLabel = computed(() =>
  group.value ? group.value.name : (course.value?.name ?? "待归类"),
);

function toggle(event: MouseEvent): void {
  const completing = props.task.status !== "completed";
  store.toggleTask(props.task.id, props.completionMessage);
  if (completing && row.value) {
    emit("completing", row.value, event.detail === 0);
  }
}
</script>

<template>
  <article
    ref="row"
    class="task-row"
    :class="{ 'task-row--completed': task.status === 'completed' }"
  >
    <button
      class="task-checkbox"
      :class="{ 'task-checkbox--checked': task.status === 'completed' }"
      :aria-label="task.status === 'completed' ? '恢复为未完成' : '标记为完成'"
      :aria-pressed="task.status === 'completed'"
      @click="toggle"
    >
      <AppIcon
        v-if="task.status === 'completed'"
        name="check"
        :size="14"
        :stroke-width="2.4"
      />
    </button>
    <button class="task-row__open" @click="store.openTask(task.id)">
      <span class="task-row__content">
        <strong>{{ task.title }}</strong>
        <span>
          {{ contextLabel }}
          <template v-if="task.status === 'in_progress'">
            · {{ TASK_STATUS_LABELS.in_progress }}</template
          >
          <template v-if="store.isTaskOverdue(task)">
            · <span class="task-overdue">已逾期</span>
          </template>
        </span>
      </span>
      <span class="task-row__due">
        <AppIcon v-if="task.dueAt" name="clock" :size="14" />
        {{ formatTaskDue(task.dueAt) }}
        <AppIcon name="chevron-right" :size="15" />
      </span>
    </button>
  </article>
</template>
