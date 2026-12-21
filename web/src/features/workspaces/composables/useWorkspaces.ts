import { createSharedComposable, useStorage } from '@vueuse/core';
import { readonly, ref } from 'vue';
import { listWorkspaces, type WorkspaceSummary } from '@/api/generated/wade';

const workspacesStorageKey = 'wade:workspaces';

export const useWorkspaces = createSharedComposable(() => {
  const storedWorkspaces = useStorage<WorkspaceSummary[]>(workspacesStorageKey, [], localStorage);

  const workspaces = readonly(storedWorkspaces);
  const isSyncing = ref(false);
  const error = ref('');

  let syncRequest: Promise<WorkspaceSummary[] | undefined> | undefined;
  let syncGeneration = 0;

  const syncWorkspaces = ({ afterMutation = false } = {}) => {
    if (afterMutation) {
      syncGeneration += 1;
    }

    if (syncRequest) {
      return syncRequest;
    }

    isSyncing.value = true;
    error.value = '';

    syncRequest = (async () => {
      try {
        while (true) {
          const requestGeneration = syncGeneration;
          try {
            const { items } = await listWorkspaces();
            if (requestGeneration !== syncGeneration) {
              continue;
            }

            const nextWorkspaces = sortWorkspaces(items);
            storedWorkspaces.value = nextWorkspaces;
            return nextWorkspaces;
          } catch (requestError) {
            if (requestGeneration !== syncGeneration) {
              continue;
            }

            error.value = requestError instanceof Error ? requestError.message : 'Workspace request failed';
            return undefined;
          }
        }
      } finally {
        isSyncing.value = false;
        syncRequest = undefined;
      }
    })();

    return syncRequest;
  };

  return {
    error: readonly(error),
    isSyncing: readonly(isSyncing),
    workspaces,
    syncWorkspaces
  };
});

const sortWorkspaces = (workspaces: WorkspaceSummary[]): WorkspaceSummary[] =>
  [...workspaces].sort(
    (firstWorkspace, secondWorkspace) =>
      firstWorkspace.name.localeCompare(secondWorkspace.name) || firstWorkspace.id.localeCompare(secondWorkspace.id)
  );
