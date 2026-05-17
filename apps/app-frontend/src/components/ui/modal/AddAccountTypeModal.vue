<script setup lang="ts">
import { LogInIcon, UserIcon } from '@modrinth/assets'
import { ButtonStyled, defineMessages, useVIntl } from '@modrinth/ui'
import { useTemplateRef } from 'vue'

import ModalWrapper from '@/components/ui/modal/ModalWrapper.vue'

const emit = defineEmits<{
	microsoft: []
	offline: []
}>()

const { formatMessage } = useVIntl()
const modal = useTemplateRef('modal')

function show() {
	modal.value?.show()
}

function hide() {
	modal.value?.hide()
}

defineExpose({ show, hide })

const messages = defineMessages({
	title: {
		id: 'minecraft-account.add-account-type.title',
		defaultMessage: 'Add account',
	},
	microsoft: {
		id: 'minecraft-account.add-account-type.microsoft',
		defaultMessage: 'Microsoft account',
	},
	offline: {
		id: 'minecraft-account.add-account-type.offline',
		defaultMessage: 'Offline account',
	},
	description: {
		id: 'minecraft-account.add-account-type.description',
		defaultMessage: 'Choose how you want to sign in to Minecraft.',
	},
})
</script>

<template>
	<ModalWrapper ref="modal" :header="formatMessage(messages.title)">
		<p class="m-0 mb-4 text-sm text-secondary">{{ formatMessage(messages.description) }}</p>
		<div class="flex flex-col gap-2">
			<ButtonStyled color="brand" size="large" class="w-full">
				<button type="button" class="w-full" @click="emit('microsoft')">
					<LogInIcon />
					{{ formatMessage(messages.microsoft) }}
				</button>
			</ButtonStyled>
			<ButtonStyled size="large" class="w-full">
				<button type="button" class="w-full" @click="emit('offline')">
					<UserIcon />
					{{ formatMessage(messages.offline) }}
				</button>
			</ButtonStyled>
		</div>
	</ModalWrapper>
</template>
