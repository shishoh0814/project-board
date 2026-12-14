<script setup lang="ts">
import type { Project, WeeklyReport, WeeklyReports } from "#shared/types/board";

const toast = useToast();
const { week, currentWeek } = useWeek();
const { memberId } = useSession();
const projects = useFetch("/api/projects", { key: "projects", default: () => [] as Project[] });
const reports = useFetch<WeeklyReports>("/api/reports", { query: { week } });

const showAll = ref(false);
/** 保存していない入力がある案件。表示の対象から外れても、入力が消えないように残す */
const dirtyIds = ref(new Set<number>());
watch(week, () => {
  dirtyIds.value.clear();
});
const hasDirty = computed(() => dirtyIds.value.size > 0);
useLeaveGuard(
  () => hasDirty.value,
  (to) => (to.query.week ?? currentWeek.value) === week.value,
);
// 入力中は週を URL に固定し、画面を開いたまま翌週になっても入力が消えないようにする
watch(hasDirty, async (value) => {
  if (value) await navigateTo({ query: { week: week.value } }, { replace: true });
  else if (week.value === currentWeek.value) await navigateTo({ query: {} }, { replace: true });
});

const isFuture = computed(() => week.value > currentWeek.value);
// 週を切り替えた直後は前の週のデータが残っているので、週が一致するまで入力欄を出さない
const isLoaded = computed(
  () => reports.data.value?.week === week.value && projects.status.value !== "pending",
);
const allRows = computed(() =>
  projects.data.value
    .map((project) => ({
      project,
      report: reports.data.value?.reports.find((item) => item.projectId === project.id),
      previous: reports.data.value?.previous.find((item) => item.projectId === project.id),
    }))
    .filter(({ project, report }) => isShownInWeek(project, report, week.value, currentWeek.value)),
);
const rows = computed(() =>
  allRows.value.filter(
    ({ project }) =>
      showAll.value || project.ownerId === memberId.value || dirtyIds.value.has(project.id),
  ),
);
const doneCount = computed(() => rows.value.filter(({ report }) => report).length);
const failed = computed(() => projects.error.value ?? reports.error.value);
const retry = () => Promise.all([projects.refresh(), reports.refresh()]);

function setDirty(id: number, isDirty: boolean) {
  if (isDirty) dirtyIds.value.add(id);
  else dirtyIds.value.delete(id);
}

function replaceReport(saved: WeeklyReport) {
  const data = reports.data.value;
  if (data?.week !== saved.weekStart) return;
  reports.data.value = {
    ...data,
    reports: [...data.reports.filter((item) => item.projectId !== saved.projectId), saved],
  };
}

/** 失敗しても、ほかの案件に入力中の内容を残す */
async function reload() {
  try {
    const latest = await $fetch("/api/reports", { query: { week: week.value } });
    // 待っている間に週を切り替えていたら、前の週のデータで上書きしない
    if (latest.week !== week.value) return false;
    reports.data.value = latest;
    return true;
  } catch (error) {
    toast.add({ color: "error", title: readApiError(error).message });
    return false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-5xl">
    <div class="mb-4 flex flex-wrap items-center gap-x-8 gap-y-2">
      <h1 class="text-2xl font-bold">週次更新</h1>
      <WeekPicker :max="currentWeek" />
      <div class="ml-auto flex items-center gap-6">
        <span v-if="isLoaded && rows.length > 0 && !isFuture" class="font-bold tabular-nums">
          {{ rows.length }}件中 {{ doneCount }}件 更新済み
        </span>
        <USwitch v-model="showAll" label="全員の案件" />
      </div>
    </div>

    <UAlert v-if="failed" color="error" :title="readApiError(failed).message">
      <template #actions><UButton color="error" @click="retry">読み込み直す</UButton></template>
    </UAlert>
    <UAlert
      v-else-if="isFuture"
      color="neutral"
      variant="subtle"
      title="先の週はまだ更新できません"
    />
    <p v-else-if="!isLoaded" class="text-toned">読み込んでいます</p>
    <template v-else>
      <UAlert
        v-if="memberId === null"
        color="warning"
        class="mb-4"
        title="画面右上で自分の名前を選んでください"
        description="主担当の案件が表示され、保存できるようになります。"
      />
      <UAlert
        v-if="week !== currentWeek"
        color="neutral"
        variant="subtle"
        class="mb-4"
        title="過去の週を表示しています"
        description="保存すると、この週の報告が書き換わります。"
      />
      <UEmpty
        v-if="rows.length === 0 && memberId !== null"
        icon="i-lucide-folder"
        title="主担当の案件がありません"
        description="「全員の案件」に切り替えると、ほかの人の案件も更新できます。"
      />
      <div class="space-y-4">
        <ReportCard
          v-for="{ project, report, previous } in rows"
          :key="`${week}-${project.id}`"
          :project="project"
          :week="week"
          :report="report"
          :previous="previous"
          :reload="reload"
          @saved="replaceReport"
          @dirty="setDirty(project.id, $event)"
        />
      </div>
    </template>
  </div>
</template>
