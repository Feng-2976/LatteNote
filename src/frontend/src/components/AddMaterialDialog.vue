<script setup lang="ts">
import { computed, ref } from "vue";
import AppIcon from "./AppIcon.vue";
import { usePrototypeStore } from "../stores/prototype";
import type { MaterialType } from "../types/domain";
import { useDialogA11y } from "../composables/useDialogA11y";

const store = usePrototypeStore();
const { setDialogElement } = useDialogA11y(
  computed(() => store.addMaterialOpen),
  () => close(),
  { initialFocusSelector: "input:not([type='file'])" },
);
const title = ref("");
const courseId = ref<string | null>("course-hci");
const weekNumber = ref<number | null>(11);
const type = ref<MaterialType>("study_material");
const description = ref("");
const sourceUrl = ref("");
const tags = ref("");
const attachmentNames = ref<string[]>([]);
const shareGroupIds = ref<string[]>([]);
const error = ref("");

const typeOptions: Array<{ value: MaterialType; label: string }> = [
  { value: "assignment", label: "作业要求" },
  { value: "announcement", label: "课程通知" },
  { value: "study_material", label: "学习资料" },
  { value: "past_exam", label: "往年题" },
];

function onFiles(event: Event): void {
  const input = event.target as HTMLInputElement;
  attachmentNames.value = Array.from(input.files ?? []).map((file) => file.name);
}

function close(): void {
  error.value = "";
  store.closeAddMaterial();
}

function submit(): void {
  if (!title.value.trim()) {
    error.value = "请填写资料标题";
    return;
  }
  store.addMaterial({
    title: title.value,
    courseId: courseId.value,
    weekNumber: weekNumber.value,
    type: type.value,
    description: description.value,
    sourceUrl: sourceUrl.value.trim() || null,
    tags: tags.value
      .split(/[,，]/)
      .map((tag) => tag.trim())
      .filter(Boolean),
    attachmentNames: attachmentNames.value,
    shareGroupIds: shareGroupIds.value,
  });
  title.value = "";
  description.value = "";
  sourceUrl.value = "";
  tags.value = "";
  attachmentNames.value = [];
  shareGroupIds.value = [];
}
</script>

<template>
  <div v-if="store.addMaterialOpen" class="modal-layer">
    <button class="modal-scrim" aria-label="关闭新增资料" @click="close" />
    <section
      :ref="setDialogElement"
      class="modal-card add-material-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-material-title"
      tabindex="-1"
    >
      <header class="modal-card__header">
        <div>
          <p class="eyebrow">收集资料</p>
          <h2 id="add-material-title">添加课程资料</h2>
        </div>
        <button class="icon-button" aria-label="关闭" @click="close">
          <AppIcon name="close" :size="20" />
        </button>
      </header>

      <form class="stack-form" @submit.prevent="submit">
        <label class="field">
          <span>标题 <b>*</b></span>
          <input v-model="title" autofocus placeholder="例如：第十一周汇报要求" />
          <small v-if="error" class="field-error">{{ error }}</small>
        </label>

        <div class="field-grid">
          <label class="field">
            <span>课程</span>
            <select v-model="courseId">
              <option :value="null">未归课程</option>
              <option
                v-for="course in store.courses"
                :key="course.id"
                :value="course.id"
              >
                {{ course.name }}
              </option>
            </select>
          </label>
          <label class="field">
            <span>教学周</span>
            <input v-model.number="weekNumber" type="number" min="1" max="20" />
          </label>
        </div>

        <fieldset class="segmented-field">
          <legend>资料类型</legend>
          <div class="segmented-control segmented-control--wrap">
            <button
              v-for="option in typeOptions"
              :key="option.value"
              type="button"
              :class="{ 'is-active': type === option.value }"
              @click="type = option.value"
            >
              {{ option.label }}
            </button>
          </div>
        </fieldset>

        <label class="field">
          <span>说明</span>
          <textarea
            v-model="description"
            rows="3"
            placeholder="补充课堂上下文、作业要求或阅读摘记"
          />
        </label>

        <label class="upload-zone">
          <input
            type="file"
            multiple
            accept="image/*,.pdf,.txt,.doc,.docx,.ppt,.pptx"
            @change="onFiles"
          />
          <span class="upload-zone__icon"><AppIcon name="photo" :size="24" /></span>
          <strong>{{
            attachmentNames.length ? attachmentNames.join("、") : "添加照片或文件"
          }}</strong>
          <small>原型会记录文件名；后端接入后上传至私有 Bucket。</small>
        </label>

        <label class="field">
          <span>来源链接</span>
          <div class="input-with-icon">
            <AppIcon name="link" :size="17" />
            <input v-model="sourceUrl" type="url" placeholder="https://..." />
          </div>
        </label>

        <label class="field">
          <span>标签</span>
          <input v-model="tags" placeholder="汇报，需求分析（用逗号分隔）" />
        </label>

        <fieldset class="share-field">
          <legend>保存后可见范围</legend>
          <label class="check-row">
            <input
              type="checkbox"
              :checked="shareGroupIds.length === 0"
              @change="shareGroupIds = []"
            />
            <span><strong>仅自己</strong><small>默认私有</small></span>
          </label>
          <label v-for="group in store.groups" :key="group.id" class="check-row">
            <input v-model="shareGroupIds" type="checkbox" :value="group.id" />
            <span>
              <strong>{{ group.name }}</strong>
              <small>{{ group.memberCount }} 人可见</small>
            </span>
          </label>
        </fieldset>

        <div class="modal-card__actions">
          <button type="button" class="secondary-button" @click="close">取消</button>
          <button type="submit" class="primary-button">
            保存资料
            <AppIcon name="arrow-right" :size="17" />
          </button>
        </div>
      </form>
    </section>
  </div>
</template>
