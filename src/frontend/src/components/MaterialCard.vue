<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import AppIcon from "./AppIcon.vue";
import { materialPreviewHeading } from "../data/materialCovers";
import { useMaterialCover } from "../composables/useMaterialCover";
import type { Material } from "../types/domain";
import {
  FOREIGN_OWNER_FALLBACK,
  OTHER_CATEGORY_LABEL,
  SHARED_CATEGORY_LABEL,
} from "../types/domain";
import { usePrototypeStore } from "../stores/prototype";
import { relativeCreatedLabel } from "../utils/date";

const props = defineProps<{
  material: Material;
  context: "personal" | "group";
  compact?: boolean;
}>();

const store = usePrototypeStore();
const cardElement = ref<HTMLElement | null>(null);
const { cover, isLoading: coverLoading } = useMaterialCover(
  computed(() => props.material),
);
const courseInfo = computed(() => store.materialCourseInfo(props.material));
const meta = computed(() => {
  const info = courseInfo.value;
  const owner = info.owner ?? FOREIGN_OWNER_FALLBACK;
  if (!store.isOwnMaterial(props.material)) {
    if (props.context === "personal") {
      return {
        slot: false,
        provenance: true,
        text: `${SHARED_CATEGORY_LABEL} · ${owner}`,
        title: `来自${owner}的分享，${
          info.key === "unassigned" ? "分享者未归课程" : `分享者课程：${info.name}`
        }`,
      };
    }
    return info.key === "unassigned"
      ? {
          slot: false,
          provenance: true,
          text: owner,
          title: `来自${owner}的分享，分享者未归课程`,
        }
      : {
          slot: false,
          provenance: true,
          text: `${owner} · ${info.name}`,
          title: `来自${owner}的课程，仅查看`,
        };
  }
  if (info.key === "unassigned") {
    return {
      slot: true,
      provenance: false,
      text: "",
      title: `${OTHER_CATEGORY_LABEL} · 可在编辑中归类`,
    };
  }
  return { slot: false, provenance: false, text: info.name, title: undefined };
});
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
        <span
          v-if="meta.slot"
          class="meta-slot"
          role="img"
          :aria-label="meta.title"
          :title="meta.title"
        >
          <AppIcon name="folder" :size="13" />
        </span>
        <span
          v-else
          :class="{ 'meta-provenance': meta.provenance }"
          :title="meta.title"
          >{{ meta.text }}</span
        >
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
