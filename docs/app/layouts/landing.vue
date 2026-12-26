<script setup lang="ts">
import { Paper } from '@froq/ui'
import SiteFooter from '../components/SiteFooter.vue'
import SiteHeader from '../components/SiteHeader.vue'
</script>

<template>
  <Paper class="ui site-paper">
    <div class="site-frame">
      <SiteHeader />
      <main class="landing-main">
        <slot />
      </main>
      <SiteFooter />
    </div>
  </Paper>
</template>
