<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from "vue";
import type { CSSProperties } from "vue";

const open = ref(false);
const label = ref("");
const tooltip = ref<HTMLDivElement>();
const position = ref<CSSProperties>({});
let timer: ReturnType<typeof setTimeout> | undefined;
const documentEvents = ["pointerdown", "contextmenu", "dragstart"];
// Window blur does not bubble, so a bubbling listener ignores element blurs.
const windowEvents: [string, boolean][] = [
  ["scroll", true], ["resize", true], ["keydown", true], ["blur", false],
];

function hide() {
  clearTimeout(timer);
  timer = undefined;
  open.value = false;
  for (const type of documentEvents) document.removeEventListener(type, hide, true);
  for (const [type, capture] of windowEvents) window.removeEventListener(type, hide, capture);
}
function clipsNothing(element: HTMLElement | null | undefined) {
  return element !== undefined && (!element || element.scrollWidth <= element.clientWidth);
}
async function reveal(anchor: HTMLElement, text: string, clipped?: HTMLElement | null) {
  timer = undefined;
  if (!anchor.isConnected || clipsNothing(clipped)
    || document.querySelector('[role="menu"], [role="dialog"]')) return hide();
  label.value = text;
  position.value = { visibility: "hidden", left: "8px", top: "8px" };
  open.value = true;
  await nextTick();
  if (!open.value || !tooltip.value) return;
  const rect = anchor.getBoundingClientRect();
  const { width, height } = tooltip.value.getBoundingClientRect();
  const below = rect.bottom + 6;
  const top = below + height > innerHeight - 8 ? rect.top - height - 6 : below;
  position.value = {
    left: `${Math.max(8, Math.min(rect.left, innerWidth - width - 8))}px`,
    top: `${Math.max(8, top)}px`,
  };
}
function show(event: PointerEvent, text: string, clipped?: HTMLElement | null) {
  hide();
  const anchor = event.currentTarget as HTMLElement | null;
  if (!anchor || !text || event.pointerType === "touch" || event.buttons > 0 || clipsNothing(clipped)) return;
  for (const type of documentEvents) document.addEventListener(type, hide, true);
  for (const [type, capture] of windowEvents) window.addEventListener(type, hide, capture);
  timer = setTimeout(() => void reveal(anchor, text, clipped), 300);
}
defineExpose({ show, hide });
onBeforeUnmount(hide);
</script>
<template>
  <Teleport to="body">
    <div v-if="open" ref="tooltip" class="name-tooltip" role="tooltip" data-testid="name-tooltip" :style="position">{{ label }}</div>
  </Teleport>
</template>
<style scoped>
.name-tooltip { position: fixed; z-index: 70; width: max-content; max-width: min(420px, calc(100vw - 16px)); padding: 6px 10px; border: 1px solid var(--border-strong); border-radius: 6px; background: var(--menu-bg); color: var(--text); box-shadow: var(--shadow); font-size: 12px; line-height: 1.5; pointer-events: none; overflow-wrap: anywhere; white-space: normal; }
</style>
