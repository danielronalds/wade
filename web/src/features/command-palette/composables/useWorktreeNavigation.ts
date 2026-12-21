import { onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { isPreparingWorkspaceNavigation } from '@/router';
import { useSettingsStore } from '@/stores/useSettingsStore';

export const useWorktreeNavigation = () => {
  const router = useRouter();
  const settingsStore = useSettingsStore();
  const originRoute = router.currentRoute.value;
  let isMounted = true;
  let reservedTab: Window | null = null;

  const reserveWorktreeTab = () => {
    if (!settingsStore.settings.openWorktreesInNewTabs) {
      return;
    }

    reservedTab = window.open('about:blank', '_blank');
    if (reservedTab) {
      reservedTab.opener = null;
    }
  };

  const closeReservedWorktreeTab = () => {
    if (reservedTab && !reservedTab.closed) {
      reservedTab.close();
    }
    reservedTab = null;
  };

  const openWorktree = async (worktree: { workspaceId: string }) => {
    if (!isMounted || router.currentRoute.value !== originRoute || isPreparingWorkspaceNavigation()) {
      closeReservedWorktreeTab();
      return false;
    }

    const route = router.resolve({ name: 'workspace', params: { workspaceId: worktree.workspaceId } });
    if (reservedTab && !reservedTab.closed) {
      try {
        reservedTab.location.replace(new URL(route.href, window.location.href).toString());
        reservedTab = null;
        return false;
      } catch {
        closeReservedWorktreeTab();
      }
    }

    const failure = await router.push(route);
    return !failure;
  };

  onBeforeUnmount(() => {
    isMounted = false;
    closeReservedWorktreeTab();
  });

  return {
    closeReservedWorktreeTab,
    openWorktree,
    reserveWorktreeTab
  };
};
