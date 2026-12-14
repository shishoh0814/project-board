<script setup lang="ts">
import type { Period } from "#shared/utils/allocation";

const props = defineProps<{ range: Period; today: string }>();

const months = computed(() =>
  monthsIn(props.range).map(({ startDate, endDate }, index) => {
    const month = Number(startDate.slice(5, 7));
    return {
      key: startDate,
      label: index === 0 || month === 1 ? `${startDate.slice(0, 4)}年${month}月` : `${month}月`,
      place: placePeriod({ startDate, endDate }, props.range),
    };
  }),
);
const todayPlace = computed(() =>
  placePeriod({ startDate: props.today, endDate: props.today }, props.range),
);
</script>

<template>
  <div class="relative h-11">
    <span
      v-for="month in months"
      :key="month.key"
      class="absolute top-0 border-l border-slate-300 pl-1.5 text-sm text-toned"
      :style="{ left: `${month.place?.leftPercent ?? 0}%` }"
    >
      {{ month.label }}
    </span>
    <span
      v-if="todayPlace"
      class="absolute bottom-0 -translate-x-1/2 rounded-sm bg-slate-800 px-1.5 text-xs leading-5 whitespace-nowrap text-white"
      :style="{ left: `${todayPlace.leftPercent + todayPlace.widthPercent / 2}%` }"
    >
      今日 {{ formatMonthDay(today) }}
    </span>
  </div>
</template>
