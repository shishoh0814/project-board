<script setup lang="ts">
import { reportFormSchema, reportStatuses, type ReportForm } from "#shared/schemas/report";
import type { Project, WeeklyReport } from "#shared/types/board";

const props = defineProps<{
  project: Project;
  week: string;
  report?: WeeklyReport;
  previous?: WeeklyReport;
  /** 最新の報告を読み込み直す。成功したら true */
  reload: () => Promise<boolean>;
}>();
const emit = defineEmits<{ saved: [report: WeeklyReport]; dirty: [isDirty: boolean] }>();

const toast = useToast();
const { nameOf } = useMembers();
const hasConflict = ref(false);

function initialState() {
  const source = props.report ?? props.previous;
  return {
    status: source?.status,
    progressPercent: source?.progressPercent ?? 0,
    comment: props.report?.comment ?? "",
  };
}

const state = reactive(initialState());
const loaded = ref(JSON.stringify(state));
// 入力を始めた時点の番号。ほかの案件の都合で読み込み直しても、入力中は変えない
const version = ref(props.report?.version ?? null);
const isDirty = computed(() => JSON.stringify(state) !== loaded.value);
watch(isDirty, (value) => {
  emit("dirty", value);
});

function reset() {
  Object.assign(state, initialState());
  loaded.value = JSON.stringify(state);
  version.value = props.report?.version ?? null;
  hasConflict.value = false;
}
watch([() => props.report, () => props.previous], () => {
  if (!isDirty.value) reset();
});

async function save(input: ReportForm) {
  try {
    const report = await $fetch("/api/reports", {
      method: "PUT",
      body: {
        ...input,
        projectId: props.project.id,
        weekStart: props.week,
        version: version.value,
      },
    });
    emit("saved", report);
    await nextTick();
    reset();
    toast.add({ color: "success", title: `「${props.project.name}」を保存しました` });
  } catch (cause) {
    const { status, message } = readApiError(cause);
    if (status === 409) hasConflict.value = true;
    else toast.add({ color: "error", title: message });
  }
}

async function loadLatest() {
  if (!(await props.reload())) return;
  await nextTick();
  reset();
}

const statusItems = reportStatuses.map((value) => ({ value, label: value }));
</script>

<template>
  <section
    class="rounded border border-default bg-default px-5 py-4"
    :aria-label="project.name"
    role="group"
  >
    <div class="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <h2 class="text-lg font-bold">
        <NuxtLink :to="`/projects/${project.id}`" class="hover:underline">
          {{ project.name }}
        </NuxtLink>
      </h2>
      <span class="text-sm text-toned">主担当 {{ nameOf(project.ownerId) }}</span>
      <span v-if="isDirty" class="ml-auto text-sm font-bold text-amber-700">
        保存していない変更があります
      </span>
      <span v-else-if="report" class="ml-auto text-sm text-toned">
        更新済み {{ formatDateTime(report.updatedAt) }} {{ nameOf(report.updatedBy) }}
      </span>
      <span v-else class="ml-auto text-sm font-bold text-toned">未更新</span>
    </div>

    <UAlert
      v-if="hasConflict"
      color="warning"
      class="mb-4"
      title="他の人が先に更新したため、保存していません"
      description="最新の内容を読み込むと、この案件に入力した内容は消えます。必要な内容を控えてから読み込んでください。"
    >
      <template #actions>
        <UButton color="warning" @click="loadLatest">最新の内容を読み込む</UButton>
      </template>
    </UAlert>

    <div class="grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <UForm
        :schema="reportFormSchema"
        :state="state"
        class="space-y-4"
        @submit="save($event.data)"
      >
        <div class="flex flex-wrap items-start gap-x-8 gap-y-4">
          <UFormField label="状態" name="status" required>
            <URadioGroup
              v-model="state.status"
              :items="statusItems"
              variant="card"
              orientation="horizontal"
              :ui="{ item: 'px-3 py-2 items-center' }"
            >
              <template #label="{ item }">
                <StatusLabel :status="item.value" />
              </template>
            </URadioGroup>
          </UFormField>
          <UFormField label="進捗率" name="progressPercent" required>
            <UInput
              v-model.number="state.progressPercent"
              type="number"
              min="0"
              max="100"
              size="lg"
              class="w-28"
            >
              <template #trailing>%</template>
            </UInput>
          </UFormField>
        </div>
        <UFormField label="今週の一言コメント" name="comment">
          <UTextarea v-model="state.comment" :rows="2" autoresize class="w-full" />
        </UFormField>
        <UButton type="submit" loading-auto>保存する</UButton>
      </UForm>

      <div class="border-default text-sm lg:border-l lg:pl-6">
        <template v-if="previous">
          <h3 class="font-bold">前回の報告（{{ formatMonthDay(previous.weekStart) }} の週）</h3>
          <p class="mt-1.5 flex items-center gap-3">
            <StatusLabel :status="previous.status" />
            <span class="font-bold tabular-nums">{{ previous.progressPercent }}%</span>
          </p>
          <p class="mt-1.5 leading-relaxed whitespace-pre-line">
            {{ previous.comment || "コメントなし" }}
          </p>
        </template>
        <p v-else class="text-toned">前回の報告はありません</p>
      </div>
    </div>
  </section>
</template>
