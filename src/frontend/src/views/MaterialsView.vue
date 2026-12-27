<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import AppIcon from "../components/AppIcon.vue";
import MaterialCard from "../components/MaterialCard.vue";
import { usePrototypeStore } from "../stores/prototype";
import type { MaterialType } from "../types/domain";
import {
  ALL_FILTER_LABEL,
  MATERIALS_PAGE_LABEL,
  OTHER_CATEGORY_LABEL,
  SHARED_CATEGORY_LABEL,
} from "../types/domain";

const store = usePrototypeStore();
const route = useRoute();
const query = ref("");
const selectedKey = ref<string | null>(null);
const selectedType = ref<MaterialType | null>(null);

watch(
  () => route.query.course,
  (course) => {
    selectedKey.value =
      typeof course === "string" ? (store.courseById(course)?.id ?? null) : null;
  },
  { immediate: true },
);

const typeOptions: Array<{ value: MaterialType | null; label: string }> = [
  { value: null, label: "全部类型" },
  { value: "study_material", label: "学习资料" },
  { value: "announcement", label: "课程通知" },
  { value: "assignment", label: "作业要求" },
  { value: "past_exam", label: "往年题" },
  { value: "other", label: "其他" },
];

const filteredMaterials = computed(() => {
  const keyword = query.value.trim().toLowerCase();
  return store.personalMaterials.filter((material) => {
    if (
      selectedKey.value &&
      store.personalCategoryKey(material) !== selectedKey.value
    ) {
      return false;
    }
    if (selectedType.value && material.type !== selectedType.value) {
      return false;
    }
    if (!keyword) return true;
    const foreign = !store.isOwnMaterial(material);
    const searchable = [
      material.title,
      material.description,
      store.materialCourseInfo(material).name,
      ...(foreign ? [SHARED_CATEGORY_LABEL, material.ownerName ?? ""] : []),
      ...material.tags,
    ]
      .join(" ")
      .toLowerCase();
    return searchable.includes(keyword);
  });
});

function clearFilters(): void {
  query.value = "";
  selectedKey.value = null;
  selectedType.value = null;
}
</script>

<template>
  <section class="page materials-page">
    <header class="page-header page-header--with-action">
      <div>
        <p class="eyebrow">个人整理与小组分享</p>
        <h1>{{ MATERIALS_PAGE_LABEL }}</h1>
      </div>
      <button
        class="primary-button page-header__action"
        @click="
          store.openAddMaterial({ courseId: store.courseById(selectedKey)?.id ?? null })
        "
      >
        <AppIcon name="plus" :size="17" />
        添加资料
      </button>
    </header>

    <div class="material-toolbar">
      <label class="search-field">
        <AppIcon name="search" :size="18" />
        <input v-model="query" placeholder="搜索标题、说明、课程或标签" />
        <button v-if="query" aria-label="清除搜索" @click="query = ''">
          <AppIcon name="close" :size="15" />
        </button>
      </label>
      <div class="filter-row" aria-label="课程筛选">
        <button
          class="filter-pill"
          :class="{ 'is-active': selectedKey === null }"
          @click="selectedKey = null"
        >
          {{ ALL_FILTER_LABEL }}
        </button>
        <button
          v-for="course in store.courses"
          :key="course.id"
          class="filter-pill"
          :class="{ 'is-active': selectedKey === course.id }"
          @click="selectedKey = course.id"
        >
          {{ course.shortName || course.name }}
        </button>
        <button
          class="filter-pill"
          :class="{ 'is-active': selectedKey === 'shared' }"
          @click="selectedKey = 'shared'"
        >
          {{ SHARED_CATEGORY_LABEL }}
        </button>
        <button
          class="filter-pill"
          :class="{ 'is-active': selectedKey === 'unassigned' }"
          @click="selectedKey = 'unassigned'"
        >
          {{ OTHER_CATEGORY_LABEL }}
        </button>
      </div>
    </div>

    <div class="subtoolbar">
      <div class="material-type-filters">
        <button
          v-for="option in typeOptions"
          :key="option.label"
          :class="{ 'is-active': selectedType === option.value }"
          :aria-pressed="selectedType === option.value"
          @click="selectedType = option.value"
        >
          {{ option.label }}
        </button>
      </div>
      <span>{{ filteredMaterials.length }} 条资料</span>
    </div>

    <div v-if="filteredMaterials.length" class="material-grid">
      <MaterialCard
        v-for="material in filteredMaterials"
        :key="material.id"
        :material="material"
        context="personal"
      />
    </div>
    <div v-else class="empty-state empty-state--large">
      <span class="empty-state__icon"><AppIcon name="search" :size="30" /></span>
      <h2>没有匹配的资料</h2>
      <p>换一个关键词，或清除筛选后重新查找。</p>
      <button class="secondary-button" @click="clearFilters">清除筛选</button>
    </div>
  </section>
</template>
