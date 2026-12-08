<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "./AppIcon.vue";
import type { Material } from "../types/domain";
import { usePrototypeStore } from "../stores/prototype";
import { relativeCreatedLabel } from "../utils/date";

const props = defineProps<{
  material: Material;
  compact?: boolean;
}>();

const store = usePrototypeStore();
const course = computed(() => store.courseById(props.material.courseId));
const groupNames = computed(() =>
  props.material.shareGroupIds
    .map((groupId) => store.groupById(groupId)?.name)
    .filter(Boolean),
);

const typeLabels = {
  assignment: "作业要求",
  announcement: "课程通知",
  study_material: "学习资料",
  past_exam: "往年题",
} satisfies Record<Material["type"], string>;
</script>

<template>
  <article
    class="material-card"
    :class="{ 'material-card--compact': compact }"
    tabindex="0"
    @click="store.openMaterial(material.id)"
    @keydown.enter="store.openMaterial(material.id)"
  >
    <div class="material-preview" :class="`material-preview--${material.preview.kind}`">
      <span class="material-preview__eyebrow">{{ material.preview.eyebrow }}</span>
      <strong>{{ material.preview.heading }}</strong>
      <p v-for="line in material.preview.lines" :key="line">{{ line }}</p>
      <div v-if="material.preview.kind === 'diagram'" class="preview-path">
        <span v-for="line in material.preview.lines" :key="line">{{ line }}</span>
      </div>
    </div>

    <div class="material-card__body">
      <div class="material-card__topline">
        <span>{{ typeLabels[material.type] }}</span>
        <button
          class="icon-button icon-button--small"
          aria-label="资料操作"
          @click.stop="store.openMaterial(material.id)"
        >
          <AppIcon name="more" :size="17" />
        </button>
      </div>
      <h3>{{ material.title }}</h3>
      <p class="material-card__description">{{ material.description }}</p>
      <div class="material-card__meta">
        <span>{{ course?.name ?? "未归课程" }}</span>
        <span v-if="material.weekNumber">第 {{ material.weekNumber }} 周</span>
      </div>
      <div class="material-card__footer">
        <div class="tag-row">
          <span v-if="groupNames.length" class="tag tag--filled">
            {{ groupNames[0] }}
            <template v-if="groupNames.length > 1"
              >+{{ groupNames.length - 1 }}</template
            >
          </span>
          <span v-else class="tag">仅自己</span>
          <span v-if="material.tags[0]" class="tag">{{ material.tags[0] }}</span>
        </div>
        <small>{{ relativeCreatedLabel(material.createdAt) }} 加入</small>
      </div>
    </div>
  </article>
</template>
