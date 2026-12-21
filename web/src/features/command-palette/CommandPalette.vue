<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import ActiveWorkspacePalette from '@/features/command-palette/components/ActiveWorkspacePalette.vue';
import GeneralCommandPalette from '@/features/command-palette/components/GeneralCommandPalette.vue';
import RemoteRepositoryPalette from '@/features/command-palette/components/RemoteRepositoryPalette.vue';
import WorkspacePalette from '@/features/command-palette/components/WorkspacePalette.vue';
import CreateWorktreePalette from '@/features/command-palette/components/worktrees/CreateWorktreePalette.vue';
import RemoteWorktreePalette from '@/features/command-palette/components/worktrees/RemoteWorktreePalette.vue';
import RemoveWorktreePalette from '@/features/command-palette/components/worktrees/RemoveWorktreePalette.vue';
import WorktreePalette from '@/features/command-palette/components/worktrees/WorktreePalette.vue';
import { useCommandPaletteKeyboardShortcuts } from '@/features/command-palette/composables/useCommandPaletteKeyboardShortcuts';
import { useRepositoryWorktreeCache } from '@/features/workspaces/composables/useRepositoryWorktreeCache';
import { useWorkspaceDetailsStore } from '@/stores/useWorkspaceDetailsStore';

const PaletteModes = {
  Workspaces: 'workspaces',
  ActiveWorkspaces: 'active-workspaces',
  Commands: 'commands',
  RemoteRepository: 'remote-repository',
  CreateWorktree: 'create-worktree',
  RemoteWorktree: 'remote-worktree',
  RemoveWorktree: 'remove-worktree',
  Worktrees: 'worktrees'
} as const;

type PaletteMode = (typeof PaletteModes)[keyof typeof PaletteModes];

const isOpen = defineModel<boolean>('open', { required: true });
const route = useRoute();
const workspaceDetailsStore = useWorkspaceDetailsStore();
const activePalette = ref<PaletteMode | undefined>();
const worktreeCache = useRepositoryWorktreeCache();
const currentWorkspaceId = computed(() => (route.name === 'workspace' ? String(route.params.workspaceId ?? '') : ''));
const currentRepositoryId = computed(() =>
  currentWorkspaceId.value === ''
    ? ''
    : (workspaceDetailsStore.getWorkspaceDetails(currentWorkspaceId.value)?.repositoryId ?? '')
);
const worktreeModes: readonly PaletteMode[] = [
  PaletteModes.CreateWorktree,
  PaletteModes.RemoteWorktree,
  PaletteModes.RemoveWorktree,
  PaletteModes.Worktrees
];
let previouslyFocusedElement: HTMLElement | null = null;

const openPalette = (mode: PaletteMode) => {
  if (!activePalette.value) {
    previouslyFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  activePalette.value = mode;
  isOpen.value = true;
};

const closePalette = (restoreFocus = true) => {
  if (!activePalette.value) {
    return;
  }

  activePalette.value = undefined;
  isOpen.value = false;
  const element = previouslyFocusedElement;
  previouslyFocusedElement = null;
  if (restoreFocus && element) {
    void nextTick(() => {
      if (!activePalette.value && element.isConnected) {
        element.focus();
      }
    });
  }
};

const openRepositoryWorktreePalette = (mode: PaletteMode) => {
  if (currentRepositoryId.value === '') {
    return false;
  }

  openPalette(mode);
  return true;
};

watch([() => route.fullPath, currentRepositoryId], ([path], [previousPath]) => {
  if (activePalette.value && worktreeModes.includes(activePalette.value)) {
    closePalette(path === previousPath);
  }
});

watch(
  currentRepositoryId,
  (repositoryId, previousRepositoryId) => {
    if (repositoryId === '' || repositoryId === previousRepositoryId) {
      return;
    }

    void worktreeCache.refresh(repositoryId);
  },
  { immediate: true }
);

useCommandPaletteKeyboardShortcuts({
  openWorktreePicker: () => openRepositoryWorktreePalette(PaletteModes.Worktrees),
  openActiveWorkspacePicker: () => openPalette(PaletteModes.ActiveWorkspaces),
  openCommandPalette: () => openPalette(PaletteModes.Commands),
  openWorkspacePicker: () => openPalette(PaletteModes.Workspaces)
});
</script>

<template>
  <WorkspacePalette v-if="activePalette === PaletteModes.Workspaces" @close="closePalette" />
  <ActiveWorkspacePalette v-if="activePalette === PaletteModes.ActiveWorkspaces" @close="closePalette" />
  <GeneralCommandPalette
    v-if="activePalette === PaletteModes.Commands"
    @close="closePalette"
    @open-workspace-picker="openPalette(PaletteModes.Workspaces)"
    @open-active-workspace-picker="openPalette(PaletteModes.ActiveWorkspaces)"
    @open-remote-repository-picker="openPalette(PaletteModes.RemoteRepository)"
    @open-create-worktree="openRepositoryWorktreePalette(PaletteModes.CreateWorktree)"
    @open-remote-worktree-picker="openRepositoryWorktreePalette(PaletteModes.RemoteWorktree)"
    @open-remove-worktree="openRepositoryWorktreePalette(PaletteModes.RemoveWorktree)"
    @open-worktree-picker="openRepositoryWorktreePalette(PaletteModes.Worktrees)"
  />
  <RemoteRepositoryPalette v-if="activePalette === PaletteModes.RemoteRepository" @close="closePalette" />
  <CreateWorktreePalette
    v-if="activePalette === PaletteModes.CreateWorktree"
    :repository-id="currentRepositoryId"
    @close="closePalette"
  />
  <RemoteWorktreePalette
    v-if="activePalette === PaletteModes.RemoteWorktree"
    :repository-id="currentRepositoryId"
    @close="closePalette"
  />
  <RemoveWorktreePalette
    v-if="activePalette === PaletteModes.RemoveWorktree"
    :repository-id="currentRepositoryId"
    @close="closePalette"
  />
  <WorktreePalette
    v-if="activePalette === PaletteModes.Worktrees"
    :repository-id="currentRepositoryId"
    :current-workspace-id="currentWorkspaceId"
    @close="closePalette"
  />
</template>
