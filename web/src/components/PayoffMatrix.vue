<script setup lang="ts">
import type { PayoffMatrix } from "@/types/scene";

const props = withDefaults(defineProps<{
  matrix: PayoffMatrix;
  selectedKey?: string;
}>(), {
  selectedKey: ""
});

const emit = defineEmits<{
  selectCell: [key: string];
}>();

function cellKey(row: number, column: number): string {
  return `matrix::${row}-${column}`;
}
</script>

<template>
  <div class="matrix-wrap">
    <table>
      <caption>
        {{ matrix.rowPlayer }}选择行策略，{{ matrix.columnPlayer }}选择列策略
      </caption>
      <thead>
        <tr>
          <th scope="col">行策略 / 列策略</th>
          <th
            v-for="(strategy, columnIndex) in matrix.columnStrategies"
            :key="strategy"
            scope="col"
          >
            {{ strategy }}
            <small>列参与人 {{ columnIndex + 1 }}</small>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(rowStrategy, rowIndex) in matrix.rowStrategies"
          :key="rowStrategy"
        >
          <th scope="row">{{ rowStrategy }}</th>
          <td
            v-for="(columnStrategy, columnIndex) in matrix.columnStrategies"
            :key="columnStrategy"
            :class="{
              nash: matrix.cells.find(
                (cell) => cell.row === rowIndex && cell.column === columnIndex
            )?.nash,
            selected: props.selectedKey === cellKey(rowIndex, columnIndex)
            }"
          role="button"
          tabindex="0"
          :aria-pressed="props.selectedKey === cellKey(rowIndex, columnIndex)"
          :aria-label="`查看${rowStrategy}与${columnStrategy}的支付说明`"
          @click="emit('selectCell', cellKey(rowIndex, columnIndex))"
          @keydown.enter.prevent="emit('selectCell', cellKey(rowIndex, columnIndex))"
          @keydown.space.prevent="emit('selectCell', cellKey(rowIndex, columnIndex))"
          >
            <template
              v-for="cell in [
                matrix.cells.find(
                  (candidate) =>
                    candidate.row === rowIndex &&
                    candidate.column === columnIndex
                )
              ]"
              :key="`${rowIndex}-${columnIndex}`"
            >
              <template v-if="cell">
                <span>
                  A {{ cell.rowPayoff }}
                  <b v-if="cell.rowBest" aria-label="行参与人的最佳反应">*</b>
                </span>
                <span>
                  B {{ cell.columnPayoff }}
                  <b v-if="cell.columnBest" aria-label="列参与人的最佳反应">*</b>
                </span>
                <em v-if="cell.nash">纳什均衡</em>
              </template>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
    <p class="matrix-note">
      * 表示在对方策略给定时，该参与人的最佳反应。
    </p>
  </div>
</template>

<style scoped>
.matrix-wrap {
  max-width: 100%;
}

table {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 6px;
  font-size: 13px;
}

th:first-child {
  width: 82px;
}

caption {
  padding-bottom: 10px;
  color: var(--muted);
  text-align: left;
  font-size: 12px;
}

th,
td {
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  text-align: left;
  vertical-align: top;
  overflow-wrap: anywhere;
}

thead th {
  color: var(--muted);
  background: var(--surface-muted);
  font-size: 12px;
}

tbody th {
  color: var(--ink);
  background: var(--surface-muted);
  font-size: 13px;
}

td {
  position: relative;
  background: var(--paper-strong);
  cursor: pointer;
  outline: none;
}

td span {
  display: block;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

td span + span {
  margin-top: 4px;
  color: var(--muted);
}

td b {
  margin-left: 4px;
  color: var(--forest);
}

td em {
  display: inline-block;
  padding: 2px 6px;
  margin-top: 9px;
  color: var(--profit);
  background: var(--profit-soft);
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-style: normal;
  font-weight: 600;
}

td.nash {
  border-color: var(--profit);
  background: var(--profit-soft);
}

td:hover,
td:focus-visible,
td.selected {
  border-color: var(--forest);
  box-shadow: 0 0 0 2px rgba(24, 24, 27, 0.12);
}

.matrix-note {
  margin: 8px 0 0;
  color: var(--muted);
  font-size: 12px;
}

@media (max-width: 640px) {
  table {
    border-spacing: 4px;
    font-size: 12px;
  }

  th:first-child {
    width: 62px;
  }

  th,
  td {
    padding: 7px 6px;
  }

  thead th small {
    display: none;
  }
}
</style>
