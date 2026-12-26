<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import AppIcon from "./AppIcon.vue";
import { usePrototypeStore } from "../stores/prototype";
import type { MaterialType } from "../types/domain";
import { useDialogA11y } from "../composables/useDialogA11y";
import { saveMaterialCover } from "../data/materialCoverStorage";

interface DraftAttachment {
  key: number;
  name: string;
  previewUrl: string | null;
}

const store = usePrototypeStore();
const { setDialogElement } = useDialogA11y(
  computed(() => store.addMaterialOpen),
  () => close(),
  {
    initialFocusSelector: "input:not([type='file'])",
    shouldRestoreFocus: () => !store.detailMaterial,
  },
);
const title = ref("");
const courseId = ref<string | null>(null);
const weekNumber = ref<number | string>("");
const type = ref<MaterialType>("study_material");
const description = ref("");
const sourceUrl = ref("");
const tags = ref("");
const form = ref<HTMLFormElement | null>(null);
const attachments = ref<DraftAttachment[]>([]);
let nextAttachmentKey = 0;
const shareGroupIds = ref<string[]>([]);
const error = ref("");
const coverFile = ref<File | null>(null);
const coverPreview = ref("");
const savingAction = ref<"material" | "personal-task" | null>(null);
const saving = computed(() => savingAction.value !== null);
const visibleTo = computed(() =>
  store.groups
    .filter((group) => shareGroupIds.value.includes(group.id))
    .map((group) => group.name),
);

watch(
  () => store.addMaterialOpen,
  (open) => {
    if (!open) return;
    const { courseId: defaultCourse, groupId: defaultGroup } = store.addMaterialContext;
    courseId.value = store.courseById(defaultCourse ?? null)?.id ?? null;
    const group = store.groupById(defaultGroup ?? null);
    shareGroupIds.value = group ? [group.id] : [];
    moreOptionsOpen.value = false;
    sharePickerOpen.value = Boolean(group);
  },
);

const typeOptions: Array<{ value: MaterialType; label: string }> = [
  { value: "study_material", label: "学习资料" },
  { value: "announcement", label: "课程通知" },
  { value: "assignment", label: "作业要求" },
  { value: "past_exam", label: "往年题" },
  { value: "other", label: "其他" },
];

const moreOptionsOpen = ref(false);
const sharePickerOpen = ref(false);
const moreOptionsButton = ref<HTMLButtonElement | null>(null);
const sharePickerButton = ref<HTMLButtonElement | null>(null);
const moreOptionsRegion = ref<HTMLElement | null>(null);
const sharePickerRegion = ref<HTMLElement | null>(null);
const typeLabel = computed(
  () => typeOptions.find((option) => option.value === type.value)?.label ?? "",
);
const optionalFilledCount = computed(
  () =>
    [
      weekNumber.value !== "",
      coverFile.value !== null,
      tags.value.trim() !== "",
    ].filter(Boolean).length,
);

function returnFocusTo(
  region: HTMLElement | null,
  trigger: HTMLButtonElement | null,
): void {
  if (region && trigger && region.contains(document.activeElement)) trigger.focus();
}

function toggleMoreOptions(): void {
  if (moreOptionsOpen.value)
    returnFocusTo(moreOptionsRegion.value, moreOptionsButton.value);
  moreOptionsOpen.value = !moreOptionsOpen.value;
}

function toggleSharePicker(): void {
  if (sharePickerOpen.value)
    returnFocusTo(sharePickerRegion.value, sharePickerButton.value);
  sharePickerOpen.value = !sharePickerOpen.value;
}

function onFiles(event: Event): void {
  const input = event.target as HTMLInputElement;
  for (const file of Array.from(input.files ?? [])) {
    attachments.value.push({
      key: nextAttachmentKey++,
      name: file.name,
      previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
    });
  }
  input.value = "";
}

