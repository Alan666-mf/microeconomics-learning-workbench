<script setup lang="ts">
defineProps<{
  caption: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}>();
</script>

<template>
  <details class="data-table">
    <summary>查看图表数据</summary>
    <div class="table-scroll">
      <table>
        <caption class="visually-hidden">{{ caption }}</caption>
        <thead>
          <tr>
            <th v-for="column in columns" :key="column" scope="col">{{ column }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, index) in rows" :key="index">
            <td v-for="(value, columnIndex) in row" :key="columnIndex">{{ value }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </details>
</template>

<style scoped>
.data-table {
  margin-top: 12px;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: 12px;
}

.data-table summary {
  padding: 10px 0 0;
  cursor: pointer;
  font-weight: 600;
}

.table-scroll {
  overflow-x: auto;
  margin-top: 10px;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 6px 7px;
  border-bottom: 1px solid var(--line);
  text-align: left;
  white-space: nowrap;
}

th {
  color: var(--ink);
  font-size: 12px;
}
</style>
