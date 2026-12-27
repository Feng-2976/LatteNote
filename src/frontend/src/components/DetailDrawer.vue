<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { materialPreviewHeading } from "../data/materialCovers";
import { useMaterialCover } from "../composables/useMaterialCover";
import AppIcon from "./AppIcon.vue";
import TaskComments from "./TaskComments.vue";
import { usePrototypeStore } from "../stores/prototype";
import {
  UNASSIGNED_COURSE_LABEL,
  FOREIGN_OWNER_FALLBACK,
  SHARED_CATEGORY_LABEL,
} from "../types/domain";
import { formatTaskDue, relativeCreatedLabel } from "../utils/date";
import { useDialogA11y } from "../composables/useDialogA11y";

const store = usePrototypeStore();
const material = computed(() => store.detailMaterial);
const { cover, isLoading: coverLoading } = useMaterialCover(material, 420);
const task = computed(() => store.detailTask);
const isOpen = computed(() => Boolean(material.value || task.value));
const taskCourse = computed(() => store.courseById(task.value?.courseId ?? null));
const taskGroup = computed(() => store.groupById(task.value?.groupId ?? null));
const sourceMaterial = computed(() =>
  store.materialById(task.value?.sourceMaterialId ?? null),
);
const draft = ref<{
  title: string;
  courseId: string | null;
  deadline: string;
  description: string;
  assignee?: string;
  groupId?: string | null;
} | null>(null);
const editTitleInput = ref<HTMLInputElement | null>(null);
const closeDetailButton = ref<HTMLButtonElement | null>(null);
const editorTitle = computed(() =>
  material.value
    ? draft.value?.groupId
      ? "设为小组待办"
      : "设为个人待办"
    : "编辑待办",
);
const sharedGroups = computed(() =>
  store.groups.filter((group) => material.value?.shareGroupIds.includes(group.id)),
);
const courseInfo = computed(() =>
  material.value ? store.materialCourseInfo(material.value) : null,
);
const isOwn = computed(() =>
  material.value ? store.isOwnMaterial(material.value) : false,
);
const provenanceSentence = computed(() => {
  if (!courseInfo.value?.foreign) return null;
  const owner = courseInfo.value.owner ?? FOREIGN_OWNER_FALLBACK;
  const base = `来自 ${owner} 的分享，已自动存入你的资料库「${SHARED_CATEGORY_LABEL}」类；`;
  return courseInfo.value.key === "unassigned"
    ? `${base}分享者未归课程。`
    : `${base}分享者课程「${courseInfo.value.name}」不在你的课程列表中。`;
});
const unassignedSentence = computed(() =>
  courseInfo.value && !courseInfo.value.foreign && courseInfo.value.key === "unassigned"
    ? "尚未归入课程，可在编辑中归类。"
    : null,
);
const draftGroup = computed(() => store.groupById(draft.value?.groupId ?? null));
const materialMetaLine = computed(() => {
  if (!material.value) return "";
  const parts = material.value.tags.length ? [material.value.tags.join("、")] : [];
  parts.push(`${relativeCreatedLabel(material.value.createdAt)} 加入`);
  return parts.join(" · ");
});

watch([material, task], ([currentMaterial]) => {
  draft.value = null;
  if (currentMaterial && store.consumePersonalTaskConversion(currentMaterial.id)) {
    startEditing("personal", "");
  }
});

function startEditing(
  target: "personal" | "group" = "personal",
  initialDeadline?: string,
): void {
  if (material.value && target === "personal") {
    const existing = store.personalTaskForMaterial(material.value.id);
    if (existing) {
      store.openTask(existing.id);
      store.showToast("这条资料已经设为个人待办");
      return;
    }
  }
  const item = material.value ?? task.value;
  if (!item) return;
  draft.value = {
    title: item.title,
    description: task.value?.description ?? "",
    courseId: store.courseById(item.courseId)?.id ?? null,
    deadline: material.value
      ? (initialDeadline ?? "")
      : (task.value?.dueAt?.slice(0, 16) ?? ""),
    groupId:
      material.value && target === "group"
        ? (sharedGroups.value.find((group) => group.id === store.activeGroupId)?.id ??
          sharedGroups.value[0]?.id ??
          null)
        : null,
    assignee: task.value?.assignee ?? "陈同学",
  };
  void nextTick(() => editTitleInput.value?.focus());
}

function finishEditing(): void {
  draft.value = null;
  void nextTick(() => closeDetailButton.value?.focus());
}

function dismissDetails(): void {
  if (draft.value) finishEditing();
  else store.closeDetails();
}

function saveTask(): void {
  if (!draft.value?.title.trim()) return;
  const input = {
    title: draft.value.title,
    description: draft.value.description,
    courseId: draft.value.courseId,
    dueAt: draft.value.deadline ? `${draft.value.deadline}:00+08:00` : null,
    assignee: draft.value.assignee,
  };
  if (material.value)
    store.convertMaterialToTask(material.value.id, input, draft.value.groupId ?? null);
  else if (task.value) store.updateTask(task.value.id, input);
  finishEditing();
}

