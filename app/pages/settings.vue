<script setup lang="ts">
import type { Member, Project } from "#shared/types/board";

const toast = useToast();
const { members, refresh } = useMembers();
const { memberId, select, refresh: refreshSession } = useSession();
const { data: projects } = useFetch("/api/projects", {
  key: "projects",
  default: () => [] as Project[],
});
const archived = computed(() => projects.value.filter((project) => project.isArchived));

const newName = ref("");
const newIsEditor = ref(false);
const busy = ref(false);

async function run(action: () => Promise<void>) {
  busy.value = true;
  try {
    await action();
  } catch (error) {
    toast.add({ color: "error", title: readApiError(error).message });
  } finally {
    // 失敗したときも、画面の表示をサーバーの内容に戻す
    await Promise.all([refresh(), refreshSession()]);
    busy.value = false;
  }
}

const add = () =>
  run(async () => {
    const isFirst = members.value.length === 0;
    const member = await $fetch("/api/members", {
      method: "POST",
      body: { name: newName.value, isEditor: newIsEditor.value || isFirst, isActive: true },
    });
    if (isFirst) await select(member.id);
    toast.add({ color: "success", title: `${member.name}さんを追加しました` });
    newName.value = "";
    newIsEditor.value = false;
  });

const update = (member: Member, changes: Partial<Member>) =>
  run(async () => {
    await $fetch(`/api/members/${member.id}`, { method: "PUT", body: { ...member, ...changes } });
  });
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <h1 class="mb-5 text-2xl font-bold">メンバー管理</h1>

    <form class="mb-6 flex flex-wrap items-center gap-4" @submit.prevent="add">
      <UInput
        v-model="newName"
        placeholder="名前"
        aria-label="追加する人の名前"
        class="w-56"
        required
      />
      <UCheckbox v-if="members.length > 0" v-model="newIsEditor" label="案件を更新する人" />
      <UButton type="submit" icon="i-lucide-plus" :loading="busy">メンバーを追加</UButton>
    </form>
    <p v-if="members.length === 0" class="text-toned">
      まず自分の名前を追加してください。最初の1人は、案件を更新する人として登録されます。
    </p>

    <div v-else class="rounded border border-default bg-default">
      <div
        class="grid grid-cols-[1fr_8rem_8rem] gap-4 border-b border-default px-4 py-2 text-sm text-toned"
      >
        <span>名前</span><span>案件を更新する</span><span>有効</span>
      </div>
      <ul class="divide-y divide-slate-200">
        <li
          v-for="member in members"
          :key="member.id"
          class="grid grid-cols-[1fr_8rem_8rem] items-center gap-4 px-4 py-2"
        >
          <span :class="member.isActive ? '' : 'text-muted'">
            {{ member.name }}
            <span v-if="member.id === memberId" class="ml-1 text-sm">（自分）</span>
          </span>
          <USwitch
            :model-value="member.isEditor"
            :disabled="busy"
            :aria-label="`${member.name}が案件を更新する`"
            @update:model-value="update(member, { isEditor: $event })"
          />
          <USwitch
            :model-value="member.isActive"
            :disabled="busy"
            :aria-label="`${member.name}を有効にする`"
            @update:model-value="update(member, { isActive: $event })"
          />
        </li>
      </ul>
    </div>

    <section v-if="archived.length > 0" class="mt-8">
      <h2 class="mb-2 text-lg font-bold">アーカイブした案件</h2>
      <ul class="space-y-1">
        <li v-for="project in archived" :key="project.id">
          <NuxtLink :to="`/projects/${project.id}`" class="text-primary underline">
            {{ project.name }}
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>
