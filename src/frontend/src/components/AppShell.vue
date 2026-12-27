<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import AppIcon from "./AppIcon.vue";
import { useDialogA11y } from "../composables/useDialogA11y";
import { usePrototypeStore } from "../stores/prototype";
import { MATERIALS_PAGE_LABEL } from "../types/domain";

const store = usePrototypeStore();
const route = useRoute();
const router = useRouter();
const mobileMenuOpen = ref(false);
const menuTriggerButton = ref<HTMLButtonElement | null>(null);
const sidebarCloseButton = ref<HTMLButtonElement | null>(null);
watch(mobileMenuOpen, (open) => {
  void nextTick(() =>
    (open ? sidebarCloseButton.value : menuTriggerButton.value)?.focus(),
  );
});
const resetConfirmationOpen = ref(false);
const resetting = ref(false);
const { setDialogElement } = useDialogA11y(
  resetConfirmationOpen,
  () => {
    resetConfirmationOpen.value = false;
  },
  { initialFocusSelector: "[data-reset-cancel]" },
);

async function confirmReset(): Promise<void> {
  if (resetting.value) return;
  resetting.value = true;
  try {
    await store.resetDemo();
    resetConfirmationOpen.value = false;
  } finally {
    resetting.value = false;
  }
}

const navItems = [
  { label: "周历", path: "/week", icon: "calendar" },
  { label: MATERIALS_PAGE_LABEL, path: "/materials", icon: "library" },
  { label: "待办", path: "/tasks", icon: "check-square" },
];

const pageTitle = computed(() => String(route.meta.title ?? "课序"));

function isActive(path: string): boolean {
  return route.path === path || route.path.startsWith(`${path}/`);
}

function navigate(path: string): void {
  mobileMenuOpen.value = false;
  void router.push(path);
}

function openGroup(groupId: string): void {
  store.activeGroupId = groupId;
  navigate(`/groups/${groupId}`);
}
</script>

<template>
  <div class="app-shell">
    <button
      v-if="mobileMenuOpen"
      class="mobile-scrim"
      aria-label="关闭菜单"
      @click="mobileMenuOpen = false"
    />

    <aside class="sidebar" :class="{ 'sidebar--open': mobileMenuOpen }">
      <div class="sidebar__brand-row">
        <div class="brand">
          <span class="brand__mark" aria-hidden="true"></span>
          <span class="brand__wordmark">
            <span class="brand__latin" lang="en">LatteNote</span>
            <span class="brand__separator" aria-hidden="true">·</span>
            <span class="brand__name">课序</span>
          </span>
        </div>
        <button
          ref="sidebarCloseButton"
          class="icon-button sidebar__close"
          aria-label="关闭菜单"
          @click="mobileMenuOpen = false"
        >
          <AppIcon name="close" :size="18" />
        </button>
      </div>
      <p class="sidebar__term">2026 秋季学期</p>

      <nav class="primary-nav" aria-label="主要导航">
        <button
          v-for="item in navItems"
          :key="item.path"
          class="nav-item"
          :class="{ 'nav-item--active': isActive(item.path) }"
          @click="navigate(item.path)"
        >
          <AppIcon :name="item.icon" :size="19" />
          <span>{{ item.label }}</span>
        </button>
      </nav>

      <section class="sidebar__groups" aria-labelledby="groups-heading">
        <p id="groups-heading" class="section-label">我的小组</p>
        <button
          v-for="group in store.groups"
          :key="group.id"
          class="nav-item nav-item--group"
          :class="{ 'nav-item--active': route.params.groupId === group.id }"
          @click="openGroup(group.id)"
        >
          <AppIcon name="users" :size="18" />
          <span>{{ group.name }}</span>
        </button>
        <button
          class="outline-button sidebar__group-action"
          @click="store.groupDialogOpen = true"
        >
          <AppIcon name="plus" :size="16" />
          创建 / 加入小组
        </button>
      </section>

      <div class="sidebar__footer">
        <button
          class="profile-button"
          @click="store.showToast('个人空间将在下一阶段接入')"
        >
          <span class="profile-button__avatar">陈</span>
          <span>
            <strong>陈同学</strong>
            <small>个人空间</small>
          </span>
          <AppIcon name="chevron-right" :size="16" />
        </button>
        <button class="reset-button" @click="resetConfirmationOpen = true">
          <AppIcon name="reset" :size="15" />
          重置演示数据
        </button>
      </div>
    </aside>

    <main class="app-main">
      <header class="mobile-topbar">
        <button
          ref="menuTriggerButton"
          class="icon-button"
          aria-label="打开菜单"
          @click="mobileMenuOpen = true"
        >
          <AppIcon name="menu" :size="22" />
        </button>
        <strong>{{ pageTitle }}</strong>
        <button
          v-if="route.name === 'week'"
          class="mobile-add"
          aria-label="管理课程"
          @click="store.openCourseDialog()"
        >
          <span>管理课程</span>
        </button>
      </header>
      <div class="page-scroll">
        <slot />
      </div>
    </main>
  </div>
  <div v-if="resetConfirmationOpen" class="modal-layer">
    <button
      class="modal-scrim"
      aria-label="关闭重置确认"
      @click="resetConfirmationOpen = false"
    />
    <section
      :ref="setDialogElement"
      class="modal-card reset-confirmation"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-confirm-title"
      aria-describedby="reset-confirm-description"
      tabindex="-1"
    >
      <h2 id="reset-confirm-title">重置演示数据？</h2>
      <p id="reset-confirm-description">
        当前浏览器中新增或修改的课程、资料、待办、评论和小组将被清除。
      </p>
      <div class="modal-card__actions">
        <button
          class="secondary-button"
          data-reset-cancel
          @click="resetConfirmationOpen = false"
        >
          取消
        </button>
        <button class="primary-button" :disabled="resetting" @click="confirmReset">
          确认重置
        </button>
      </div>
    </section>
  </div>
</template>
