<script setup lang="ts">
import { reportStatuses } from "#shared/schemas/report";
import type { Project, WeeklyReports } from "#shared/types/board";

const today = useToday();
const { week, currentWeek } = useWeek();
const { nameOf } = useMembers();
const projects = useFetch("/api/projects", { key: "projects", default: () => [] as Project[] });
const reports = useFetch<WeeklyReports>("/api/reports", { query: { week } });

const range = computed(() => rangeAround(week.value));
const rows = computed(() =>
  projects.data.value
    .map((project) => ({
      project,
      report: reports.data.value?.reports.find((report) => report.projectId === project.id),
      // 選んだ週に入っている人だけを表示する
      team: project.assignments.filter((assignment) =>
        overlaps(assignment, { startDate: week.value, endDate: addDays(week.value, 6) }),
      ),
    }))
    .filter(({ project, report }) => isShownInWeek(project, report, week.value, currentWeek.value)),
);
const counts = computed(() =>
  [...reportStatuses.toReversed(), undefined].map((status) => ({
    status,
    count: rows.value.filter((row) => row.report?.status === status).length,
  })),
);
// 週を切り替えた直後は前の週のデータが残っているので、週が一致するまで表示しない
const isLoading = computed(
  () =>
    reports.data.value?.week !== week.value ||
    (projects.status.value === "pending" && projects.data.value.length === 0),
);
const failed = computed(() => projects.error.value ?? reports.error.value);
const retry = () => Promise.all([projects.refresh(), reports.refresh()]);
const columns = "grid grid-cols-[17rem_6.5rem_minmax(0,1fr)_17rem] gap-x-4";
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-center gap-x-8 gap-y-2">
      <h1 class="text-2xl font-bold">週次報告</h1>
      <WeekPicker />
      <ul v-if="!isLoading" class="ml-auto flex gap-6" aria-label="状態ごとの件数">
        <li v-for="item in counts" :key="item.status ?? 'none'" class="flex items-center gap-2">
          <StatusLabel :status="item.status" />
          <span class="text-xl font-bold tabular-nums">{{ item.count }}</span>
        </li>
      </ul>
    </div>

    <UAlert v-if="failed" color="error" :title="readApiError(failed).message">
      <template #actions><UButton color="error" @click="retry">読み込み直す</UButton></template>
    </UAlert>
    <p v-else-if="isLoading" class="text-toned">読み込んでいます</p>
    <UEmpty
      v-else-if="rows.length === 0"
      icon="i-lucide-folder-plus"
      title="案件がまだありません"
      description="案件名・期間・主担当だけで登録できます。"
      :actions="[{ label: '案件を追加', to: '/projects/new' }]"
    />

    <div v-else class="overflow-x-auto rounded border border-default bg-default">
      <div class="min-w-[80rem]">
        <div :class="columns" class="border-b border-default px-4 pt-2.5 text-sm text-toned">
          <span>案件と担当者</span>
          <span>状態と進捗</span>
          <TimelineHeader :range="range" :today="today" />
          <span>今週のコメント</span>
        </div>
        <ul class="divide-y divide-slate-200">
          <li
            v-for="{ project, report, team } in rows"
            :key="project.id"
            :class="columns"
            class="px-4"
          >
            <div class="py-2">
              <NuxtLink
                :to="`/projects/${project.id}`"
                class="font-bold text-highlighted hover:underline"
              >
                {{ project.name }}
              </NuxtLink>
              <p class="mt-0.5 flex flex-wrap gap-x-3 text-sm text-toned">
                <span v-for="item in team" :key="item.id" class="whitespace-nowrap">
                  {{ nameOf(item.memberId) }}
                  <span class="tabular-nums">{{ item.allocationPercent }}%</span>
                </span>
                <span v-if="team.length === 0">
                  主担当 {{ nameOf(project.ownerId) }}（この週のアサインなし）
                </span>
              </p>
            </div>
            <div class="py-2">
              <StatusLabel :status="report?.status" />
              <p v-if="report" class="text-lg leading-6 font-bold tabular-nums">
                {{ report.progressPercent }}<span class="text-sm">%</span>
              </p>
            </div>
            <TimelineTrack :range="range" :today="today" :week="week">
              <ProjectBar
                :project="project"
                :range="range"
                :progress-percent="report?.progressPercent"
              />
            </TimelineTrack>
            <p class="py-2 text-sm leading-relaxed whitespace-pre-line">{{ report?.comment }}</p>
          </li>
        </ul>
      </div>
    </div>
    <p v-if="rows.length > 0" class="mt-3 text-sm text-toned">
      棒の長さは期間、濃い部分は進捗率、◆は節目です。
    </p>
  </div>
</template>
