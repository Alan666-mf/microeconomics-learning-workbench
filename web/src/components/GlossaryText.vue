<script setup lang="ts">
import { computed } from "vue";
import RichMathText from "./RichMathText.vue";
import type { GlossaryTerm } from "@/data/glossary";

const props = defineProps<{
  text: string;
  terms: GlossaryTerm[];
}>();

const emit = defineEmits<{
  select: [term: GlossaryTerm, event: MouseEvent];
}>();

interface TextPart {
  type: "text" | "term";
  value: string;
  term?: GlossaryTerm;
}

const parts = computed<TextPart[]>(() => {
  const candidates = new Map<string, GlossaryTerm>();
  for (const term of props.terms) {
    for (const alias of term.aliases) {
      const normalized = alias.trim();
      if (normalized.length < 2) {
        continue;
      }
      const current = candidates.get(normalized);
      if (!current || term.title.length > current.title.length) {
        candidates.set(normalized, term);
      }
    }
  }
  const ordered = Array.from(candidates.entries()).sort(
    ([left], [right]) => right.length - left.length
  );

  const result: TextPart[] = [];
  // Split out $...$ math segments first so alias matching never fractures LaTeX delimiters
  const segments = props.text.split(/(\$[^$]+\$)/g);
  for (const segment of segments) {
    if (!segment) {
      continue;
    }
    if (segment.startsWith("$") && segment.endsWith("$") && segment.length > 2) {
      result.push({ type: "text", value: segment });
      continue;
    }
    let cursor = 0;
    while (cursor < segment.length) {
      let bestIndex = Number.POSITIVE_INFINITY;
      let bestAlias = "";
      let bestTerm: GlossaryTerm | undefined;
      for (const [alias, term] of ordered) {
        const index = segment.indexOf(alias, cursor);
        if (
          index >= 0 &&
          (index < bestIndex ||
            (index === bestIndex && alias.length > bestAlias.length))
        ) {
          bestIndex = index;
          bestAlias = alias;
          bestTerm = term;
        }
      }

      if (!bestTerm || !Number.isFinite(bestIndex)) {
        result.push({
          type: "text",
          value: segment.slice(cursor)
        });
        break;
      }
      if (bestIndex > cursor) {
        result.push({
          type: "text",
          value: segment.slice(cursor, bestIndex)
        });
      }
      result.push({
        type: "term",
        value: bestAlias,
        term: bestTerm
      });
      cursor = bestIndex + bestAlias.length;
    }
  }
  return result;
});
</script>

<template>
  <span class="glossary-text">
    <template v-for="(part, index) in parts" :key="`${part.type}-${index}`">
      <button
        v-if="part.type === 'term' && part.term"
        type="button"
        class="inline-term"
        :data-term-id="part.term.id"
        :title="part.term.definition"
        :aria-label="`查看术语：${part.term.title}`"
        @click="emit('select', part.term, $event)"
      >
        {{ part.value }}
      </button>
      <RichMathText v-else :text="part.value" />
    </template>
  </span>
</template>

<style scoped>
.glossary-text {
  display: inline;
}

.inline-term {
  display: inline;
  padding: 0;
  color: inherit;
  background: transparent;
  border: 0;
  cursor: pointer;
  font: inherit;
  text-align: inherit;
  text-decoration-line: underline;
  text-decoration-style: dotted;
  text-decoration-thickness: 1.5px;
  text-underline-offset: 4px;
}

.inline-term:hover,
.inline-term:focus-visible {
  color: var(--forest);
  text-decoration-style: solid;
}

.inline-term:focus-visible {
  outline: 2px solid rgba(15, 92, 66, 0.35);
  outline-offset: 3px;
  border-radius: 2px;
}
</style>
