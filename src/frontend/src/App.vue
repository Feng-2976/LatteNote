<script setup lang="ts">
import AppShell from "./components/AppShell.vue";
import AddMaterialDialog from "./components/AddMaterialDialog.vue";
import CourseDialog from "./components/CourseDialog.vue";
import DetailDrawer from "./components/DetailDrawer.vue";
import GroupDialog from "./components/GroupDialog.vue";
import ShareDialog from "./components/ShareDialog.vue";
import ToastStack from "./components/ToastStack.vue";
</script>

<template>
  <AppShell>
    <RouterView />
  </AppShell>
  <AddMaterialDialog />
  <CourseDialog />
  <DetailDrawer />
  <ShareDialog />
  <GroupDialog />
  <ToastStack />
</template>