const { setDialogElement } = useDialogA11y(isOpen, dismissDetails, {
  initialFocusSelector: ".task-edit-form input, button[aria-label='关闭详情']",
  shouldRestoreFocus: () => !store.addMaterialOpen && !store.shareMaterialId,
});

const typeLabels = {
  assignment: "作业要求",
  announcement: "课程通知",
  study_material: "学习资料",
  past_exam: "往年题",
  other: "其他",
};
</script>

<template>
  <div v-if="isOpen" class="drawer-layer">
    <button class="drawer-scrim" aria-label="关闭详情" @click="dismissDetails" />
    <aside
      :ref="setDialogElement"
      class="detail-drawer"
      :class="{ 'detail-drawer--split': material && draft }"
      role="dialog"
      aria-modal="true"
      aria-label="详情"
      tabindex="-1"
    >
      <header class="detail-drawer__header">
        <button
          v-if="material && store.returnTaskId && !draft"
          class="secondary-button"
          @click="store.openTask(store.returnTaskId)"
        >
          返回待办
        </button>
        <span v-else class="eyebrow">{{ material ? "资料详情" : "任务详情" }}</span>
        <button
          ref="closeDetailButton"
          class="icon-button"
          :aria-label="draft ? '关闭编辑' : '关闭详情'"
          @click="dismissDetails"
        >
          <AppIcon name="close" :size="20" />
        </button>
      </header>

      <form
        v-if="draft"
        class="detail-drawer__body task-edit-form"
        aria-labelledby="task-editor-title"
        @submit.prevent="saveTask"
      >
        <div class="task-editor-heading">
          <h2 id="task-editor-title">{{ editorTitle }}</h2>
          <button
            v-if="material"
            type="button"
            class="icon-button"
            aria-label="关闭待办表单"
            @click="finishEditing"
          >
            ×
          </button>
        </div>
        <details v-if="material" class="mobile-source-summary">
          <summary>来源资料 · {{ material.title }}</summary>
          <p>{{ material.description || material.preview.lines.join(" ") }}</p>
        </details>
        <label v-if="material && draft.groupId" class="field">
          <span>目标小组</span>
          <select v-model="draft.groupId" @change="draft.assignee = '陈同学'">
            <option v-for="group in sharedGroups" :key="group.id" :value="group.id">
              {{ group.name }}
            </option>
          </select>
        </label>
        <label class="field">
          <span>待办标题</span>
          <input ref="editTitleInput" v-model="draft.title" required />
        </label>
        <label class="field">
          <span>所属课程</span>
          <select v-model="draft.courseId">
            <option :value="null">{{ UNASSIGNED_COURSE_LABEL }}</option>
            <option v-for="course in store.courses" :key="course.id" :value="course.id">
              {{ course.name }}
            </option>
          </select>
        </label>
        <label class="field">
          <span>截止时间（选填）</span>
          <input v-model="draft.deadline" type="datetime-local" />
        </label>
        <button
          v-if="draft.deadline"
          type="button"
          class="secondary-button task-edit-clear"
          @click="draft.deadline = ''"
        >
          清除截止时间
        </button>
        <label class="field">
          <span>补充说明（选填）</span>
          <textarea v-model="draft.description" rows="3" />
        </label>
        <label v-if="taskGroup || draftGroup" class="field">
          <span>负责人</span>
          <select v-model="draft.assignee">
            <option
              v-for="member in (taskGroup || draftGroup)?.members"
              :key="member"
              :value="member"
            >
              {{ member }}
            </option>
          </select>
        </label>
        <div class="detail-actions">
          <button type="button" class="secondary-button" @click="finishEditing">
            取消
          </button>
          <button type="submit" class="primary-button" :disabled="!draft.title.trim()">
            {{ material ? "创建待办" : "保存修改" }}
          </button>
        </div>
      </form>

      <div v-if="material" class="material-detail-content">
        <div
          v-if="coverLoading"
          class="material-cover-loading material-cover-loading--detail"
          role="status"
          aria-live="polite"
        >
          <span class="material-loading-spinner" aria-hidden="true"></span>
          <span>加载中</span>
        </div>
        <div
          v-else-if="cover"
          class="material-cover material-cover--detail"
          :class="`material-cover--${cover.kind}`"
        >
          <img :src="cover.src" :alt="cover.alt" />
        </div>
        <div
          v-else
          class="detail-preview"
          :class="`material-preview--${material.preview.kind}`"
        >
          <span>{{ material.preview.eyebrow }}</span>
          <strong>{{ materialPreviewHeading(material) }}</strong>
          <p v-for="line in material.preview.lines" :key="line">{{ line }}</p>
          <div v-if="material.preview.kind === 'diagram'" class="preview-path">
            <span v-for="line in material.preview.lines" :key="line">{{ line }}</span>
          </div>
        </div>
        <div class="detail-drawer__body">
          <div class="tag-row">
            <span class="tag tag--filled">{{ typeLabels[material.type] }}</span>
            <span class="tag" :class="{ 'tag--provenance': courseInfo?.foreign }">{{
              courseInfo?.foreign
                ? `${courseInfo.owner ?? FOREIGN_OWNER_FALLBACK} · ${courseInfo.name}`
                : courseInfo?.name
            }}</span>
          </div>
          <p v-if="provenanceSentence" class="detail-provenance">
            {{ provenanceSentence }}
          </p>
          <p v-else-if="unassignedSentence" class="detail-provenance">
            {{ unassignedSentence }}
          </p>
          <h2>{{ material.title }}</h2>
          <p class="detail-copy">{{ material.description }}</p>
          <p class="detail-meta-line">{{ materialMetaLine }}</p>

          <div v-if="material.attachmentNames.length" class="detail-section">
            <h3>附件</h3>
            <button
              v-for="(fileName, index) in material.attachmentNames"
              :key="index"
              class="attachment-row"
              @click="store.showToast('原型中已模拟打开附件')"
            >
              <AppIcon name="file" :size="18" />
              <span>{{ fileName }}</span>
              <AppIcon name="arrow-right" :size="15" />
            </button>
          </div>

          <div v-if="material.sourceUrl" class="detail-section">
            <h3>来源</h3>
            <a
              class="source-link"
              :href="material.sourceUrl"
              target="_blank"
              rel="noreferrer"
            >
              <AppIcon name="link" :size="16" />
              {{ material.sourceUrl }}
            </a>
          </div>

          <div class="detail-section">
            <h3>可见范围</h3>
            <p class="detail-copy">
              {{
                material.shareGroupIds.length
                  ? material.shareGroupIds
                      .map((id) => store.groupById(id)?.name)
                      .filter(Boolean)
                      .join("、")
                  : "仅自己可见"
              }}
            </p>
          </div>

          <div class="detail-actions">
            <button class="primary-button" @click="startEditing('personal')">
              设为个人待办
            </button>
            <button
              v-if="sharedGroups.length"
              class="primary-button"
              @click="startEditing('group')"
            >
              设为小组待办
            </button>
            <button
              v-if="isOwn"
              class="secondary-button"
              @click="store.openEditMaterial(material.id)"
            >
              编辑资料
            </button>
            <button
              v-if="isOwn"
              class="secondary-button"
              @click="store.openShare(material.id)"
            >
              <AppIcon name="share" :size="16" />
              调整分享
            </button>
          </div>
        </div>
      </div>

      <template v-else-if="task && !draft">
        <div class="detail-hero">
          <span class="deadline-label">◇ 截止事项</span>
          <h2>{{ task.title }}</h2>
          <p>{{ taskGroup ? taskGroup.name : (taskCourse?.name ?? "待归类") }}</p>
        </div>
        <div class="detail-drawer__body">
          <dl class="detail-list">
            <div>
              <dt>截止时间</dt>
              <dd>
                {{ formatTaskDue(task.dueAt) }}
                <template v-if="store.isTaskOverdue(task)">
                  · <span class="task-overdue">已逾期</span>
                </template>
              </dd>
            </div>
            <div>
              <dt>负责人</dt>
              <dd>{{ task.assignee }}</dd>
            </div>
            <div>
              <dt>当前进度</dt>
              <dd>
                {{
                  task.status === "completed"
                    ? "已完成"
                    : task.status === "in_progress"
                      ? "进行中"
                      : "未开始"
                }}
              </dd>
            </div>
          </dl>
          <div v-if="sourceMaterial" class="detail-section task-source-section">
            <h3>来源资料</h3>
            <button
              class="source-material"
              @click="store.openMaterial(sourceMaterial.id)"
            >
              <span class="source-material__icon"
                ><AppIcon name="library" :size="19"
              /></span>
              <span>
                <strong>{{ sourceMaterial.title }}</strong>
                <small>打开来源资料</small>
              </span>
              <AppIcon name="chevron-right" :size="16" />
            </button>
          </div>
          <div v-else-if="task.sourceMaterialId" class="inline-note">
            来源资料暂时无法找到。
          </div>
          <div v-if="task.description" class="detail-section">
            <h3>补充说明</h3>
            <p class="detail-copy task-description">{{ task.description }}</p>
          </div>
          <div class="detail-actions">
            <button type="button" class="secondary-button" @click="startEditing()">
              编辑待办
            </button>
          </div>

          <div class="detail-section">
            <h3>更新进度</h3>
            <div class="segmented-control segmented-control--wrap">
              <button
                :class="{ 'is-active': task.status === 'not_started' }"
                @click="store.setTaskStatus(task.id, 'not_started')"
              >
                未开始
              </button>
              <button
                :class="{ 'is-active': task.status === 'in_progress' }"
                @click="store.setTaskStatus(task.id, 'in_progress')"
              >
                进行中
              </button>
              <button
                :class="{ 'is-active': task.status === 'completed' }"
                @click="store.setTaskStatus(task.id, 'completed')"
              >
                已完成
              </button>
            </div>
          </div>

          <TaskComments :key="task.id" :task-id="task.id" />
        </div>
      </template>
    </aside>
  </div>
</template>
