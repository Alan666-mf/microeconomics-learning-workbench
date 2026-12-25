<script setup lang="ts">
export type AppIconName =
  | "account"
  | "area"
  | "arrow-right"
  | "ask"
  | "bank"
  | "bookmark"
  | "book"
  | "brand"
  | "chart"
  | "check"
  | "chevron-down"
  | "chevron-left"
  | "chevron-right"
  | "chevron-up"
  | "close"
  | "copy"
  | "download"
  | "eye"
  | "eye-off"
  | "file"
  | "folder"
  | "folder-open"
  | "formula"
  | "glossary"
  | "image"
  | "info"
  | "link"
  | "menu"
  | "overview"
  | "pause"
  | "play"
  | "plus"
  | "practice"
  | "question"
  | "reset"
  | "save"
  | "search"
  | "settings"
  | "sidebar-toggle"
  | "spark"
  | "teacher"
  | "warning";

withDefaults(
  defineProps<{
    name: AppIconName;
    size?: number;
    strokeWidth?: number;
  }>(),
  {
    size: 18,
    strokeWidth: 1.8
  }
);
</script>

<template>
  <svg
    class="app-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <template v-if="name === 'brand'">
      <rect x="3.25" y="3.25" width="17.5" height="17.5" rx="4.25" />
      <path d="M8 7.25v9.5M12 7.25h4.25v4.1H12v5.4h4.25" />
    </template>
    <template v-else-if="name === 'overview'">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.4" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.4" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.4" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.4" />
    </template>
    <template v-else-if="name === 'book'">
      <path d="M3.5 5.4c2.6-1.3 5.2-1.2 8.5.5v13c-3.3-1.7-5.9-1.8-8.5-.5z" />
      <path d="M20.5 5.4c-2.6-1.3-5.2-1.2-8.5.5v13c3.3-1.7 5.9-1.8 8.5-.5z" />
      <path d="M12 5.9v13" />
    </template>
    <template v-else-if="name === 'chart'">
      <path d="M4 4.5v15h15" />
      <path d="M6.8 15.6l3.4-3.8 2.7 2.2 4.8-6" />
      <circle cx="7" cy="15.6" r=".8" fill="currentColor" stroke="none" />
      <circle cx="10.2" cy="11.8" r=".8" fill="currentColor" stroke="none" />
      <circle cx="12.9" cy="14" r=".8" fill="currentColor" stroke="none" />
      <circle cx="17.7" cy="8" r=".8" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'bank'">
      <path d="M5 4.5h11.6l3.4 3.4v11.6H5z" />
      <path d="M8.2 9.2h8.6M8.2 12.5h6.4M8.2 15.8h8.6" />
      <path d="M16.6 4.5v3.5H20" />
    </template>
    <template v-else-if="name === 'bookmark'">
      <path d="M6.5 4.2h11v16.1L12 16.7l-5.5 3.6z" />
    </template>
    <template v-else-if="name === 'practice'">
      <path d="M5 4.5h9.8A2.2 2.2 0 0 1 17 6.7v4.1" />
      <path d="M5 4.5v15h8.4M8.2 8.3h5.6M8.2 11.5h3.8" />
      <path d="M13.3 17.7l2.1 2.1 4.1-5" />
    </template>
    <template v-else-if="name === 'glossary'">
      <path d="M5 4.25h10.25A2.75 2.75 0 0 1 18 7v12H7.75A2.75 2.75 0 0 1 5 16.25z" />
      <path d="M7.75 19A2.75 2.75 0 0 1 5 16.25 2.75 2.75 0 0 1 7.75 13.5H18" />
      <path d="M8.6 7.3h5.9M8.6 10.4h4.2" />
    </template>
    <template v-else-if="name === 'ask'">
      <path d="M4 5.8A2.3 2.3 0 0 1 6.3 3.5h11.4A2.3 2.3 0 0 1 20 5.8v7.3a2.3 2.3 0 0 1-2.3 2.3H10l-4.7 4v-4H6.3A2.3 2.3 0 0 1 4 13.1z" />
      <path d="M8.1 9.2h7.8M8.1 11.8h4.8" />
      <path d="M17.1 2.2l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'search'">
      <circle cx="10.5" cy="10.5" r="6.2" />
      <path d="M15 15l4.4 4.4" />
    </template>
    <template v-else-if="name === 'chevron-left'">
      <path d="M14.7 5.3L8 12l6.7 6.7" />
    </template>
    <template v-else-if="name === 'chevron-right'">
      <path d="M9.3 5.3L16 12l-6.7 6.7" />
    </template>
    <template v-else-if="name === 'chevron-down'">
      <path d="M5.3 9.3L12 16l6.7-6.7" />
    </template>
    <template v-else-if="name === 'chevron-up'">
      <path d="M5.3 14.7L12 8l6.7 6.7" />
    </template>
    <template v-else-if="name === 'arrow-right'">
      <path d="M4 12h15M14 7l5 5-5 5" />
    </template>
    <template v-else-if="name === 'menu'">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </template>
    <template v-else-if="name === 'sidebar-toggle'">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <path d="M9.5 4.5v15" />
    </template>
    <template v-else-if="name === 'close'">
      <path d="M6 6l12 12M18 6L6 18" />
    </template>
    <template v-else-if="name === 'copy'">
      <rect x="8" y="8" width="11.5" height="11.5" rx="2.2" />
      <path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" />
    </template>
    <template v-else-if="name === 'save'">
      <path d="M5 4.5h12.4L20 7.1v12.4H5z" />
      <path d="M8.5 4.5v5h7v-5M8.5 19.5v-6h7v6" />
    </template>
    <template v-else-if="name === 'reset'">
      <path d="M4.8 8.2A8 8 0 1 1 4 14" />
      <path d="M4.5 3.8v5h5" />
    </template>
    <template v-else-if="name === 'play'">
      <path d="M8 5.4l10 6.6-10 6.6z" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'plus'">
      <path d="M12 5v14M5 12h14" />
    </template>
    <template v-else-if="name === 'pause'">
      <rect x="6.5" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none" />
      <rect x="14" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'download'">
      <path d="M12 3.8v10.7M7.6 10.5L12 14.9l4.4-4.4" />
      <path d="M4.5 17.2v2.3h15v-2.3" />
    </template>
    <template v-else-if="name === 'image'">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.2" />
      <circle cx="8.3" cy="9.2" r="1.5" />
      <path d="M4.5 16.5l4.2-4.1 3.1 2.8 2.8-3.1 4.8 4.4" />
    </template>
    <template v-else-if="name === 'eye'">
      <path d="M2.8 12s3.4-5.6 9.2-5.6 9.2 5.6 9.2 5.6-3.4 5.6-9.2 5.6S2.8 12 2.8 12z" />
      <circle cx="12" cy="12" r="2.6" />
    </template>
    <template v-else-if="name === 'eye-off'">
      <path d="M4.1 7.2C3.2 8.2 2.8 9.2 2.8 12c0 0 3.4 5.6 9.2 5.6 1.6 0 3-.4 4.2-1" />
      <path d="M8.1 5.1A10.5 10.5 0 0 1 12 6.4c5.8 0 9.2 5.6 9.2 5.6a15 15 0 0 1-2.5 3.1M3.2 3.2l17.6 17.6" />
      <path d="M10.1 10.1a2.7 2.7 0 0 0 3.8 3.8" />
    </template>
    <template v-else-if="name === 'formula'">
      <rect x="3.8" y="3.5" width="16.4" height="17" rx="2.4" />
      <path d="M7.2 8h5.2M7.2 12h3.3M14.1 13.2l3.4 4.6M17.5 13.2l-3.4 4.6" />
    </template>
    <template v-else-if="name === 'area'">
      <path d="M4.2 18.6L9.2 5.1l10.6 13.5z" />
      <path d="M7 18.6h10.4" stroke-dasharray="2.4 2.4" />
    </template>
    <template v-else-if="name === 'warning'">
      <path d="M12 3.8l9 16.3H3z" />
      <path d="M12 9v4.4" />
      <circle cx="12" cy="16.7" r=".8" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'question'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.2a2.6 2.6 0 1 1 4.3 2.7c-1 .7-1.9 1.3-1.9 2.6" />
      <circle cx="12" cy="17.1" r=".8" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'info'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 10.7v5.2" />
      <circle cx="12" cy="7.8" r=".8" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'check'">
      <path d="M4.5 12.5l4.3 4.2L19.5 6" />
    </template>
    <template v-else-if="name === 'account'">
      <circle cx="12" cy="8.1" r="3.5" />
      <path d="M4.4 20c.6-4.2 3.4-6.4 7.6-6.4s7 2.2 7.6 6.4" />
    </template>
    <template v-else-if="name === 'settings'">
      <path d="M4 6.5h7M15 6.5h5M4 12h3M11 12h9M4 17.5h9M17 17.5h3" />
      <circle cx="13" cy="6.5" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="15" cy="17.5" r="2" />
    </template>
    <template v-else-if="name === 'teacher'">
      <rect x="3.5" y="4" width="17" height="13" rx="2" />
      <path d="M7.2 13.2l3.1-3.1 2.5 2.1 4.1-5" />
      <path d="M7 20l4-3 4 3" />
      <circle cx="7.2" cy="13.2" r=".7" fill="currentColor" stroke="none" />
      <circle cx="12.8" cy="12.2" r=".7" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'file'">
      <path d="M6 3.8h8l4 4v12.4H6z" />
      <path d="M14 3.8v4.3h4M9 12h6M9 15.2h6" />
    </template>
    <template v-else-if="name === 'folder'">
      <path d="M3.5 6.2h6l1.8 2h9.2v9.7a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6z" />
      <path d="M3.5 8.2V5.6A1.6 1.6 0 0 1 5.1 4h4.5l1.8 2h7.5a1.6 1.6 0 0 1 1.6 1.6v.6" />
    </template>
    <template v-else-if="name === 'folder-open'">
      <path d="M3.5 8.2V5.6A1.6 1.6 0 0 1 5.1 4h4.5l1.8 2h7.5a1.6 1.6 0 0 1 1.6 1.6v.6" />
      <path d="M3.5 8.2h17l-2 9.7a1.6 1.6 0 0 1-1.6 1.3H5.1a1.6 1.6 0 0 1-1.6-1.6z" />
    </template>
    <template v-else-if="name === 'link'">
      <path d="M9.2 14.8l5.6-5.6M8.2 17.8l-1.1 1.1a3.3 3.3 0 0 1-4.7-4.7l3-3a3.3 3.3 0 0 1 4.7 0" />
      <path d="M15.8 6.2l1.1-1.1a3.3 3.3 0 0 1 4.7 4.7l-3 3a3.3 3.3 0 0 1-4.7 0" />
    </template>
    <template v-else-if="name === 'spark'">
      <path d="M12 3.4l1.5 4.1 4.1 1.5-4.1 1.5L12 14.6l-1.5-4.1L6.4 9l4.1-1.5z" />
      <path d="M18.2 14.6l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    </template>
  </svg>
</template>

<style scoped>
.app-icon {
  display: block;
  flex: none;
  overflow: visible;
}
</style>
