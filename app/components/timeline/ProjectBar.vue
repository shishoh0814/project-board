<script setup lang="ts">
import type { Project } from "#shared/types/board";
import type { Period } from "#shared/utils/allocation";

/** 案件の期間。濃い部分が進捗率で、今日の線より左で終わっていれば遅れ気味と分かる */
const props = defineProps<{ project: Project; range: Period; progressPercent?: number }>();

const place = computed(() => placePeriod(props.project, props.range));
const filled = computed(() =>
  progressWithinRange(props.project, props.range, props.progressPercent ?? 0),
);
const milestones = computed(() =>
  props.project.milestones.flatMap((milestone) => {
    const day = { startDate: milestone.date, endDate: milestone.date };
    const position = placePeriod(day, props.range);
    if (!position) return [];
    const left = position.leftPercent + position.widthPercent / 2;
    // 右端に近い節目は、名前がはみ出さないよう右ぞろえにする
    const isRight = left > 88;
    const style = isRight
      ? { right: `calc(${100 - left}% - 7px)` }
      : { left: `calc(${left}% - 7px)` };
    return [{ ...milestone, isRight, style }];
  }),
);
const description = computed(() => {
  const period = `${props.project.startDate} 〜 ${props.project.endDate}`;
  return props.progressPercent === undefined ? period : `${period}、進捗 ${props.progressPercent}%`;
});
</script>

<template>
  <div class="relative h-14">
    <UTooltip v-if="place" :text="description">
      <div
        class="absolute top-2 h-5 overflow-hidden bg-ai-200"
        :class="[place.continuesBefore ? '' : 'rounded-l', place.continuesAfter ? '' : 'rounded-r']"
        :style="{ left: `${place.leftPercent}%`, width: `${place.widthPercent}%` }"
        role="img"
        :aria-label="description"
      >
        <div class="h-full bg-ai-600" :style="{ width: `${filled}%` }" />
      </div>
    </UTooltip>
    <p v-else class="pt-2 text-sm text-muted">表示範囲外（{{ description }}）</p>
    <div
      v-for="milestone in milestones"
      :key="milestone.id"
      class="pointer-events-none absolute top-2 flex flex-col"
      :class="milestone.isRight ? 'items-end' : 'items-start'"
      :style="milestone.style"
    >
      <span class="my-[3px] size-3.5 rotate-45 border-2 border-white bg-slate-800" />
      <span class="mt-0.5 text-xs whitespace-nowrap text-toned">
        {{ formatMonthDay(milestone.date) }} {{ milestone.name }}
      </span>
    </div>
  </div>
</template>
