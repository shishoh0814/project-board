<script setup lang="ts">
import type { Period } from "#shared/utils/allocation";

/** 月の区切り、選択中の週、今日の線を敷いた背景。中身はスロットに置く */
const props = defineProps<{
  range: Period;
  today: string;
  week: string;
  /** 棒の中に文字があるときは、今日の線を棒の背面に置いて読みやすくする */
  isLineBehind?: boolean;
}>();

const months = computed(() =>
  monthsIn(props.range).map((month) => placePeriod(month, props.range)),
);
const weekPlace = computed(() =>
  placePeriod({ startDate: props.week, endDate: addDays(props.week, 6) }, props.range),
);
const todayPlace = computed(() =>
  placePeriod({ startDate: props.today, endDate: props.today }, props.range),
);
</script>

<template>
  <div class="relative h-full">
    <div class="pointer-events-none absolute inset-0" aria-hidden="true">
      <div
        v-if="weekPlace"
        class="absolute inset-y-0 bg-ai-50"
        :style="{ left: `${weekPlace.leftPercent}%`, width: `${weekPlace.widthPercent}%` }"
      />
      <div
        v-for="(month, index) in months"
        :key="index"
        class="absolute inset-y-0 border-l border-slate-200"
        :style="{ left: `${month?.leftPercent ?? 0}%` }"
      />
    </div>
    <div class="relative z-[5]"><slot /></div>
    <div
      v-if="todayPlace"
      class="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-slate-800"
      :class="isLineBehind ? 'z-0' : 'z-10'"
      :style="{ left: `${todayPlace.leftPercent + todayPlace.widthPercent / 2}%` }"
      aria-hidden="true"
    />
  </div>
</template>
