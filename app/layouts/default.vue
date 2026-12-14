<script setup lang="ts">
useTodayClock();
const { members } = useMembers();
const { memberId, select } = useSession();
const toast = useToast();

const links = [
  { label: "週次報告", to: "/" },
  { label: "週次更新", to: "/update" },
  { label: "人別", to: "/members" },
  { label: "メンバー管理", to: "/settings" },
];
const editors = computed(() =>
  members.value
    .filter((member) => member.isEditor && member.isActive)
    .map(({ id, name }) => ({ label: name, value: id })),
);

async function changeEditor(id: number) {
  try {
    await select(id);
  } catch (error) {
    toast.add({ color: "error", title: readApiError(error).message });
  }
}
</script>

<template>
  <div class="min-h-dvh bg-slate-50">
    <header class="border-b border-default bg-default">
      <div class="flex flex-wrap items-center gap-x-8 gap-y-2 px-6 py-2.5">
        <NuxtLink to="/" class="text-lg font-bold text-ai-800">案件ボード</NuxtLink>
        <nav class="flex gap-1" aria-label="メイン">
          <NuxtLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="rounded px-3 py-1.5 text-toned hover:bg-elevated"
            exact-active-class="bg-ai-50 font-bold text-ai-800"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
        <div class="ml-auto flex items-center gap-3">
          <USelect
            v-if="editors.length > 0"
            :model-value="memberId ?? undefined"
            :items="editors"
            placeholder="自分の名前を選ぶ"
            icon="i-lucide-user"
            aria-label="更新する人の名前"
            class="w-48"
            @update:model-value="changeEditor"
          />
          <UButton to="/projects/new" icon="i-lucide-plus">案件を追加</UButton>
        </div>
      </div>
    </header>
    <main class="px-6 py-5">
      <slot />
    </main>
  </div>
</template>
