<script setup lang="ts">
import { computed, ref } from 'vue';
import { createRepositoryWorktree, type Worktree } from '@/api/generated/wade';
import PaletteShell from '@/features/command-palette/components/PaletteShell.vue';
import { usePaletteRequestState } from '@/features/command-palette/composables/usePaletteRequestState';
import { useWorktreeNavigation } from '@/features/command-palette/composables/useWorktreeNavigation';
import type { PaletteResult } from '@/features/command-palette/types';
import { useRepositoryWorktreeCache } from '@/features/workspaces/composables/useRepositoryWorktreeCache';
import { useWorkspaces } from '@/features/workspaces/composables/useWorkspaces';

const props = defineProps<{
  repositoryId: string;
}>();

const emit = defineEmits<{
  close: [restoreFocus?: boolean];
}>();

const { closeReservedWorktreeTab, openWorktree, reserveWorktreeTab } = useWorktreeNavigation();
const worktreeCache = useRepositoryWorktreeCache();
const { syncWorkspaces } = useWorkspaces();
const createdWorktree = ref<Worktree | undefined>();
const copyWarnings = computed(() => createdWorktree.value?.ignoredFileCopyWarnings ?? []);
const hasCopyWarnings = computed(() => copyWarnings.value.length > 0);
const {
  clearActionError,
  isActing: isCreating,
  notice,
  query,
  setActionError,
  updateQuery
} = usePaletteRequestState({
  errorTitle: 'Worktree request failed',
  warningTitle: 'Worktree created with copy warnings',
  warningMessages: copyWarnings
});

const branchName = computed(() => query.value.trim());

const paletteSummary = computed(() => {
  if (isCreating.value) {
    return `Creating worktree for ${props.repositoryId}`;
  }

  return createdWorktree.value?.workspaceId ?? props.repositoryId;
});

const createOrOpenWorktree = async () => {
  if (isCreating.value || (!createdWorktree.value && branchName.value === '')) {
    return;
  }

  isCreating.value = true;
  clearActionError();

  try {
    reserveWorktreeTab();
    let worktree = createdWorktree.value;
    if (worktree) {
      await syncWorkspaces();
    } else {
      worktree = await createRepositoryWorktree(props.repositoryId, { branchRef: branchName.value });
      worktreeCache.upsert(worktree);
      const discovery = syncWorkspaces({ afterMutation: true });
      if ((worktree.ignoredFileCopyWarnings?.length ?? 0) > 0) {
        closeReservedWorktreeTab();
        createdWorktree.value = worktree;
        query.value = '';
        return;
      }

      await discovery;
    }

    const changedWorkspace = await openWorktree(worktree);
    emit('close', !changedWorkspace);
  } catch (requestError) {
    closeReservedWorktreeTab();
    setActionError(requestError, 'Worktree request failed');
  } finally {
    isCreating.value = false;
  }
};

const paletteResults = computed<PaletteResult[]>(() => {
  if (createdWorktree.value && hasCopyWarnings.value) {
    return [
      {
        id: 'open-created-worktree',
        label: `Open ${createdWorktree.value.workspaceId}`,
        actionLabel: 'Open worktree',
        isDisabled: isCreating.value,
        run: () => {
          void createOrOpenWorktree();
        }
      }
    ];
  }

  if (branchName.value === '') {
    return [];
  }

  return [
    {
      id: 'create-worktree',
      label: branchName.value,
      actionLabel: isCreating.value ? 'Creating' : 'Create or open worktree',
      isDisabled: isCreating.value,
      run: () => {
        void createOrOpenWorktree();
      }
    }
  ];
});
</script>

<template>
  <PaletteShell
    title="Create/Open Worktree"
    :summary="paletteSummary"
    :query="query"
    search-placeholder="Type a branch name"
    results-aria-label="Worktree branch actions"
    status-message="Type a branch name"
    :results="paletteResults"
    :notice="notice"
    @update:query="updateQuery"
    @close="emit('close', $event)"
  />
</template>
