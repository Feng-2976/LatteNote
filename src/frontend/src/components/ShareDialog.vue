<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppIcon from "./AppIcon.vue";
import { usePrototypeStore } from "../stores/prototype";
import { useDialogA11y } from "../composables/useDialogA11y";

const store = usePrototypeStore();
const selectedGroupIds = ref<string[]>([]);
const { setDialogElement } = useDialogA11y(
  computed(() => Boolean(store.shareMaterial)),
  () => store.closeShare(),
  { initialFocusSelector: "input[type='checkbox']" },
);

watch(
  () => store.shareMaterial,
  (material) => {
    selectedGroupIds.value = material ? [...material.shareGroupIds] : [];
  },
  { immediate: true },
);

function save(): void {
  if (!store.shareMaterial) return;
  store.updateShares(store.shareMaterial.id, selectedGroupIds.value);
}
</script>

<template>
  <div v-if="store.shareMaterial" class="modal-layer">
    <button class="modal-scrim" aria-label="关闭分享设置" @click="store.closeShare" />
    <section
      :ref="setDialogElement"
      class="modal-card share-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-title"
      tabindex="-1"
    >
      <header class="modal-card__header">
        <div>
          <p class="eyebrow">可见范围</p>
          <h2 id="share-title">分享「{{ store.shareMaterial.title }}」</h2>
        </div>
        <button class="icon-button" aria-label="关闭" @click="store.closeShare">
          <AppIcon name="close" :size="20" />
        </button>
      </header>
      <p class="dialog-copy">
        选择后会立即更新所有入口的可见范围。取消全部选择可恢复为仅自己可见。
      </p>
      <div class="share-list">
        <label v-for="group in store.groups" :key="group.id" class="share-option">
          <input v-model="selectedGroupIds" type="checkbox" :value="group.id" />
          <span class="share-option__icon"><AppIcon name="users" :size="19" /></span>
          <span>
            <strong>{{ group.name }}</strong>
            <small>{{ group.members.join("、") }}</small>
          </span>
          <span v-if="selectedGroupIds.includes(group.id)" class="share-option__check">
            <AppIcon name="check" :size="15" />
          </span>
        </label>
      </div>
      <div class="modal-card__actions">
        <button class="secondary-button" @click="store.closeShare">取消</button>
        <button class="primary-button" @click="save">
          更新可见范围
          <AppIcon name="share" :size="16" />
        </button>
      </div>
    </section>
  </div>
</template>