function removeAttachment(index: number): void {
  const [attachment] = attachments.value.splice(index, 1);
  if (attachment) releasePreview(attachment);
}

function releasePreview(attachment: DraftAttachment): void {
  if (!attachment.previewUrl) return;
  URL.revokeObjectURL(attachment.previewUrl);
  attachment.previewUrl = null;
}

function clearAttachments(): void {
  for (const attachment of attachments.value) {
    releasePreview(attachment);
  }
  attachments.value = [];
}

function chooseCover(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) {
    if (coverPreview.value) URL.revokeObjectURL(coverPreview.value);
    coverFile.value = file;
    coverPreview.value = URL.createObjectURL(file);
  }
  input.value = "";
}

function clearCover(): void {
  if (coverPreview.value) URL.revokeObjectURL(coverPreview.value);
  coverFile.value = null;
  coverPreview.value = "";
}

onBeforeUnmount(() => {
  clearAttachments();
  clearCover();
});

function close(): void {
  if (saving.value) return;
  title.value = "";
  weekNumber.value = "";
  type.value = "study_material";
  description.value = "";
  sourceUrl.value = "";
  tags.value = "";
  shareGroupIds.value = [];
  clearAttachments();
  clearCover();
  error.value = "";
  moreOptionsOpen.value = false;
  sharePickerOpen.value = false;
  store.closeAddMaterial();
}

async function submit(
  action: "material" | "personal-task" = "material",
): Promise<void> {
  if (saving.value) return;
  if (!form.value?.reportValidity()) return;
  if (!title.value.trim()) {
    error.value = "请填写资料标题";
    return;
  }
  const id = `material-${crypto.randomUUID()}`;
  if (coverFile.value) {
    savingAction.value = action;
    try {
      await saveMaterialCover(id, coverFile.value);
    } catch {
      error.value = "封面保存失败，请检查浏览器存储空间后重试。";
      savingAction.value = null;
      return;
    }
    savingAction.value = null;
  }
  const material = store.addMaterial({
    id,
    title: title.value,
    courseId: courseId.value,
    weekNumber: typeof weekNumber.value === "number" ? weekNumber.value : null,
    type: type.value,
    description: description.value,
    sourceUrl: sourceUrl.value.trim() || null,
    tags: tags.value
      .split(/[,，]/)
      .map((tag) => tag.trim())
      .filter(Boolean),
    attachmentNames: attachments.value.map((attachment) => attachment.name),
    shareGroupIds: shareGroupIds.value,
  });
  if (action === "personal-task") {
    store.openMaterial(material.id, { startPersonalTask: true });
  }
  title.value = "";
  weekNumber.value = "";
  description.value = "";
  sourceUrl.value = "";
  tags.value = "";
  clearAttachments();
  clearCover();
  shareGroupIds.value = [];
}
</script>

