<template>
	<NewModal
		ref="modal"
		:header="formatMessage(messages.header)"
		max-width="32rem"
		:on-hide="handleHide"
	>
		<p v-if="defaultIcons.length === 0" class="m-0 mb-4 text-secondary text-sm">
			{{ formatMessage(messages.noDefaultsHint) }}
		</p>
		<div
			v-else
			class="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-[min(20rem,50vh)] overflow-y-auto p-1"
			role="listbox"
			:aria-label="formatMessage(messages.defaultIconsLabel)"
		>
			<button
				v-for="item in defaultIcons"
				:key="item.id"
				type="button"
				class="icon-tile"
				:class="{ 'icon-tile--selected': selectedDefaultId === item.id }"
				:aria-label="item.name"
				:title="item.name"
				@click="selectDefault(item)"
			>
				<img :src="item.url" :alt="item.name" class="icon-tile__image" />
			</button>
		</div>
		<template #actions>
			<div class="flex w-full flex-wrap items-center justify-end gap-2">
				<ButtonStyled type="outlined">
					<button type="button" @click="pickFromFile">
						<UploadIcon />
						{{ formatMessage(messages.uploadCustom) }}
					</button>
				</ButtonStyled>
				<ButtonStyled type="outlined">
					<button type="button" @click="cancel">
						{{ formatMessage(commonMessages.cancelButton) }}
					</button>
				</ButtonStyled>
			</div>
		</template>
	</NewModal>
</template>

<script setup lang="ts">
import { UploadIcon } from '@modrinth/assets'
import { ButtonStyled, commonMessages, defineMessages, NewModal, useVIntl } from '@modrinth/ui'
import { open } from '@tauri-apps/plugin-dialog'
import { ref } from 'vue'

import {
	listDefaultInstanceIcons,
	type DefaultInstanceIcon,
} from '@/helpers/instance-default-icons'
import type { InstanceIconPickResult } from '@/helpers/instance-icon-pick'

const { formatMessage } = useVIntl()

const messages = defineMessages({
	header: {
		id: 'app.instance.icon-picker.header',
		defaultMessage: 'Choose instance icon',
	},
	defaultIconsLabel: {
		id: 'app.instance.icon-picker.default-icons-label',
		defaultMessage: 'Default icons',
	},
	noDefaultsHint: {
		id: 'app.instance.icon-picker.no-defaults-hint',
		defaultMessage: 'No default icons yet. Upload your own image below.',
	},
	uploadCustom: {
		id: 'app.instance.icon-picker.upload-custom',
		defaultMessage: 'Upload custom image',
	},
})

const modal = ref<InstanceType<typeof NewModal>>()
const defaultIcons = listDefaultInstanceIcons()
const selectedDefaultId = ref<string | null>(null)

let resolvePick: ((result: InstanceIconPickResult | null) => void) | null = null

function settle(result: InstanceIconPickResult | null) {
	const resolve = resolvePick
	resolvePick = null
	selectedDefaultId.value = null
	resolve?.(result)
}

function closeModal() {
	modal.value?.hide()
}

function finish(result: InstanceIconPickResult | null) {
	settle(result)
	closeModal()
}

function cancel() {
	finish(null)
}

function handleHide() {
	if (resolvePick) {
		settle(null)
	}
}

function show(): Promise<InstanceIconPickResult | null> {
	return new Promise((resolve) => {
		resolvePick = resolve
		selectedDefaultId.value = null
		modal.value?.show()
	})
}

async function selectDefault(item: DefaultInstanceIcon) {
	selectedDefaultId.value = item.id
	try {
		const response = await fetch(item.url)
		if (!response.ok) {
			throw new Error(`Failed to load icon (${response.status})`)
		}

		const extension = item.id.match(/\.[a-z0-9]+$/i)?.[0] ?? '.png'
		const fileName = `${item.name.replace(/\s+/g, '-').toLowerCase() || 'icon'}${extension}`
		const bytes = new Uint8Array(await response.arrayBuffer())

		finish({ source: 'default', bytes, fileName })
	} catch (error) {
		console.error('Failed to apply default instance icon', error)
		selectedDefaultId.value = null
	}
}

async function pickFromFile() {
	const value = await open({
		multiple: false,
		filters: [
			{
				name: 'Image',
				extensions: ['png', 'jpeg', 'svg', 'webp', 'gif', 'jpg'],
			},
		],
	})

	if (!value) return

	const path = typeof value === 'string' ? value : value.path
	if (!path) return

	finish({ source: 'file', path })
}

defineExpose({
	show,
})
</script>

<style scoped lang="scss">
.icon-tile {
	display: flex;
	align-items: center;
	justify-content: center;
	aspect-ratio: 1;
	padding: 0.375rem;
	border: 2px solid transparent;
	border-radius: var(--radius-lg, 0.75rem);
	background-color: var(--color-surface-2, rgb(30 30 30));
	cursor: pointer;
	transition:
		border-color 0.15s ease,
		background-color 0.15s ease,
		transform 0.1s ease;

	&:hover {
		border-color: var(--color-surface-5, rgb(80 80 80));
		background-color: var(--color-surface-3, rgb(40 40 40));
	}

	&:active {
		transform: scale(0.96);
	}

	&--selected {
		border-color: var(--color-brand, rgb(27 217 106));
	}
}

.icon-tile__image {
	width: 100%;
	height: 100%;
	object-fit: contain;
	pointer-events: none;
}
</style>
