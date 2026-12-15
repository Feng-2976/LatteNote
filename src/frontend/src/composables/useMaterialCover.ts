import { computed, onBeforeUnmount, ref, watch, type Ref } from "vue";
import { materialCover } from "../data/materialCovers";
import { loadMaterialCover } from "../data/materialCoverStorage";
import type { Material } from "../types/domain";

export function useMaterialCover(
  material: Readonly<Ref<Material | null>>,
  minimumLoadingMs = 0,
) {
  const customUrl = ref("");
  const isLoading = ref(false);
  let version = 0;
  watch(
    material,
    async (item) => {
      const current = ++version;
      if (customUrl.value) URL.revokeObjectURL(customUrl.value);
      customUrl.value = "";
      isLoading.value = Boolean(item);
      if (!item) return;
      if (materialCover(item)) {
        isLoading.value = false;
        return;
      }
      const startedAt = performance.now();
      try {
        const file = await loadMaterialCover(item.id);
        if (file && current === version) {
          const objectUrl = URL.createObjectURL(file);
          customUrl.value = objectUrl;
          const image = new Image();
          image.src = objectUrl;
          const remaining = minimumLoadingMs - (performance.now() - startedAt);
          await Promise.all([
            image.decode().catch(() => undefined),
            remaining > 0
              ? new Promise((resolve) => window.setTimeout(resolve, remaining))
              : Promise.resolve(),
          ]);
        }
      } catch {
        // Keep the existing text or sample preview if local storage is unavailable.
      } finally {
        if (current === version) isLoading.value = false;
      }
    },
    { immediate: true },
  );
  onBeforeUnmount(() => {
    version++;
    if (customUrl.value) URL.revokeObjectURL(customUrl.value);
  });
  const cover = computed(() => {
    if (!material.value) return undefined;
    return customUrl.value
      ? { src: customUrl.value, alt: `${material.value.title}的封面`, kind: "photo" }
      : materialCover(material.value);
  });
  return { cover, isLoading };
}