<template>
  <div v-if="store.addMaterialOpen" class="modal-layer">
    <div class="modal-scrim" aria-hidden="true" />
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
        <button class="icon-button" aria-label="关闭" :disabled="saving" @click="close">
          <AppIcon name="close" :size="20" />
        </button>
      </header>

      <form ref="form" class="stack-form" @submit.prevent>
        <label class="field">
          <span>标题 <b>*</b></span>
          <input v-model="title" autofocus placeholder="例如：第十一周汇报要求" />
          <small v-if="error" class="field-error">{{ error }}</small>
        </label>

        <fieldset class="content-field">
          <legend>内容 <small>文字、链接、附件至少提供一种</small></legend>
          <label class="upload-zone">
            <input type="file" multiple aria-label="添加照片或文件" @change="onFiles" />
            <span class="upload-zone__icon"><AppIcon name="photo" :size="24" /></span>
            <strong>添加照片或文件</strong>
            <small>可多选，也可以分批添加。保存后保留文件名。</small>
          </label>
          <ul v-if="attachments.length" class="selected-files">
            <li v-for="(attachment, index) in attachments" :key="attachment.key">
              <img
                v-if="attachment.previewUrl"
                :src="attachment.previewUrl"
                :alt="`${attachment.name}缩略图`"
                @error="releasePreview(attachment)"
              />
              <AppIcon v-else name="file" :size="20" />
              <span>{{ attachment.name }}</span>
              <button
                type="button"
                class="icon-button"
                :aria-label="`移除 ${attachment.name}`"
                @click="removeAttachment(index)"
              >
                <AppIcon name="close" :size="16" />
              </button>
            </li>
          </ul>
          <label class="field">
            <span>来源链接</span>
            <div class="input-with-icon">
              <AppIcon name="link" :size="17" />
              <input v-model="sourceUrl" type="url" placeholder="https://..." />
            </div>
          </label>
          <label class="field">
            <span>说明</span>
            <textarea
              v-model="description"
              rows="2"
              placeholder="补充课堂上下文、作业要求或阅读摘记"
            />
          </label>
        </fieldset>

        <label class="field">
          <span>课程</span>
          <select v-model="courseId">
            <option :value="null">未归课程</option>
            <option v-for="course in store.courses" :key="course.id" :value="course.id">
              {{ course.name }}
            </option>
          </select>
        </label>

        <div class="disclosure">
          <button
            ref="moreOptionsButton"
            type="button"
            class="disclosure__toggle"
            :aria-expanded="moreOptionsOpen"
            aria-controls="more-options-region"
            @click="toggleMoreOptions"
          >
            <span class="disclosure__chevron" :class="{ 'is-open': moreOptionsOpen }">
              <AppIcon name="chevron-right" :size="16" />
            </span>
            <span>更多选项（选填）</span>
            <small class="disclosure__hint">
              类型：{{ typeLabel }}
              <template v-if="optionalFilledCount">
                · 已填 {{ optionalFilledCount }} 项</template
              >
            </small>
          </button>
          <div
            v-show="moreOptionsOpen"
            id="more-options-region"
            ref="moreOptionsRegion"
            class="disclosure__region"
          >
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
              <span>教学周（选填）</span>
              <input v-model.number="weekNumber" type="number" min="1" max="20" />
            </label>
            <label class="field">
              <span>封面图（选填）</span>
              <input type="file" accept="image/*" @change="chooseCover" />
            </label>
            <div v-if="coverPreview" class="cover-selection">
              <img :src="coverPreview" alt="所选封面预览" />
              <button type="button" class="secondary-button" @click="clearCover">
                移除封面
              </button>
            </div>
            <label class="field">
              <span>标签</span>
              <input v-model="tags" placeholder="汇报，需求分析（用逗号分隔）" />
            </label>
          </div>
        </div>

        <div class="share-summary">
          <p class="save-audience" aria-live="polite">
            可见范围：{{ visibleTo.length ? visibleTo.join("、") : "仅自己" }}
          </p>
          <button
            ref="sharePickerButton"
            type="button"
            class="secondary-button share-summary__adjust"
            :aria-expanded="sharePickerOpen"
            aria-controls="share-picker-region"
            @click="toggleSharePicker"
          >
            调整
          </button>
        </div>
        <fieldset
          v-show="sharePickerOpen"
          id="share-picker-region"
          ref="sharePickerRegion"
          class="share-field"
        >
          <legend>选择可见小组（可多选）</legend>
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
        <div class="modal-card__actions add-material-actions">
          <button
            type="button"
            class="secondary-button"
            :disabled="saving"
            @click="close"
          >
            取消
          </button>
          <button
            type="button"
            class="secondary-button"
            :disabled="saving"
            @click="submit('personal-task')"
          >
            {{ savingAction === "personal-task" ? "正在保存…" : "保存资料并设为待办" }}
          </button>
          <button
            type="button"
            class="primary-button"
            :disabled="saving"
            @click="submit()"
          >
            {{ savingAction === "material" ? "正在保存…" : "仅保存资料" }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>
