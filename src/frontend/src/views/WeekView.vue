<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import AppIcon from "../components/AppIcon.vue";
import WeekCalendar from "../components/WeekCalendar.vue";
import { prototypeWeekStart } from "../data/mockData";
import { usePrototypeStore } from "../stores/prototype";
import { dueDateOnly, formatDateRange, weekDates } from "../utils/date";

const store = usePrototypeStore();
const router = useRouter();
const weekNumber = computed(() => {
  const diff =
    new Date(store.weekStart).getTime() - new Date(prototypeWeekStart).getTime();
  return 11 + Math.round(diff / (7 * 24 * 60 * 60 * 1000));
});
const todayCourseCount = computed(() => {
  const weekday = weekDates(store.weekStart).indexOf(store.today);
  return store.schedule.filter((block) => block.dayIndex === weekday).length;
});
const todayDeadlineCount = computed(
  () => store.tasks.filter((task) => dueDateOnly(task.dueAt) === store.today).length,
);
const showsToday = computed(() => weekDates(store.weekStart).includes(store.today));

function openCourse(courseId: string): void {
  void router.push({ path: "/materials", query: { course: courseId } });
}
</script>

<template>
  <section class="page week-page">
    <header class="page-header page-header--week">
      <div>
        <p class="eyebrow">2026 秋季学期</p>
        <h1>周历</h1>
        <p class="page-subtitle">
          {{ formatDateRange(store.weekStart) }}
          <strong>第 {{ weekNumber }} 周</strong>
        </p>
      </div>
      <div class="week-controls">
        <button
          class="icon-button icon-button--bordered"
          aria-label="上一周"
          @click="store.moveWeek(-1)"
        >
          <AppIcon name="arrow-left" :size="18" />
        </button>
        <button class="secondary-button" @click="store.goToToday">回到今天</button>
        <button
          class="icon-button icon-button--bordered"
          aria-label="下一周"
          @click="store.moveWeek(1)"
        >
          <AppIcon name="arrow-right" :size="18" />
        </button>
      </div>
    </header>

    <div v-if="showsToday" class="week-insight">
      <span class="week-insight__icon"><AppIcon name="clock" :size="18" /></span>
      <p>
        今天有 <strong>{{ todayCourseCount }} 节课</strong> 和
        <strong>{{ todayDeadlineCount }} 个截止事项</strong>
      </p>
    </div>

    <div class="week-course-actions">
      <button class="secondary-button" @click="store.courseDialogOpen = true">
        <AppIcon name="plus" :size="16" />
        管理课程
      </button>
    </div>

    <WeekCalendar :week-start="store.weekStart" @course="openCourse" />
  </section>
</template>
