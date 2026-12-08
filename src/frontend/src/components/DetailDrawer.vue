<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "./AppIcon.vue";
import { usePrototypeStore } from "../stores/prototype";
import { formatTaskDue } from "../utils/date";
import { useDialogA11y } from "../composables/useDialogA11y";

const store = usePrototypeStore();
const material = computed(() => store.detailMaterial);
const task = computed(() => store.detailTask);
const isOpen = computed(() => Boolean(material.value || task.value));
const taskCourse = computed(() => store.courseById(task.value?.courseId ?? null));
const taskGroup = computed(() => store.groupById(task.value?.groupId ?? null));
const sourceMaterial = computed(() =>
  store.materialById(task.value?.sourceMaterialId ?? null),
);
const { setDialogElement } = useDialogA11y(isOpen, () => store.closeDetails(), {
  initialFocusSelector: "button[aria-label='关闭详情']",
});

const typeLabels = {
  assignment: "作业要求",
  announcement: "课程通知",
  study_material: "学习资料",
  past_exam: "往年题",
};
</script>

<template>
  <div v-if="isOpen" class="drawer-layer">
    <button class="drawer-scrim" aria-label="关闭详情" @click="store.closeDetails" />
    <aside
      :ref="setDialogElement"
      class="detail-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="详情"
      tabindex="-1"
    >
      <header class="detail-drawer__header">
        <span class="eyebrow">{{ material ? "资料详情" : "任务详情" }}</span>
        <button class="icon-button" aria-label="关闭详情" @click="store.closeDetails">
          <AppIcon name="close" :size="20" />
        </button>
      </header>

      <template v-if="material">
        <div
          class="detail-preview"
          :class="`material-preview--${material.preview.kind}`"
        >
          <span>{{ material.preview.eyebrow }}</span>
          <strong>{{ material.preview.heading }}</strong>
          <p v-for="line in material.preview.lines" :key="line">{{ line }}</p>
        </div>
        <div class="detail-drawer__body">
          <div class="tag-row">
            <span class="tag tag--filled">{{ typeLabels[material.type] }}</span>
            <span class="tag">{{
              store.courseById(material.courseId)?.name ?? "未归课程"
            }}</span>
            <span v-if="material.weekNumber" class="tag"
              >第 {{ material.weekNumber }} 周</span
            >
          </div>
          <h2>{{ material.title }}</h2>
          <p class="detail-copy">{{ material.description }}</p>

          <div v-if="material.attachmentNames.length" class="detail-section">
            <h3>附件</h3>
            <button
              v-for="fileName in material.attachmentNames"
              :key="fileName"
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
            <button
              class="primary-button"
              @click="store.convertMaterialToTask(material)"
            >
              转为个人待办
              <AppIcon name="arrow-right" :size="16" />
            </button>
            <button class="secondary-button" @click="store.openShare(material.id)">
              <AppIcon name="share" :size="16" />
              调整分享
            </button>
          </div>
        </div>
      </template>

      <template v-else-if="task">
        <div class="task-detail-hero">
          <span class="deadline-label">◇ 截止事项</span>
          <h2>{{ task.title }}</h2>
          <p>{{ taskCourse?.name ?? "待归类" }} · {{ taskGroup?.name ?? "个人" }}</p>
        </div>
        <div class="detail-drawer__body">
          <dl class="detail-list">
            <div>
              <dt>截止时间</dt>
              <dd>{{ formatTaskDue(task.dueAt) }}</dd>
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

          <div v-if="sourceMaterial" class="detail-section">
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
          <div v-else class="inline-note">
            任务保留独立内容；来源不可用时不会返回附件或原文。
          </div>
        </div>
      </template>
    </aside>
  </div>
</template>
