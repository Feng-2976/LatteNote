<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import AppIcon from "../components/AppIcon.vue";
import MaterialCard from "../components/MaterialCard.vue";
import { usePrototypeStore } from "../stores/prototype";
import type { MaterialType } from "../types/domain";

const store = usePrototypeStore();
const route = useRoute();
const query = ref("");
const selectedCourseId = ref<string | null>(null);
const selectedType = ref<MaterialType | null>(null);

watch(
  () => route.query.course,
  (course) => {
    selectedCourseId.value =
      typeof course === "string" ? (store.courseById(course)?.id ?? null) : null;
  },
  { immediate: true },
);

const typeOptions: Array<{ value: MaterialType | null; label: string }> = [
  { value: null, label: "全部类型" },
  { value: "announcement", label: "课程通知" },
  { value: "study_material", label: "学习资料" },
  { value: "assignment", label: "作业要求" },
  { value: "past_exam", label: "往年题" },
  { value: "other", label: "其他" },
];

const filteredMaterials = computed(() => {
  const keyword = query.value.trim().toLowerCase();
  return store.materials.filter((material) => {
    if (selectedCourseId.value && material.courseId !== selectedCourseId.value) {
      return false;
    }
    if (selectedType.value && material.type !== selectedType.value) {
      return false;
    }
    if (!keyword) return true;
    const searchable = [
      material.title,
      material.description,
      store.courseById(material.courseId)?.name ?? "",
      ...material.tags,
    ]
      .join(" ")
      .toLowerCase();
    return searchable.includes(keyword);
  });
});

function clearFilters(): void {
  query.value = "";
  selectedCourseId.value = null;
  selectedType.value = null;
}
</script>

<template>
  <section class="page materials-page">
    <header class="page-header page-header--with-action">
      <div>
        <p class="eyebrow">个人整理与小组分享</p>
        <h1>课程资料</h1>
      </div>
      <button
        class="primary-button page-header__action"
        @click="store.openAddMaterial({ courseId: selectedCourseId })"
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
          :class="{ 'is-active': selectedCourseId === null }"
          @click="selectedCourseId = null"
        >
          全部课程
        </button>
        <button
          v-for="course in store.courses"
          :key="course.id"
          class="filter-pill"
          :class="{ 'is-active': selectedCourseId === course.id }"
          @click="selectedCourseId = course.id"
        >
          {{ course.shortName || course.name }}
        </button>
      </div>
    </div>

    <div class="subtoolbar">
      <div class="segmented-control material-type-filters">
        <button
          v-for="option in typeOptions"
          :key="option.label"
          :class="{ 'is-active': selectedType === option.value }"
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
      />
    </div>
    <div v-else class="empty-state empty-state--large">
      <span class="empty-state__icon"><AppIcon name="search" :size="30" /></span>
      <h2>没有匹配的资料</h2>
      <p>保留当前输入不会丢失，换一个关键词或清除筛选即可继续查找。</p>
      <button class="secondary-button" @click="clearFilters">清除筛选</button>
    </div>
  </section>
</template>
