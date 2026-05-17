<script setup lang="ts">
import { UserIcon } from '@modrinth/assets'
import { ButtonStyled, defineMessages, StyledInput, useVIntl } from '@modrinth/ui'
import { ref, useTemplateRef } from 'vue'

import ModalWrapper from '@/components/ui/modal/ModalWrapper.vue'
import { create_offline_user } from '@/helpers/auth'

const emit = defineEmits<{
	created: [account: Awaited<ReturnType<typeof create_offline_user>>]
}>()

const { formatMessage } = useVIntl()
const modal = useTemplateRef('modal')
const username = ref('')
const submitting = ref(false)
const error = ref<string | null>(null)

function show() {
	username.value = ''
	error.value = null
	submitting.value = false
	modal.value?.show()
}

function hide() {
	modal.value?.hide()
}

async function submit() {
	const name = username.value.trim()
	if (!name || submitting.value) return

	submitting.value = true
	error.value = null

	try {
		const account = await create_offline_user(name)
		emit('created', account)
		hide()
	} catch (e) {
		error.value = e instanceof Error ? e.message : String(e)
	} finally {
		submitting.value = false
	}
}

defineExpose({ show, hide })

const messages = defineMessages({
	title: {
		id: 'minecraft-account.add-offline.title',
		defaultMessage: 'Offline account',
	},
	description: {
		id: 'minecraft-account.add-offline.description',
		defaultMessage:
			'Enter a username for local play. This account is not linked to Microsoft or Mojang.',
	},
	usernameLabel: {
		id: 'minecraft-account.add-offline.username-label',
		defaultMessage: 'Username',
	},
	usernamePlaceholder: {
		id: 'minecraft-account.add-offline.username-placeholder',
		defaultMessage: 'Steve',
	},
	create: {
		id: 'minecraft-account.add-offline.create',
		defaultMessage: 'Create account',
	},
})
</script>

<template>
	<ModalWrapper ref="modal" :header="formatMessage(messages.title)">
		<p class="m-0 mb-4 text-sm text-secondary">{{ formatMessage(messages.description) }}</p>
		<label class="flex flex-col gap-1 text-sm">
			<span class="text-contrast font-medium">{{ formatMessage(messages.usernameLabel) }}</span>
			<StyledInput
				v-model="username"
				:placeholder="formatMessage(messages.usernamePlaceholder)"
				:disabled="submitting"
				:maxlength="16"
				autocomplete="off"
				@keydown.enter.prevent="submit"
			/>
		</label>
		<p v-if="error" class="m-0 mt-2 text-sm text-red">{{ error }}</p>
		<div class="mt-4 flex justify-end">
			<ButtonStyled color="brand">
				<button type="button" :disabled="submitting || !username.trim()" @click="submit">
					<UserIcon />
					{{ formatMessage(messages.create) }}
				</button>
			</ButtonStyled>
		</div>
	</ModalWrapper>
</template>
