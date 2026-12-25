<script setup lang="ts">
withDefaults(
  defineProps<{
    caption: string;
    columns: string[];
    rows: Array<{
      label: string;
      values: Array<string | number>;
      tone?: "cs" | "ps" | "profit" | "tax" | "dwl" | "total";
      emphasis?: boolean;
    }>;
  }>(),
  {}
);

function formatValue(value: string | number): string {
  if (typeof value === "string") {
    return value;
  }

  return new Intl.NumberFormat("zh-CN", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 0
  }).format(value);
}
</script>

<template>
  <div class="ledger-wrap">
    <table class="ledger">
      <caption>{{ caption }}</caption>
      <thead>
        <tr>
          <th scope="col">项目</th>
          <th v-for="column in columns" :key="column" scope="col">{{ column }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.label"
          :class="{ emphasis: row.emphasis }"
          :data-tone="row.tone"
        >
          <th scope="row">
            <span class="row-dot" aria-hidden="true"></span>
            {{ row.label }}
          </th>
          <td v-for="(value, index) in row.values" :key="index" class="mono-number">
            {{ formatValue(value) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.ledger-wrap {
  overflow-x: auto;
}

.ledger {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.ledger caption {
  padding: 0 0 10px;
  color: var(--muted);
  font-size: 12px;
  text-align: left;
}

th,
td {
  padding: 8px 7px;
  border-bottom: 1px solid var(--line);
  text-align: right;
  white-space: nowrap;
}

thead th {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

thead th:first-child,
tbody th {
  text-align: left;
}

tbody th {
  font-weight: 600;
}

tr.emphasis {
  background: var(--mint-pale);
}

.row-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 7px;
  border-radius: 999px;
  background: var(--tone, var(--line-strong));
}

tr[data-tone="cs"] {
  --tone: var(--demand);
}

tr[data-tone="ps"] {
  --tone: var(--supply);
}

tr[data-tone="profit"] {
  --tone: var(--profit);
}

tr[data-tone="tax"] {
  --tone: var(--tax);
}

tr[data-tone="dwl"] {
  --tone: var(--dwl);
}

tr[data-tone="total"] {
  --tone: var(--forest);
}
</style>
