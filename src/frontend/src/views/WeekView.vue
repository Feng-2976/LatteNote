<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import AppIcon from "../components/AppIcon.vue";
import WeekCalendar from "../components/WeekCalendar.vue";
import { useDialogA11y } from "../composables/useDialogA11y";
import { prototypeWeekStart } from "../data/mockData";
import type { ScheduleBlock } from "../types/domain";
import { usePrototypeStore } from "../stores/prototype";
import {
  addDays,
  dueDateOnly,
  formatDateRange,
  formatMonthDay,
  weekDates,
} from "../utils/date";
import { formatScheduleTime, weekDayNames } from "../utils/schedule";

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

const courseBlock = ref<ScheduleBlock | null>(null);
const selectedCourse = computed(() =>
  courseBlock.value ? store.courseById(courseBlock.value.courseId) : undefined,
);
const { setDialogElement } = useDialogA11y(
  computed(() => Boolean(selectedCourse.value)),
  closeCourseDetails,
  { shouldRestoreFocus: () => !store.courseDialogOpen },
);

function openCourseDetails(block: ScheduleBlock): void {
  courseBlock.value = block;
}

function closeCourseDetails(): void {
  courseBlock.value = null;
}

function editCourse(courseId: string): void {
  closeCourseDetails();
  store.openCourseDialog(courseId);
}

function openCourseMaterials(courseId: string): void {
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
      <button class="secondary-button" @click="store.openCourseDialog()">
        <AppIcon name="plus" :size="16" />
        管理课程
      </button>
    </div>

    <WeekCalendar :week-start="store.weekStart" @course="openCourseDetails" />

    <Teleport to="body">
      <div v-if="courseBlock && selectedCourse" class="drawer-layer">
        <button
          class="drawer-scrim"
          type="button"
          tabindex="-1"
          aria-label="关闭课程详情"
          @click="closeCourseDetails"
        />
        <section
          :ref="setDialogElement"
          class="detail-drawer course-detail"
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-detail-title"
          tabindex="-1"
        >
          <header class="detail-drawer__header">
            <span class="eyebrow">课程详情</span>
            <button
              class="icon-button"
              aria-label="关闭课程详情"
              @click="closeCourseDetails"
            >
              <AppIcon name="close" :size="20" />
            </button>
          </header>
          <div class="detail-hero">
            <h2 id="course-detail-title">{{ selectedCourse.name }}</h2>
            <p v-if="selectedCourse.instructor">{{ selectedCourse.instructor }}</p>
          </div>
          <div class="detail-drawer__body">
            <dl class="detail-list">
              <div>
                <dt>上课日期</dt>
                <dd>
                  {{ formatMonthDay(addDays(store.weekStart, courseBlock.dayIndex)) }}
                  {{ weekDayNames[courseBlock.dayIndex] }}
                </dd>
              </div>
              <div>
                <dt>上课时间</dt>
                <dd>
                  {{ formatScheduleTime(courseBlock.startHour) }}–{{
                    formatScheduleTime(courseBlock.endHour)
                  }}
                </dd>
              </div>
              <div>
                <dt>教室</dt>
                <dd>
                  {{ courseBlock.location || selectedCourse.location || "未设置" }}
                </dd>
              </div>
            </dl>
            <div class="detail-actions">
              <button class="secondary-button" @click="editCourse(selectedCourse.id)">
                编辑课程
              </button>
              <button
                class="primary-button"
                @click="openCourseMaterials(selectedCourse.id)"
              >
                查看课程资料
                <AppIcon name="arrow-right" :size="16" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.course-detail .detail-hero h2 {
  margin-top: 0;
}

.course-detail .detail-hero h2:last-child {
  margin-bottom: 0;
}

.course-detail .detail-hero,
.course-detail dd {
  overflow-wrap: anywhere;
}
</style>
