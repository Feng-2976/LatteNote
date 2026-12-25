<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppIcon from "./AppIcon.vue";
import { useDialogA11y } from "../composables/useDialogA11y";
import { usePrototypeStore } from "../stores/prototype";
import { formatScheduleTime, parseScheduleTime, weekDayNames } from "../utils/schedule";

interface MeetingDraft {
  key: number;
  dayIndex: number;
  start: string;
  end: string;
  location: string;
}

const store = usePrototypeStore();
const selectedCourse = ref("");
const openedFromDetails = computed(() => store.courseDialogCourseId !== null);
const name = ref("");
const shortName = ref("");
const instructor = ref("");
const location = ref("");
const meetings = ref<MeetingDraft[]>([]);
const error = ref("");
let nextMeetingKey = 0;
const { setDialogElement } = useDialogA11y(
  computed(() => store.courseDialogOpen),
  close,
  { initialFocusSelector: "select" },
);

function loadCourse(): void {
  const course = store.courseById(selectedCourse.value);
  name.value = course?.name ?? "";
  shortName.value = course?.shortName ?? "";
  instructor.value = course?.instructor ?? "";
  location.value = course?.location ?? "";
  meetings.value = store.schedule
    .filter((block) => block.courseId === course?.id)
    .map((block) => ({
      key: nextMeetingKey++,
      dayIndex: block.dayIndex,
      start: formatScheduleTime(block.startHour),
      end: formatScheduleTime(block.endHour),
      location: block.location === course?.location ? "" : block.location,
    }));
  if (!course) addMeeting();
  error.value = "";
}

watch(
  () => store.courseDialogOpen,
  (open) => {
    if (!open) return;
    selectedCourse.value = store.courseDialogCourseId ?? "";
    loadCourse();
  },
);

function close(): void {
  store.closeCourseDialog();
}

function addMeeting(): void {
  meetings.value.push({
    key: nextMeetingKey++,
    dayIndex: 0,
    start: "09:00",
    end: "10:00",
    location: "",
  });
}

function save(): void {
  error.value = "";
  const courseName = name.value.trim();
  if (!courseName) {
    error.value = "请输入课程名称";
    return;
  }
  const short = shortName.value.trim();
  const normalize = (value: string) => value.trim().toLocaleLowerCase();
  const proposed = [courseName, short].filter(Boolean).map(normalize);
  if (
    store.courses.some(
      (course) =>
        course.id !== selectedCourse.value &&
        [course.name, course.shortName]
          .filter(Boolean)
          .some((label) => proposed.includes(normalize(label))),
    ) ||
    (short && normalize(short) === normalize(courseName))
  ) {
    error.value = "课程名称或简称已被使用，请修改后重试。";
    return;
  }
  const blocks = meetings.value.map((meeting) => ({
    dayIndex: meeting.dayIndex,
    startHour: parseScheduleTime(meeting.start),
    endHour: parseScheduleTime(meeting.end),
    location: meeting.location.trim() || location.value.trim(),
  }));
  const invalid = blocks.findIndex((block) => !(block.startHour < block.endHour));
  if (invalid >= 0) {
    error.value = `第 ${invalid + 1} 个上课时段的结束时间须晚于开始时间。`;
    return;
  }
  store.saveCourse(
    selectedCourse.value || null,
    {
      name: courseName,
      shortName: shortName.value.trim(),
      instructor: instructor.value.trim(),
      location: location.value.trim(),
    },
    blocks,
  );
}
</script>

<template>
  <div
    v-if="store.courseDialogOpen"
    :class="openedFromDetails ? 'drawer-layer' : 'modal-layer'"
  >
    <div
      :class="openedFromDetails ? 'drawer-scrim' : 'modal-scrim'"
      aria-hidden="true"
      @click="openedFromDetails && close()"
    />
    <section
      :ref="setDialogElement"
      :class="openedFromDetails ? 'detail-drawer' : 'modal-card'"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-dialog-title"
      tabindex="-1"
    >
      <header
        :class="openedFromDetails ? 'detail-drawer__header' : 'modal-card__header'"
      >
        <h2 id="course-dialog-title" :class="{ eyebrow: openedFromDetails }">
          {{ openedFromDetails ? "编辑课程" : "管理课程" }}
        </h2>
        <button class="icon-button" aria-label="关闭" @click="close">
          <AppIcon name="close" :size="20" />
        </button>
      </header>
      <form
        class="stack-form"
        :class="{ 'detail-drawer__body course-edit-form': openedFromDetails }"
        @submit.prevent="save"
      >
        <label class="field">
          <span>新建或编辑</span>
          <select v-model="selectedCourse" @change="loadCourse">
            <option value="">新建课程</option>
            <option v-for="course in store.courses" :key="course.id" :value="course.id">
              编辑 · {{ course.name }}
            </option>
          </select>
        </label>
        <div class="field-grid">
          <label class="field">
            <span>课程名称</span>
            <input v-model="name" required />
          </label>
          <label class="field">
            <span>简称（选填）</span>
            <input v-model="shortName" />
          </label>
          <label class="field">
            <span>任课教师（选填）</span>
            <input v-model="instructor" />
          </label>
          <label class="field">
            <span>默认教室（选填）</span>
            <input v-model="location" />
          </label>
        </div>

        <fieldset
          v-for="(meeting, index) in meetings"
          :key="meeting.key"
          class="course-meeting"
        >
          <legend>上课时段 {{ index + 1 }}</legend>
          <div class="field-grid">
            <label class="field">
              <span>星期</span>
              <select v-model="meeting.dayIndex">
                <option
                  v-for="(day, dayIndex) in weekDayNames"
                  :key="day"
                  :value="dayIndex"
                >
                  {{ day }}
                </option>
              </select>
            </label>
            <label class="field">
              <span>教室（选填）</span>
              <input v-model="meeting.location" :placeholder="location || undefined" />
            </label>
            <label class="field">
              <span>开始时间</span>
              <input v-model="meeting.start" type="time" required />
            </label>
            <label class="field">
              <span>结束时间</span>
              <input v-model="meeting.end" type="time" required />
            </label>
          </div>
          <button
            type="button"
            class="secondary-button"
            @click="meetings.splice(index, 1)"
          >
            移除这个时段
          </button>
        </fieldset>
        <div>
          <button type="button" class="secondary-button" @click="addMeeting">
            <AppIcon name="plus" :size="16" />
            添加上课时段
          </button>
        </div>
        <p v-if="error" class="field-error" role="alert">{{ error }}</p>
        <div class="modal-card__actions">
          <button type="button" class="secondary-button" @click="close">取消</button>
          <button type="submit" class="primary-button">
            {{ selectedCourse ? "保存修改" : "添加课程" }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped>
.course-edit-form {
  padding-top: 20px;
}
</style>
