<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import type { GlossaryTerm } from "@/data/glossary";
import AppIcon from "./AppIcon.vue";
import FormulaText from "./FormulaText.vue";
import RichMathText from "./RichMathText.vue";
import { plainFormulaToTex } from "@/utils/plainFormula";

const props = defineProps<{
  term: GlossaryTerm;
  anchor: { left: number; top: number; right: number; bottom: number };
  fromPath: string;
}>();

const emit = defineEmits<{
  close: [];
}>();

const viewportWidth = ref(
  typeof window !== "undefined" ? window.innerWidth : 1280
);
const viewportHeight = ref(
  typeof window !== "undefined" ? window.innerHeight : 800
);

function syncViewport() {
  viewportWidth.value = window.innerWidth;
  viewportHeight.value = window.innerHeight;
}

const popoverStyle = computed(() => {
  const width = Math.min(370, viewportWidth.value - 24);
  const desiredLeft =
    props.anchor.left + (props.anchor.right - props.anchor.left) / 2 - width / 2;
  const left = Math.min(
    Math.max(12, desiredLeft),
    viewportWidth.value - width - 12
  );
  const estimatedHeight = 380;
  const below = props.anchor.bottom + 9;
  const top =
    below + estimatedHeight < viewportHeight.value
      ? below
      : Math.max(12, props.anchor.top - estimatedHeight);
  return {
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`
  };
});

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    emit("close");
  }
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  window.addEventListener("resize", syncViewport, { passive: true });
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  window.removeEventListener("resize", syncViewport);
});
</script>

<template>
  <Teleport to="body">
    <button
      type="button"
      class="term-preview-backdrop"
      tabindex="-1"
      aria-label="关闭术语预览"
      @click="emit('close')"
    />
    <section
      class="term-preview"
      role="dialog"
      aria-modal="false"
      :aria-label="`${term.title}术语预览`"
      :style="popoverStyle"
      @click.stop
    >
      <header>
        <div>
          <p>术语预览</p>
          <h2>{{ term.title }}</h2>
          <span v-if="term.english">
            <RichMathText :text="term.english" />
          </span>
        </div>
        <button
          type="button"
          class="close-button"
          aria-label="关闭术语预览"
          @click="emit('close')"
        >
          <AppIcon name="close" :size="16" />
        </button>
      </header>
      <p class="term-definition"><RichMathText :text="term.definition" /></p>
      <div v-if="term.formulas.length" class="formula-line">
        <span>公式与记号</span>
        <FormulaText
          v-for="formula in term.formulas.slice(0, 3)"
          :key="formula"
          :tex="plainFormulaToTex(formula)"
          :label="formula"
        />
      </div>
      <footer>
        <span>{{ term.chapterTitle }}</span>
        <RouterLink
          :to="{
            name: 'glossary-term',
            params: { termId: term.id },
            query: { from: fromPath }
          }"
        >
          查看详细解析
          <span aria-hidden="true">→</span>
        </RouterLink>
      </footer>
    </section>
  </Teleport>
</template>

<style scoped>
.term-preview-backdrop {
  position: fixed;
  z-index: 180;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  background: transparent;
  border: 0;
  cursor: default;
}

.term-preview {
  position: fixed;
  z-index: 181;
  display: grid;
  gap: 11px;
  max-height: min(420px, calc(100dvh - 24px));
  overflow-y: auto;
  padding: 15px;
  color: var(--ink);
  background: var(--paper-strong);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
}

@media (prefers-reduced-motion: no-preference) {
  .term-preview {
    animation: term-preview-in 180ms var(--ease-out) both;
  }
}

@keyframes term-preview-in {
  from {
    opacity: 0;
    transform: translateY(5px) scale(0.985);
  }
}

.term-preview header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 9px;
  border-bottom: 1px solid var(--line);
}

.term-preview header p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.term-preview h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  line-height: 1.25;
}

.term-preview header span {
  display: block;
  margin-top: 3px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
}

.close-button {
  display: grid;
  width: 32px;
  height: 32px;
  flex: none;
  place-items: center;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  font-size: 20px;
  transition:
    color 140ms ease,
    background-color 140ms ease,
    transform 150ms var(--ease-out);
}

.close-button:hover {
  color: var(--ink);
  background: var(--surface-muted);
  transform: rotate(4deg);
}

.term-definition {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.68;
}

.formula-line {
  display: grid;
  gap: 5px;
  padding: 8px 10px;
  background: var(--surface-muted);
  border-radius: var(--radius-sm);
}

.formula-line > span {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.formula-line code {
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.term-preview footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 9px;
  border-top: 1px solid var(--line);
}

.term-preview footer > span {
  color: var(--muted);
  font-size: 12px;
}

.term-preview footer a {
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 650;
}

@media (max-width: 620px) {
  .term-preview {
    top: auto !important;
    right: 12px;
    bottom: 12px;
    left: 12px !important;
    width: auto !important;
    max-height: min(68dvh, 520px);
  }
}
</style>
