import {
  nextTick,
  onBeforeUnmount,
  ref,
  watch,
  type ComponentPublicInstance,
  type Ref,
} from "vue";

interface DialogA11yOptions {
  initialFocusSelector?: string;
  shouldRestoreFocus?: () => boolean;
}

const focusableSelector = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function useDialogA11y(
  isOpen: Readonly<Ref<boolean>>,
  close: () => void,
  options: DialogA11yOptions = {},
) {
  const dialogRef = ref<HTMLElement | null>(null);
  let restoreTarget: HTMLElement | null = null;

  function focusableElements(): HTMLElement[] {
    if (!dialogRef.value) return [];
    return Array.from(
      dialogRef.value.querySelectorAll<HTMLElement>(focusableSelector),
    ).filter((element) => element.getClientRects().length > 0);
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (!isOpen.value) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab") return;

    const elements = focusableElements();
    if (!elements.length) {
      event.preventDefault();
      dialogRef.value?.focus();
      return;
    }
    const first = elements[0];
    const last = elements[elements.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function stopListening(): void {
    document.removeEventListener("keydown", handleKeydown);
  }

  watch(
    isOpen,
    async (open, wasOpen) => {
      if (open) {
        restoreTarget =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        document.addEventListener("keydown", handleKeydown);
        await nextTick();
        const preferred = options.initialFocusSelector
          ? dialogRef.value?.querySelector<HTMLElement>(options.initialFocusSelector)
          : null;
        (preferred ?? focusableElements()[0] ?? dialogRef.value)?.focus();
        return;
      }

      if (wasOpen) {
        stopListening();
        const target = restoreTarget;
        restoreTarget = null;
        if (options.shouldRestoreFocus?.() !== false) {
          requestAnimationFrame(() => target?.focus());
        }
      }
    },
    { flush: "post" },
  );

  onBeforeUnmount(stopListening);

  function setDialogElement(element: Element | ComponentPublicInstance | null): void {
    dialogRef.value = element instanceof HTMLElement ? element : null;
  }

  return { setDialogElement };
}
