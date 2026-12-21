import {
  createRouter,
  createWebHistory,
  type RouteLocationNormalized,
  type RouteLocationNormalizedLoaded
} from 'vue-router';
import { useWorkspaceSessionStore } from '@/stores/useWorkspaceSessionStore';
import HomeView from '@/views/home/HomeView.vue';
import SettingsView from '@/views/settings/SettingsView.vue';
import WorkspaceView from '@/views/workspace/WorkspaceView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView
    },
    {
      path: '/settings',
      name: 'settings',
      component: SettingsView
    },
    {
      path: '/workspaces/:workspaceId',
      name: 'workspace',
      component: WorkspaceView,
      props: (route) => ({
        workspaceId: String(route.params.workspaceId)
      })
    }
  ]
});

let pendingWorkspaceNavigation: { from: RouteLocationNormalizedLoaded; to: RouteLocationNormalized } | undefined;

export const isPreparingWorkspaceNavigation = () => pendingWorkspaceNavigation?.from === router.currentRoute.value;

router.beforeResolve(async (to, from) => {
  if (to.name !== 'workspace') {
    return;
  }

  const workspaceId = String(to.params.workspaceId ?? '');
  pendingWorkspaceNavigation = { from, to };
  try {
    await useWorkspaceSessionStore().prepareWorkspaceSession(workspaceId);
  } finally {
    if (pendingWorkspaceNavigation?.to === to) {
      pendingWorkspaceNavigation = undefined;
    }
  }
});
