<script setup lang="ts">
import AppShell from "./components/AppShell.vue";
import AddMaterialDialog from "./components/AddMaterialDialog.vue";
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
  <DetailDrawer />
  <ShareDialog />
  <GroupDialog />
  <ToastStack />
</template>
