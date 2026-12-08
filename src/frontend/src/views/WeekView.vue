<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import AppIcon from "../components/AppIcon.vue";
import WeekCalendar from "../components/WeekCalendar.vue";
import { usePrototypeStore } from "../stores/prototype";
import { formatDateRange } from "../utils/date";

const store = usePrototypeStore();
const router = useRouter();
const weekNumber = computed(() => {
  const diff = new Date(store.weekStart).getTime() - new Date("2026-11-02").getTime();
  return 11 + Math.round(diff / (7 * 24 * 60 * 60 * 1000));
});

function openCourse(courseId: string): void {
  void router.push({ path: "/materials", query: { course: courseId } });
}
</script>

<template>
  <section class="page week-page">
    <header class="page-header page-header--week">
      <div>
        <p class="eyebrow">2026 秋季学期</p>
        <h1>本周</h1>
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
        <button class="secondary-button" @click="store.goToToday">今天</button>
        <button
          class="icon-button icon-button--bordered"
          aria-label="下一周"
          @click="store.moveWeek(1)"
        >
          <AppIcon name="arrow-right" :size="18" />
        </button>
      </div>
    </header>

    <div class="week-insight">
      <span class="week-insight__icon"><AppIcon name="clock" :size="18" /></span>
      <p>今天有 <strong>1 节课</strong> 和 <strong>1 个截止事项</strong></p>
      <button @click="store.openAddMaterial">
        记录课堂资料
        <AppIcon name="plus" :size="15" />
      </button>
    </div>

    <WeekCalendar :week-start="store.weekStart" @course="openCourse" />

    <aside class="calendar-tip">
      <span class="calendar-tip__visual">
        <AppIcon name="calendar" :size="22" />
      </span>
      <div>
        <strong>用课程和任务看清这一周</strong>
        <p>课程以时段呈现，截止事项使用时间点；点击即可进入相应资料或任务。</p>
      </div>
    </aside>
  </section>
</template>
