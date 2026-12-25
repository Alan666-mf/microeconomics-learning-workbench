<script setup lang="ts">
import { computed } from "vue";
import FormulaText from "./FormulaText.vue";
import { plainFormulaToTex } from "@/utils/plainFormula";

const props = defineProps<{
  text: string;
}>();

interface RichPart {
  id: string;
  kind: "math" | "text";
  value: string;
}

const AUTO_FORMULA =
  /(?:[0-9A-Za-zΔα-ωΑ-Ω√½¼¾][0-9A-Za-zΔα-ωΑ-Ω_.'ᵈˢᴬᴮ₀-₉⁰-⁹¹²³√\[\]()]*)(?:\s*(?:[+\-−×÷/\u00b7]\s*[0-9A-Za-zΔα-ωΑ-Ω_.'ᵈˢᴬᴮ₀-₉⁰-⁹¹²³√\[\]()]+|\^\s*[0-9A-Za-zΔα-ωΑ-Ω().]+))*\s*(?:=|≤|≥|<|>|≈)\s*[0-9A-Za-zΔα-ωΑ-Ω_.'+\-−×÷/\u00b7^√∞≈≤≥¹²³⁴⁵⁶⁷⁸⁹⁰₀-₉ᵈˢᴬᴮ½¼¾%=|\[\]()|\s]+/g;

function appendPlainParts(parts: RichPart[], value: string, offset: number) {
  let cursor = 0;
  const matcher = new RegExp(AUTO_FORMULA.source, "g");
  for (const match of value.matchAll(matcher)) {
    const start = match.index ?? 0;
    if (start > cursor) {
      parts.push({
        id: `text-${offset}-${parts.length}`,
        kind: "text",
        value: value.slice(cursor, start)
      });
    }
    parts.push({
      id: `math-${offset}-${parts.length}`,
      kind: "math",
      value: plainFormulaToTex(match[0].trim())
    });
    cursor = start + match[0].length;
  }
  if (cursor < value.length) {
    parts.push({
      id: `text-${offset}-${parts.length}`,
      kind: "text",
      value: value.slice(cursor)
    });
  }
}

const parts = computed<RichPart[]>(() => {
  const result: RichPart[] = [];
  const sourceParts = props.text.split(/(\$[^$]+\$)/g).filter(Boolean);
  sourceParts.forEach((part, index) => {
    if (part.startsWith("$") && part.endsWith("$")) {
      result.push({
        id: `math-${index}`,
        kind: "math",
        value: part.slice(1, -1)
      });
      return;
    }
    appendPlainParts(result, part, index);
  });
  return result;
});
</script>

<template>
  <span class="rich-math-text">
    <template v-for="part in parts" :key="part.id">
      <FormulaText
        v-if="part.kind === 'math'"
        :tex="part.value"
        :label="part.value"
      />
      <template v-else>{{ part.value }}</template>
    </template>
  </span>
</template>

<style scoped>
.rich-math-text {
  display: inline;
}

.rich-math-text :deep(.formula-text) {
  margin-inline: 0.12em;
  vertical-align: baseline;
}

.rich-math-text :deep(.katex) {
  font-size: 1.02em;
}
</style>
