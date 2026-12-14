<script setup lang="ts">
import type { ProjectInput } from "#shared/schemas/project";
import type { Project } from "#shared/types/board";

const route = useRoute();
const toast = useToast();
const { nameOf } = useMembers();
const path = `/api/projects/${String(route.params.id)}`;
const { data: project, error, refresh } = await useFetch<Project>(path);

const form = useTemplateRef("form");
const saving = ref(false);
const hasConflict = ref(false);
useLeaveGuard(() => Boolean(form.value?.isDirty));

const updatedAt = computed(() =>
  project.value
    ? new Date(project.value.updatedAt).toLocaleString("ja-JP", {
        timeZone: "Asia/Tokyo",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "",
);
const links = computed(() =>
  [
    { label: "Redmine を開く", url: project.value?.redmineUrl },
    { label: "GitHub を開く", url: project.value?.githubUrl },
  ].filter((link) => link.url),
);

async function save(input: ProjectInput) {
  if (!project.value) return;
  saving.value = true;
  try {
    const body = { ...input, version: project.value.version };
    project.value = await $fetch<Project>(path, { method: "PUT", body });
    hasConflict.value = false;
    toast.add({ color: "success", title: "保存しました" });
  } catch (cause) {
    const { status, message } = readApiError(cause);
    if (status === 409) hasConflict.value = true;
    else toast.add({ color: "error", title: message });
  } finally {
    saving.value = false;
  }
}

async function reload() {
  await refresh();
  hasConflict.value = false;
}
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <UAlert v-if="error" color="error" :title="readApiError(error).message" />
    <template v-else-if="project">
      <div class="mb-5">
        <h1 class="text-2xl font-bold">{{ project.name }}</h1>
        <p class="mt-1 flex flex-wrap gap-x-5 text-sm text-toned">
          <span>最終更新 {{ updatedAt }} {{ nameOf(project.updatedBy) }}</span>
          <ULink
            v-for="link in links"
            :key="link.label"
            :href="link.url ?? undefined"
            target="_blank"
            class="text-primary underline"
          >
            {{ link.label }}
          </ULink>
        </p>
      </div>
      <UAlert
        v-if="hasConflict"
        color="warning"
        class="mb-5"
        title="他の人が先に更新したため、保存していません"
        description="最新の内容を読み込むと、入力中の変更は消えます。必要な内容を控えてから読み込んでください。"
      >
        <template #actions>
          <UButton color="warning" @click="reload">最新の内容を読み込む</UButton>
        </template>
      </UAlert>
      <ProjectForm ref="form" :project="project" :saving="saving" @save="save" />
    </template>
  </div>
</template>
