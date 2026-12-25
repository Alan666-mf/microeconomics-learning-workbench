import { onBeforeUnmount, watch } from "vue";
import { useRouter, type LocationQueryValue } from "vue-router";

export function queryNumber(
  value: LocationQueryValue | LocationQueryValue[] | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (Array.isArray(value) || value === null || value === undefined) {
    return fallback;
  }
  const trimmed = String(value).trim();
  if (!trimmed) {
    return fallback;
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, parsed));
}

export function useSceneQuery(
  path: string,
  readValues: () => Record<string, number>
) {
  const router = useRouter();
  let timer: ReturnType<typeof setTimeout> | undefined;

  watch(
    readValues,
    (values) => {
      if (timer) {
        clearTimeout(timer);
      }

      timer = setTimeout(() => {
        const query = Object.fromEntries(
          Object.entries(values).map(([key, value]) => [key, String(value)])
        );
        void router.replace({ path, query });
      }, 220);
    },
    { deep: true }
  );

  onBeforeUnmount(() => {
    if (timer) {
      clearTimeout(timer);
    }
  });
}
