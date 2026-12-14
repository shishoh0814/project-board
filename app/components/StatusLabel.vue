<script setup lang="ts">
import type { ReportStatus } from "#shared/schemas/report";

defineProps<{ status?: ReportStatus }>();

const styles = {
  on_track: { label: "順調", icon: "i-lucide-circle-check", tone: "text-green-700" },
  at_risk: { label: "注意", icon: "i-lucide-triangle-alert", tone: "text-amber-700" },
  delayed: { label: "遅延", icon: "i-lucide-octagon-alert", tone: "text-red-700" },
} as const;
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 font-bold whitespace-nowrap"
    :class="status ? styles[status].tone : 'text-muted'"
  >
    <UIcon :name="status ? styles[status].icon : 'i-lucide-circle-dashed'" class="size-5" />
    {{ status ? styles[status].label : "未更新" }}
  </span>
</template>
