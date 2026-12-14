<script setup lang="ts">
import { projectInputSchema, type ProjectInput } from "#shared/schemas/project";
import type { Project } from "#shared/types/board";

const props = defineProps<{ project?: Project; saving: boolean }>();
const emit = defineEmits<{ save: [input: ProjectInput] }>();

const today = useToday();
const { members, nameOf } = useMembers();
const { memberId } = useSession();

interface AssignmentDraft {
  memberId?: number;
  startDate: string;
  endDate: string;
  allocationPercent?: number;
}

function initialState() {
  const project = props.project;
  return {
    name: project?.name ?? "",
    startDate: project?.startDate ?? today.value,
    endDate: project?.endDate ?? "",
    ownerId: project?.ownerId ?? memberId.value ?? undefined,
    redmineUrl: project?.redmineUrl ?? "",
    githubUrl: project?.githubUrl ?? "",
    isArchived: project?.isArchived ?? false,
    assignments: (project?.assignments ?? []).map(
      ({ id: _, ...assignment }): AssignmentDraft => assignment,
    ),
    milestones: (project?.milestones ?? []).map(({ name, date }) => ({ name, date })),
  };
}

const state = reactive(initialState());
const saved = ref(JSON.stringify(state));
const isDirty = computed(() => JSON.stringify(state) !== saved.value);

// 保存後や読み込み直しで案件が変わったら、入力欄もその内容にそろえる
watch(
  () => props.project,
  () => {
    Object.assign(state, initialState());
    saved.value = JSON.stringify(state);
  },
);
defineExpose({ isDirty });

/** 無効にした人も、すでに選ばれている場合は選択肢に残す */
function memberItems(selected?: number) {
  return members.value
    .filter((member) => member.isActive || member.id === selected)
    .map(({ id }) => ({ label: nameOf(id), value: id }));
}

function addAssignment() {
  const { startDate, endDate } = state;
  state.assignments.push({ startDate, endDate, allocationPercent: 100 });
}

function isOutside(item: AssignmentDraft) {
  return Boolean(item.startDate && item.endDate && state.endDate) && !isWithin(item, state);
}
</script>

<template>
  <UForm
    :schema="projectInputSchema"
    :state="state"
    class="space-y-8"
    @submit="emit('save', $event.data)"
  >
    <section class="grid gap-4 sm:grid-cols-2">
      <UFormField label="案件名" name="name" required class="sm:col-span-2">
        <UInput v-model="state.name" class="w-full" autofocus />
      </UFormField>
      <UFormField label="開始日" name="startDate" required>
        <UInput v-model="state.startDate" type="date" class="w-full" />
      </UFormField>
      <UFormField label="終了日" name="endDate" required>
        <UInput v-model="state.endDate" type="date" class="w-full" />
      </UFormField>
      <UFormField label="主担当" name="ownerId" required>
        <USelect
          v-model="state.ownerId"
          :items="memberItems(project?.ownerId)"
          placeholder="選んでください"
          class="w-full"
        />
      </UFormField>
    </section>

    <section>
      <h2 class="text-lg font-bold">アサイン</h2>
      <p class="mb-3 text-sm text-toned">途中で稼働率が変わる場合は、行を分けてください。</p>
      <ul class="space-y-3">
        <li v-for="(item, index) in state.assignments" :key="index">
          <div class="grid grid-cols-[1fr_auto_auto_7rem_auto] items-start gap-2">
            <UFormField :name="`assignments.${index}.memberId`">
              <USelect
                v-model="item.memberId"
                :items="memberItems(item.memberId)"
                placeholder="名前"
                aria-label="名前"
                class="w-full"
              />
            </UFormField>
            <UFormField :name="`assignments.${index}.startDate`">
              <UInput v-model="item.startDate" type="date" aria-label="アサインの開始日" />
            </UFormField>
            <UFormField :name="`assignments.${index}.endDate`">
              <UInput v-model="item.endDate" type="date" aria-label="アサインの終了日" />
            </UFormField>
            <UFormField :name="`assignments.${index}.allocationPercent`">
              <UInput
                v-model.number="item.allocationPercent"
                type="number"
                min="1"
                max="100"
                aria-label="稼働率"
              >
                <template #trailing>%</template>
              </UInput>
            </UFormField>
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              aria-label="このアサインを外す"
              @click="state.assignments.splice(index, 1)"
            />
          </div>
          <p v-if="isOutside(item)" class="mt-1 text-sm text-amber-700">
            <UIcon name="i-lucide-triangle-alert" class="align-[-2px]" />
            案件の期間からはみ出しています（このままでも保存できます）
          </p>
        </li>
      </ul>
      <UButton class="mt-3" variant="soft" icon="i-lucide-plus" @click="addAssignment">
        人を追加
      </UButton>
    </section>

    <section>
      <h2 class="mb-3 text-lg font-bold">節目</h2>
      <ul class="space-y-3">
        <li
          v-for="(item, index) in state.milestones"
          :key="index"
          class="grid grid-cols-[auto_1fr_auto] items-start gap-2"
        >
          <UFormField :name="`milestones.${index}.date`">
            <UInput v-model="item.date" type="date" aria-label="節目の日付" />
          </UFormField>
          <UFormField :name="`milestones.${index}.name`">
            <UInput
              v-model="item.name"
              placeholder="例：リリース"
              aria-label="節目の名前"
              class="w-full"
            />
          </UFormField>
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            aria-label="この節目を外す"
            @click="state.milestones.splice(index, 1)"
          />
        </li>
      </ul>
      <UButton
        class="mt-3"
        variant="soft"
        icon="i-lucide-plus"
        @click="state.milestones.push({ name: '', date: state.endDate })"
      >
        節目を追加
      </UButton>
    </section>

    <section class="grid gap-4 sm:grid-cols-2">
      <h2 class="text-lg font-bold sm:col-span-2">リンク</h2>
      <UFormField label="Redmine" name="redmineUrl">
        <UInput v-model="state.redmineUrl" placeholder="https://" class="w-full" />
      </UFormField>
      <UFormField label="GitHub" name="githubUrl">
        <UInput v-model="state.githubUrl" placeholder="https://" class="w-full" />
      </UFormField>
    </section>

    <USwitch
      v-if="project"
      v-model="state.isArchived"
      label="この案件をアーカイブする"
      description="今週以降の週次報告と、人別の画面に出なくなります。メンバー管理の画面からいつでも戻せます。"
    />

    <div class="flex items-center gap-3 border-t border-default pt-4">
      <UButton type="submit" size="lg" :loading="saving">保存する</UButton>
      <UButton to="/" size="lg" color="neutral" variant="ghost">週次報告に戻る</UButton>
      <span v-if="isDirty" class="text-sm text-toned">保存していない変更があります</span>
    </div>
  </UForm>
</template>
