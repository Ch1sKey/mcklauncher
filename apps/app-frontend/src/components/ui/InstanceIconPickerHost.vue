<template>
	<div class="instance-icon-picker-host">
		<slot />
		<InstanceIconPickerModal ref="modal" />
	</div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef } from 'vue'

import InstanceIconPickerModal from '@/components/ui/modal/InstanceIconPickerModal.vue'
import {
	provideInstanceIconPicker,
	registerInstanceIconPicker,
	unregisterInstanceIconPicker,
} from '@/providers/instance-icon-picker'

const modal = useTemplateRef('modal')

const picker = {
	pick: () => modal.value?.show() ?? Promise.resolve(null),
}

provideInstanceIconPicker(picker)

onMounted(() => {
	registerInstanceIconPicker(picker)
})

onUnmounted(() => {
	unregisterInstanceIconPicker()
})
</script>

<style scoped>
.instance-icon-picker-host {
	display: contents;
}
</style>
