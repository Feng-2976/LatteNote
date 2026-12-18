<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "./AppIcon.vue";
import { usePrototypeStore } from "../stores/prototype";
import type { ScheduleBlock } from "../types/domain";
import {
  dueDateOnly,
  dueTime,
  formatDayNumber,
  formatMonthDay,
  weekDates,
} from "../utils/date";
import { formatScheduleTime, weekDayNames } from "../utils/schedule";

const props = defineProps<{
  weekStart: string;
}>();

const emit = defineEmits<{
  course: [block: ScheduleBlock];
}>();

const store = usePrototypeStore();
const selectedDate = computed(() => store.calendarDate);
const dates = computed(() => weekDates(props.weekStart));
const courseHours = computed(() =>
  store.schedule.flatMap((block) => [block.startHour, block.endHour]),
);

const visibleTasks = computed(() =>
  store.tasks.filter(
    (task) => task.dueAt && dates.value.includes(dueDateOnly(task.dueAt) ?? ""),
  ),
);
const firstHour = computed(
  () =>
    Math.floor(
      Math.min(
        8,
        ...courseHours.value,
        ...visibleTasks.value.map((task) => taskHour(task.dueAt)),
      ) / 2,
    ) * 2,
);
const lastHour = computed(
  () =>
    Math.ceil(
      Math.max(
        22,
        ...courseHours.value,
        ...visibleTasks.value.map((task) => taskHour(task.dueAt) + 0.1),
      ) / 2,
    ) * 2,
);
const hourSpan = computed(() => lastHour.value - firstHour.value);
const calendarHours = computed(() =>
  Array.from(
    { length: hourSpan.value / 2 + 1 },
    (_, index) => firstHour.value + index * 2,
  ),
);

function taskHour(value: string | null): number {
  const [hours, minutes] = (dueTime(value) ?? "08:00").split(":").map(Number);
  return hours + minutes / 60;
}

const selectedDayItems = computed(() => {
  const schedules = store.schedule
    .filter((block) => block.dayIndex === dates.value.indexOf(selectedDate.value))
    .map((block) => ({
      id: block.id,
      kind: "course" as const,
      hour: block.startHour,
      time: formatScheduleTime(block.startHour),
      block,
    }));
  const deadlines = visibleTasks.value
    .filter((task) => dueDateOnly(task.dueAt) === selectedDate.value)
    .map((task) => ({
      id: task.id,
      kind: "task" as const,
      hour: taskHour(task.dueAt),
      time: dueTime(task.dueAt),
      task,
    }));
  return [...schedules, ...deadlines].sort((left, right) => left.hour - right.hour);
});

function selectDate(date: string): void {
  store.calendarDate = date;
}

function scheduleBlocks(dayIndex: number) {
  return store.schedule.filter((block) => block.dayIndex === dayIndex);
}

function tasksForDay(date: string) {
  return visibleTasks.value.filter((task) => dueDateOnly(task.dueAt) === date);
}

function topForHour(hour: number): string {
  return `${((hour - firstHour.value) / hourSpan.value) * 100}%`;
}

function heightForSchedule(start: number, end: number): string {
  return `${Math.max(8, ((end - start) / hourSpan.value) * 100)}%`;
}
</script>

<template>
  <section class="week-calendar" aria-label="周历课程与截止时间">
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
            'calendar-day--today': store.today === date,
          }"
          :aria-current="store.today === date ? 'date' : undefined"
          :aria-pressed="selectedDate === date"
          @click="selectDate(date)"
        >
          <span>{{ weekDayNames[index] }}</span>
          <strong>{{ formatDayNumber(date) }}</strong>
          <small v-if="store.today === date" class="calendar-today-label">今天</small>
        </button>
      </div>

      <div
        class="calendar-body"
        :style="{ '--calendar-grid-step': `${200 / hourSpan}%` }"
      >
        <div class="calendar-axis">
          <span
            v-for="hour in calendarHours"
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
            'calendar-column--today': store.today === date,
          }"
        >
          <button
            v-for="block in scheduleBlocks(dayIndex)"
            :key="block.id"
            class="course-block"
            aria-haspopup="dialog"
            :style="{
              top: topForHour(block.startHour),
              height: heightForSchedule(block.startHour, block.endHour),
            }"
            @click="emit('course', block)"
          >
            <strong>{{ store.courseById(block.courseId)?.name }}</strong>
            <span>{{ block.location }}</span>
            <small>
              {{ formatScheduleTime(block.startHour) }} —
              {{ formatScheduleTime(block.endHour) }}
            </small>
          </button>

          <button
            v-for="task in tasksForDay(date)"
            :key="task.id"
            class="deadline-block"
            :style="{ top: topForHour(taskHour(task.dueAt)) }"
            @click="store.openTask(task.id)"
          >
            <span>◇ {{ dueTime(task.dueAt) }}</span>
            <strong>{{ task.title }}</strong>
          </button>
        </div>
      </div>

      <div class="calendar-legend">
        <span><i class="legend-box" />课程</span>
        <span><i class="legend-diamond" />截止时间</span>
        <small>点课程或截止事项查看详情</small>
      </div>
    </div>

    <div class="week-calendar__mobile">
      <div class="mobile-week-strip">
        <button
          v-for="(date, index) in dates"
          :key="date"
          :class="{
            'is-selected': selectedDate === date,
            'is-today': store.today === date,
          }"
          :aria-current="store.today === date ? 'date' : undefined"
          :aria-pressed="selectedDate === date"
          @click="selectDate(date)"
        >
          <span>{{ weekDayNames[index].slice(1) }}</span>
          <strong>{{ formatDayNumber(date) }}</strong>
          <small v-if="store.today === date" class="calendar-today-label">今天</small>
        </button>
      </div>

      <div class="mobile-agenda">
        <div v-for="item in selectedDayItems" :key="item.id" class="mobile-agenda__row">
          <time>{{ item.time }}</time>
          <button
            v-if="item.kind === 'course'"
            class="mobile-agenda__card mobile-agenda__card--course"
            aria-haspopup="dialog"
            @click="emit('course', item.block)"
          >
            <strong>{{ store.courseById(item.block.courseId)?.name }}</strong>
            <span>
              {{ formatScheduleTime(item.block.startHour) }} —
              {{ formatScheduleTime(item.block.endHour) }}
            </span>
            <small>{{ item.block.location }}</small>
          </button>
          <button
            v-else
            class="mobile-agenda__card mobile-agenda__card--deadline"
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
          <strong>{{ formatMonthDay(selectedDate) }}没有课程或截止事项</strong>
          <p>可以添加一条资料，把它设为待办。</p>
        </div>
      </div>
    </div>
  </section>
</template>
