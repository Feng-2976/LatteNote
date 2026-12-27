import { createRouter, createWebHistory } from "vue-router";
import WeekView from "./views/WeekView.vue";
import MaterialsView from "./views/MaterialsView.vue";
import TasksView from "./views/TasksView.vue";
import GroupsView from "./views/GroupsView.vue";
import { MATERIALS_PAGE_LABEL } from "./types/domain";

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/",
      redirect: "/week",
    },
    {
      path: "/week",
      name: "week",
      component: WeekView,
      meta: { title: "周历" },
    },
    {
      path: "/materials",
      name: "materials",
      component: MaterialsView,
      meta: { title: MATERIALS_PAGE_LABEL },
    },
    {
      path: "/tasks",
      name: "tasks",
      component: TasksView,
      meta: { title: "待办" },
    },
    {
      path: "/groups/:groupId?",
      name: "groups",
      component: GroupsView,
      meta: { title: "小组" },
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
});
