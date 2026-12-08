<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppIcon from "./AppIcon.vue";
import { usePrototypeStore } from "../stores/prototype";
import { dueDateOnly, dueHour, formatDayNumber, weekDates } from "../utils/date";

const props = defineProps<{
  weekStart: string;
}>();

const emit = defineEmits<{
  course: [courseId: string];
}>();

const store = usePrototypeStore();
const selectedDate = ref("2026-11-03");
const calendarHours = Array.from({ length: 15 }, (_, index) => index + 8);
const weekDayNames = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const dates = computed(() => weekDates(props.weekStart));

watch(
  () => props.weekStart,
  () => {
    if (!dates.value.includes(selectedDate.value)) {
      selectedDate.value = dates.value[0];
    }
  },
);

const visibleTasks = computed(() =>
  store.tasks.filter(
    (task) => task.dueAt && dates.value.includes(dueDateOnly(task.dueAt) ?? ""),
  ),
);

const selectedDayItems = computed(() => {
  const schedules = store.schedule
    .filter((block) => block.dayIndex === dates.value.indexOf(selectedDate.value))
    .map((block) => ({
      id: block.id,
      kind: "course" as const,
      hour: block.startHour,
      block,
    }));
  const deadlines = visibleTasks.value
    .filter((task) => dueDateOnly(task.dueAt) === selectedDate.value)
    .map((task) => ({
      id: task.id,
      kind: "task" as const,
      hour: dueHour(task.dueAt) ?? 0,
      task,
    }));
  return [...schedules, ...deadlines].sort((left, right) => left.hour - right.hour);
});

function selectDate(date: string): void {
  selectedDate.value = date;
}

function scheduleBlocks(dayIndex: number) {
  return store.schedule.filter((block) => block.dayIndex === dayIndex);
}

function tasksForDay(date: string) {
  return visibleTasks.value.filter((task) => dueDateOnly(task.dueAt) === date);
}

function topForHour(hour: number): string {
  return `${((hour - 8) / 14) * 100}%`;
}

function heightForSchedule(start: number, end: number): string {
  return `${Math.max(8, ((end - start) / 14) * 100)}%`;
}
</script>

<template>
  <section class="week-calendar" aria-label="本周课程与截止时间">
    <div class="week-calendar__desktop">
      <div class="calendar-head">
        <div class="calendar-head__spacer" />
        <button
          v-for="(date, index) in dates"
          :key="date"
          class="calendar-day"
          :class="{
            'calendar-day--selected': selectedDate === date,
            'calendar-day--weekend': index > 4,
          }"
          @click="selectDate(date)"
        >
          <span>{{ weekDayNames[index] }}</span>
          <strong>{{ formatDayNumber(date) }}</strong>
        </button>
      </div>

      <div class="calendar-body">
        <div class="calendar-axis">
          <span
            v-for="hour in calendarHours.filter((value) => value % 2 === 0)"
            :key="hour"
            :style="{ top: topForHour(hour) }"
          >
            {{ String(hour).padStart(2, "0") }}:00
          </span>
        </div>

        <div
          v-for="(date, dayIndex) in dates"
          :key="date"
          class="calendar-column"
          :class="{
            'calendar-column--selected': selectedDate === date,
            'calendar-column--weekend': dayIndex > 4,
          }"
        >
          <button
            v-for="block in scheduleBlocks(dayIndex)"
            :key="block.id"
            class="course-block"
            :style="{
              top: topForHour(block.startHour),
              height: heightForSchedule(block.startHour, block.endHour),
            }"
            @click="emit('course', block.courseId)"
          >
            <strong>{{ store.courseById(block.courseId)?.name }}</strong>
            <span>{{ block.location }}</span>
            <small>
              {{ String(block.startHour).padStart(2, "0") }}:00 —
              {{ String(block.endHour).padStart(2, "0") }}:00
            </small>
          </button>

          <button
            v-for="task in tasksForDay(date)"
            :key="task.id"
            class="deadline-block"
            :style="{ top: topForHour(dueHour(task.dueAt) ?? 8) }"
            @click="store.openTask(task.id)"
          >
            <span>◇ {{ String(dueHour(task.dueAt)).padStart(2, "0") }}:00</span>
            <strong>{{ task.title }}</strong>
          </button>
        </div>
      </div>

      <div class="calendar-legend">
        <span><i class="legend-box" />课程</span>
        <span><i class="legend-diamond" />截止时间</span>
        <small>点课程进入课程资料，点截止事项查看任务详情</small>
      </div>
    </div>

    <div class="week-calendar__mobile">
      <div class="mobile-week-strip">
        <button
          v-for="(date, index) in dates"
          :key="date"
          :class="{ 'is-selected': selectedDate === date }"
          @click="selectDate(date)"
        >
          <span>{{ weekDayNames[index].slice(1) }}</span>
          <strong>{{ formatDayNumber(date) }}</strong>
        </button>
      </div>

      <div class="mobile-agenda">
        <div v-for="item in selectedDayItems" :key="item.id" class="mobile-agenda__row">
          <time>{{ String(item.hour).padStart(2, "0") }}:00</time>
          <button
            v-if="item.kind === 'course'"
            class="mobile-agenda__card mobile-agenda__card--course"
            @click="emit('course', item.block.courseId)"
          >
            <strong>{{ store.courseById(item.block.courseId)?.name }}</strong>
            <span>
              {{ String(item.block.startHour).padStart(2, "0") }}:00 —
              {{ String(item.block.endHour).padStart(2, "0") }}:00
            </span>
            <small>{{ item.block.location }}</small>
          </button>
          <button
            v-else
            class="mobile-agenda__card"
            @click="store.openTask(item.task.id)"
          >
            <span class="deadline-label">◇ 截止</span>
            <strong>{{ item.task.title }}</strong>
            <small>
              {{ store.courseById(item.task.courseId)?.name ?? "待归类" }}
              <template v-if="item.task.groupId">
                · {{ store.groupById(item.task.groupId)?.name }}
              </template>
            </small>
          </button>
        </div>

        <div v-if="!selectedDayItems.length" class="empty-state empty-state--compact">
          <span class="empty-state__icon"><AppIcon name="calendar" :size="28" /></span>
          <strong>今天没有课程或截止事项</strong>
          <p>可以添加一条资料，把它转为待办。</p>
        </div>
      </div>
    </div>
  </section>
</template>
