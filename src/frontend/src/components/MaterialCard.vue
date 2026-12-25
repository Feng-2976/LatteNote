<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { materialPreviewHeading } from "../data/materialCovers";
import { useMaterialCover } from "../composables/useMaterialCover";
import type { Material } from "../types/domain";
import { usePrototypeStore } from "../stores/prototype";
import { relativeCreatedLabel } from "../utils/date";

const props = defineProps<{
  material: Material;
  compact?: boolean;
}>();

const store = usePrototypeStore();
const cardElement = ref<HTMLElement | null>(null);
const { cover, isLoading: coverLoading } = useMaterialCover(
  computed(() => props.material),
);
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
  other: "其他",
} satisfies Record<Material["type"], string>;

let resizeObserver: ResizeObserver | undefined;

function updateGridSpan(): void {
  const card = cardElement.value;
  if (!card) return;
  const grid = card.parentElement;
  if (!grid?.classList.contains("material-grid")) return;
  const styles = getComputedStyle(grid);
  const rowSize =
    Number.parseFloat(styles.getPropertyValue("--material-row-size")) || 8;
  const rowGap = Number.parseFloat(styles.rowGap) || 0;
  const span = Math.ceil(
    (card.getBoundingClientRect().height + rowGap) / (rowSize + rowGap),
  );
  card.style.setProperty("--material-row-span", String(span));
}

onMounted(() => {
  updateGridSpan();
  if (cardElement.value) {
    resizeObserver = new ResizeObserver(updateGridSpan);
    resizeObserver.observe(cardElement.value);
  }
});

onBeforeUnmount(() => resizeObserver?.disconnect());
</script>

<template>
  <article
    ref="cardElement"
    class="material-card"
    :class="{ 'material-card--compact': compact }"
    tabindex="0"
    @click="store.openMaterial(material.id)"
    @keydown.enter="store.openMaterial(material.id)"
  >
    <div
      v-if="coverLoading"
      class="material-cover-loading"
      role="status"
      aria-live="polite"
    >
      <span class="material-loading-spinner" aria-hidden="true"></span>
      <span>加载中</span>
    </div>
    <div
      v-else-if="cover"
      class="material-cover"
      :class="`material-cover--${cover.kind}`"
    >
      <img :src="cover.src" :alt="cover.alt" />
    </div>
    <div
      v-else
      class="material-preview"
      :class="`material-preview--${material.preview.kind}`"
    >
      <span class="material-preview__eyebrow">{{ material.preview.eyebrow }}</span>
      <strong>{{ materialPreviewHeading(material) }}</strong>
      <p v-for="line in material.preview.lines" :key="line">{{ line }}</p>
      <div v-if="material.preview.kind === 'diagram'" class="preview-path">
        <span v-for="line in material.preview.lines" :key="line">{{ line }}</span>
      </div>
    </div>

    <div class="material-card__body">
      <div class="material-card__meta">
        <span>{{ typeLabels[material.type] }}</span>
        <span>{{ course?.name ?? "未归课程" }}</span>
        <span v-if="material.weekNumber">第 {{ material.weekNumber }} 周</span>
      </div>
      <h3>{{ material.title }}</h3>
      <p class="material-card__description">{{ material.description }}</p>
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
