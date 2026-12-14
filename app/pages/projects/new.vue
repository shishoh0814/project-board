<script setup lang="ts">
import type { ProjectInput } from "#shared/schemas/project";

const toast = useToast();
const form = useTemplateRef("form");
const saving = ref(false);
const isSaved = ref(false);
useLeaveGuard(() => !isSaved.value && Boolean(form.value?.isDirty));

async function save(input: ProjectInput) {
  saving.value = true;
  try {
    await $fetch("/api/projects", { method: "POST", body: input });
    isSaved.value = true;
    toast.add({ color: "success", title: `「${input.name}」を登録しました` });
    await navigateTo("/");
  } catch (error) {
    toast.add({ color: "error", title: readApiError(error).message });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <h1 class="mb-5 text-2xl font-bold">案件を追加</h1>
    <ProjectForm ref="form" :saving="saving" @save="save" />
  </div>
</template>
