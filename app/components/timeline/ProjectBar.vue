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
  arrangeLabels(
    props.project.milestones.flatMap(({ id, name, date }) => {
      const position = placePeriod({ startDate: date, endDate: date }, props.range);
      if (!position) return [];
      const leftPercent = position.leftPercent + position.widthPercent / 2;
      return [{ id, leftPercent, text: `${formatMonthDay(date)} ${name}` }];
    }),
  ).map((item) => ({
    ...item,
    labelStyle: {
      top: `${1.875 + item.row}rem`,
      maxWidth: `${LABEL_MAX_PX}px`,
      ...(item.isRight
        ? { right: `calc(${100 - item.leftPercent}% - 7px)` }
        : { left: `calc(${item.leftPercent}% - 7px)` }),
    },
  })),
);
const height = computed(
  () => `${2.5 + Math.max(1, ...milestones.value.map((item) => item.row + 1))}rem`,
);
const description = computed(() => {
  const period = `${props.project.startDate} 〜 ${props.project.endDate}`;
  return props.progressPercent === undefined ? period : `${period}、進捗 ${props.progressPercent}%`;
});
</script>

<template>
  <div class="relative" :style="{ height }">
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
    <template v-for="milestone in milestones" :key="milestone.id">
      <span
        class="pointer-events-none absolute top-[0.6875rem] size-3.5 -translate-x-1/2 rotate-45 border-2 border-white bg-slate-800"
        :style="{ left: `${milestone.leftPercent}%` }"
      />
      <span
        class="absolute truncate text-xs leading-4 text-toned"
        :style="milestone.labelStyle"
        :title="milestone.text"
      >
        {{ milestone.text }}
      </span>
    </template>
  </div>
</template>
