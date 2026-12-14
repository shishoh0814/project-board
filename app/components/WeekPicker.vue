<script setup lang="ts">
/** max を渡すと、その週より先へは進めない */
const props = defineProps<{ max?: string }>();
const { week, currentWeek, setWeek } = useWeek();
</script>

<template>
  <div class="flex items-center gap-1">
    <UButton
      icon="i-lucide-chevron-left"
      color="neutral"
      variant="ghost"
      aria-label="前の週"
      @click="setWeek(addDays(week, -7))"
    />
    <span class="min-w-32 text-center font-bold tabular-nums">
      {{ formatMonthDay(week) }} 〜 {{ formatMonthDay(addDays(week, 6)) }}
    </span>
    <UButton
      icon="i-lucide-chevron-right"
      color="neutral"
      variant="ghost"
      aria-label="次の週"
      :disabled="props.max !== undefined && week >= props.max"
      @click="setWeek(addDays(week, 7))"
    />
    <UButton v-if="week !== currentWeek" variant="soft" @click="setWeek(currentWeek)">
      今週に戻る
    </UButton>
  </div>
</template>
