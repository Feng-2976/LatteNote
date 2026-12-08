<script setup lang="ts">
import AppIcon from "./AppIcon.vue";
import { usePrototypeStore } from "../stores/prototype";

const store = usePrototypeStore();
</script>

<template>
  <div class="toast-stack" aria-live="polite">
    <div
      v-for="toast in store.toasts"
      :key="toast.id"
      class="toast"
      :class="`toast--${toast.tone}`"
    >
      <AppIcon :name="toast.tone === 'error' ? 'close' : 'check'" :size="16" />
      <span>{{ toast.message }}</span>
    </div>
  </div>
</template>
