<script setup lang="ts">
import logoUrl from "@/assets/brand-logo.svg";
</script>

<template>
  <img
    class="brand-logo"
    :src="logoUrl"
    alt=""
    aria-hidden="true"
    draggable="false"
  >
</template>

<style scoped>
.brand-logo {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
