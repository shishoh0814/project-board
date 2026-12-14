<script setup lang="ts">
import type { Project } from "#shared/types/board";
import type { Placement } from "#shared/utils/timeline";

const today = useToday();
const { week } = useWeek();
const { members } = useMembers();
const { data, error, refresh } = useFetch("/api/projects", {
  key: "projects",
  default: () => [] as Project[],
});

const range = computed(() => rangeAround(week.value));
const weeks = computed(() => weeksIn(range.value));
const rows = computed(() =>
  members.value
    .filter((member) => member.isActive)
    .map((member) => {
      const items = data.value
        .filter((project) => !project.isArchived)
        .flatMap((project) =>
          project.assignments
            .filter((assignment) => assignment.memberId === member.id)
            .map((assignment) => ({
              ...assignment,
              projectId: project.id,
              name: project.name,
              place: placePeriod(assignment, range.value),
            })),
        );
      return {
        member,
        load: peakAllocationInWeek(items, week.value),
        lanes: packLanes(items.filter((item) => item.place)),
        loads: weeks.value.map((period) => ({
          key: period.startDate,
          place: placePeriod(period, range.value),
          percent: peakAllocationInWeek(items, period.startDate),
        })),
      };
    }),
);
const styleOf = (place: Placement | undefined) => ({
  left: `${place?.leftPercent ?? 0}%`,
  width: `calc(${place?.widthPercent ?? 0}% - 2px)`,
});
const columns = "grid grid-cols-[11rem_minmax(0,1fr)] gap-x-4";
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-center gap-x-8 gap-y-2">
      <h1 class="text-2xl font-bold">人別</h1>
      <WeekPicker />
    </div>

    <UAlert v-if="error" color="error" :title="readApiError(error).message">
      <template #actions><UButton color="error" @click="refresh()">読み込み直す</UButton></template>
    </UAlert>
    <UEmpty
      v-else-if="rows.length === 0"
      icon="i-lucide-user-plus"
      title="メンバーがまだいません"
      :actions="[{ label: 'メンバーを追加', to: '/settings' }]"
    />

    <div v-else class="overflow-x-auto rounded border border-default bg-default">
      <div class="min-w-[70rem]">
        <div :class="columns" class="border-b border-default px-4 pt-2.5 text-sm text-toned">
          <span>名前と選んだ週の稼働率</span>
          <TimelineHeader :range="range" :today="today" />
        </div>
        <ul class="divide-y divide-slate-200">
          <li v-for="row in rows" :key="row.member.id" :class="columns" class="px-4">
            <div class="py-2">
              <p class="font-bold">{{ row.member.name }}</p>
              <p class="text-lg leading-6 font-bold tabular-nums">
                {{ row.load }}<span class="text-sm">%</span>
                <span v-if="row.load > 100" class="ml-1.5 text-sm text-red-700">
                  <UIcon name="i-lucide-triangle-alert" class="align-[-2px]" /> 超過
                </span>
              </p>
            </div>
            <TimelineTrack :range="range" :today="today" :week="week" is-line-behind>
              <div class="relative space-y-1 py-2">
                <div v-for="(lane, index) in row.lanes" :key="index" class="relative h-6">
                  <UTooltip
                    v-for="item in lane"
                    :key="item.id"
                    :text="`${item.name}、${item.allocationPercent}%、${item.startDate} 〜 ${item.endDate}`"
                  >
                    <NuxtLink
                      :to="`/projects/${item.projectId}`"
                      class="absolute inset-y-0 truncate rounded border border-ai-300 bg-ai-100 px-2 text-sm leading-[1.375rem] text-ai-900 hover:bg-ai-200"
                      :style="styleOf(item.place)"
                    >
                      {{ item.allocationPercent }}% {{ item.name }}
                    </NuxtLink>
                  </UTooltip>
                </div>
                <div class="relative h-5" role="group" aria-label="週ごとの合計稼働率">
                  <span
                    v-for="item in row.loads"
                    :key="item.key"
                    class="absolute inset-y-0 text-center text-xs leading-5 tabular-nums"
                    :class="
                      item.percent > 100
                        ? 'rounded-sm bg-red-700 font-bold text-white'
                        : 'text-toned'
                    "
                    :style="styleOf(item.place)"
                  >
                    {{ item.percent || "" }}
                  </span>
                </div>
              </div>
            </TimelineTrack>
          </li>
        </ul>
      </div>
    </div>
    <p v-if="rows.length > 0" class="mt-3 text-sm text-toned">
      各行の一番下の数字は、週ごとの合計稼働率（%）です。100% を超える週は赤で表示します。
    </p>
  </div>
</template>
