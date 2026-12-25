import { defineStore } from "pinia";

interface UiState {
  searchOpen: boolean;
  railCollapsed: boolean;
}

const RAIL_KEY = "microecon-rail-collapsed-v1";

function readRailCollapsed(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.localStorage.getItem(RAIL_KEY) === "1";
}

export const useUiStore = defineStore("ui", {
  state: (): UiState => ({
    searchOpen: false,
    railCollapsed: readRailCollapsed()
  }),
  actions: {
    openSearch() {
      this.searchOpen = true;
    },
    closeSearch() {
      this.searchOpen = false;
    },
    toggleRail() {
      this.railCollapsed = !this.railCollapsed;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          RAIL_KEY,
          this.railCollapsed ? "1" : "0"
        );
      }
    }
  }
});
