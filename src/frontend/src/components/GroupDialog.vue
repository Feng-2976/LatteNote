<script setup lang="ts">
import { computed, ref } from "vue";
import AppIcon from "./AppIcon.vue";
import { usePrototypeStore } from "../stores/prototype";
import { useDialogA11y } from "../composables/useDialogA11y";

const store = usePrototypeStore();
const { setDialogElement } = useDialogA11y(
  computed(() => store.groupDialogOpen),
  () => {
    store.groupDialogOpen = false;
  },
  { initialFocusSelector: "input" },
);
const name = ref("");
const error = ref("");
const nameInput = ref<HTMLInputElement | null>(null);

function submit(): void {
  if (!name.value.trim()) {
    error.value = "请输入小组名称";
    nameInput.value?.focus();
    return;
  }
  error.value = "";
  store.createGroup(name.value);
  name.value = "";
}
</script>

<template>
  <div v-if="store.groupDialogOpen" class="modal-layer">
    <button
      class="modal-scrim"
      aria-label="关闭小组窗口"
      @click="store.groupDialogOpen = false"
    />
    <section
      :ref="setDialogElement"
      class="modal-card group-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-dialog-title"
      tabindex="-1"
    >
      <header class="modal-card__header">
        <div>
          <p class="eyebrow">小组</p>
          <h2 id="group-dialog-title">创建学习小组</h2>
        </div>
        <button
          class="icon-button"
          aria-label="关闭"
          @click="store.groupDialogOpen = false"
        >
          <AppIcon name="close" :size="20" />
        </button>
      </header>
      <p class="dialog-copy">
        原型会立即创建小组。邀请成员和接受邀请流程将在接入 Supabase 后启用。
      </p>
      <form class="stack-form" @submit.prevent="submit">
        <label class="field">
          <span>小组名称</span>
          <input
            ref="nameInput"
            v-model="name"
            autofocus
            placeholder="例如：课程项目组"
          />
          <small v-if="error" class="field-error" role="alert">{{ error }}</small>
        </label>
        <div class="modal-card__actions">
          <button
            type="button"
            class="secondary-button"
            @click="store.groupDialogOpen = false"
          >
            取消
          </button>
          <button type="submit" class="primary-button">
            创建小组
            <AppIcon name="arrow-right" :size="16" />
          </button>
        </div>
      </form>
    </section>
  </div>
</template>
