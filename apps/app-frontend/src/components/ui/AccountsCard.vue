<template>
	<div
		v-if="accounts.length === 0"
		class="flex flex-col gap-3 bg-button-bg border border-solid border-surface-5 rounded-xl p-3 mt-2"
	>
		<span>{{ formatMessage(messages.notSignedIn) }}</span>
		<ButtonStyled color="brand">
			<button color="primary" :disabled="loginDisabled" @click="beginAddAccount()">
				<LogInIcon v-if="!loginDisabled" />
				<SpinnerIcon v-else class="animate-spin" />
				{{ formatMessage(offlineDevModEnabled ? messages.addAccount : messages.signInToMinecraft) }}
			</button>
		</ButtonStyled>
	</div>
	<Accordion
		v-else
		class="w-full mt-2 bg-button-bg border border-solid border-surface-5 rounded-xl overflow-clip"
		button-class="button-base w-full bg-transparent px-3 py-2 border-0 cursor-pointer"
		:open-by-default="false"
	>
		<template #title>
			<div class="flex gap-2 w-full min-w-0">
				<Avatar
					size="36px"
					:src="
						selectedAccount
							? avatarUrl
							: 'https://launcher-files.modrinth.com/assets/steve_head.png'
					"
				/>
				<div class="flex flex-col items-start w-full min-w-0">
					<span class="truncate w-full text-left">{{
						selectedAccount ? selectedAccount.profile.name : formatMessage(messages.selectAccount)
					}}</span>
					<span class="text-secondary text-xs">{{
						!isOfflineDevAccount(selectedAccount)
							? formatMessage(messages.minecraftAccount)
							: formatMessage(messages.offlineAccount)
					}}</span>
				</div>
			</div>
		</template>
		<div class="bg-button-bg pt-1 pb-2 border border-solid border-surface-5">
			<template v-if="accounts.length > 0">
				<div v-for="account in accounts" :key="account.profile.id" class="flex gap-1 items-center">
					<button
						class="flex items-center flex-shrink flex-grow overflow-clip gap-2 p-2 border-0 bg-transparent cursor-pointer button-base min-w-0"
						@click="setAccount(account)"
					>
						<RadioButtonCheckedIcon
							v-if="selectedAccount && accountMatchesId(account, selectedAccount.profile.id)"
							class="w-5 h-5 text-brand shrink-0"
						/>
						<RadioButtonIcon v-else class="w-5 h-5 text-secondary shrink-0" />
						<Avatar :src="getAccountAvatarUrl(account)" size="24px" />
						<p
							class="m-0 truncate min-w-0"
							:class="
								selectedAccount && accountMatchesId(account, selectedAccount.profile.id)
									? 'text-contrast font-semibold'
									: 'text-primary'
							"
						>
							{{ account.profile.name }}
						</p>
					</button>
					<ButtonStyled circular color="red" color-fill="none" hover-color-fill="background">
						<button
							v-tooltip="formatMessage(messages.removeAccount)"
							class="mr-2"
							@click="logout(account.profile.id)"
						>
							<TrashIcon />
						</button>
					</ButtonStyled>
				</div>
			</template>
			<div class="flex flex-col gap-2 px-2 pt-2">
				<ButtonStyled v-if="accounts.length > 0" class="w-full">
					<button :disabled="loginDisabled" @click="beginAddAccount()">
						<PlusIcon />
						{{ formatMessage(messages.addAccount) }}
					</button>
				</ButtonStyled>
			</div>
		</div>
	</Accordion>
	<AddAccountTypeModal
		ref="addAccountTypeModal"
		@microsoft="onMicrosoftAccountSelected"
		@offline="onOfflineAccountSelected"
	/>
	<AddOfflineAccountModal ref="addOfflineAccountModal" @created="onOfflineAccountCreated" />
</template>

<script setup lang="ts">
import {
	LogInIcon,
	PlusIcon,
	RadioButtonCheckedIcon,
	RadioButtonIcon,
	SpinnerIcon,
	TrashIcon,
} from '@modrinth/assets'
import {
	Accordion,
	Avatar,
	ButtonStyled,
	defineMessages,
	injectNotificationManager,
	useVIntl,
} from '@modrinth/ui'
import type { Ref } from 'vue'
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'

import AddAccountTypeModal from '@/components/ui/modal/AddAccountTypeModal.vue'
import AddOfflineAccountModal from '@/components/ui/modal/AddOfflineAccountModal.vue'
import { trackEvent } from '@/helpers/analytics'
import {
	get_default_user,
	isOfflineDevAccount,
	login as login_flow,
	remove_user,
	set_default_user,
	users,
} from '@/helpers/auth'
import { process_listener } from '@/helpers/events'
import { getPlayerHeadUrl } from '@/helpers/rendering/batch-skin-renderer.ts'
import type { Skin } from '@/helpers/skins'
import { get_available_skins } from '@/helpers/skins'
import { handleSevereError } from '@/store/error.js'
import { useTheming } from '@/store/theme.ts'

const { formatMessage } = useVIntl()
const themeStore = useTheming()
const offlineDevModEnabled = computed(() => themeStore.getFeatureFlag('offline_dev_mod'))

const addAccountTypeModal = useTemplateRef('addAccountTypeModal')
const addOfflineAccountModal = useTemplateRef('addOfflineAccountModal')
const { handleError } = injectNotificationManager()

const emit = defineEmits<{
	change: []
}>()

type MinecraftCredential = {
	profile: {
		id: string
		name: string
	}
	refresh_token?: string
}

const accounts: Ref<MinecraftCredential[]> = ref([])
const loginDisabled = ref(false)
const defaultUser = ref<string | undefined>()
const equippedSkin = ref<Skin | null>(null)
const equippedSkinAccountId = ref<string | null>(null)
const headUrlCache = ref(new Map<string, string>())

function normalizeAccountId(id: string | undefined | null): string | undefined {
	if (id == null) {
		return undefined
	}
	return String(id).toLowerCase()
}

function accountMatchesId(account: MinecraftCredential, id: string | undefined): boolean {
	return normalizeAccountId(account.profile?.id) === normalizeAccountId(id)
}

async function loadAccountList() {
	defaultUser.value = await get_default_user().catch(handleError)
	const defaultId = normalizeAccountId(defaultUser.value)

	let userList = await users({ includeOfflineDev: offlineDevModEnabled.value }).catch(
		handleError,
	)

	if (
		defaultId &&
		Array.isArray(userList) &&
		!(userList as MinecraftCredential[]).some((account) =>
			normalizeAccountId(account.profile?.id) === defaultId,
		)
	) {
		userList = await users({ includeOfflineDev: true }).catch(handleError)
	}

	accounts.value = Array.isArray(userList)
		? ([...userList] as unknown as MinecraftCredential[])
		: []
	accounts.value.sort((a, b) => {
		const nameA = a.profile?.name ?? ''
		const nameB = b.profile?.name ?? ''
		if (nameA === nameB) {
			return (a.profile?.id ?? '').localeCompare(b.profile?.id ?? '')
		}
		return nameA.localeCompare(nameB)
	})
}

async function loadEquippedSkinForActiveAccount() {
	const activeAccountId = defaultUser.value
	const activeAccount = accounts.value.find((account) =>
		accountMatchesId(account, activeAccountId),
	)

	equippedSkin.value = null
	equippedSkinAccountId.value = null

	if (!activeAccountId || !activeAccount || isOfflineDevAccount(activeAccount)) {
		return
	}

	try {
		const skins = await get_available_skins()
		if (!accountMatchesId(activeAccount, defaultUser.value)) {
			return
		}

		const equipped = skins.find((skin) => skin.is_equipped) ?? null
		equippedSkin.value = equipped
		equippedSkinAccountId.value = activeAccountId

		if (equipped) {
			try {
				const headUrl = await getPlayerHeadUrl(equipped)
				headUrlCache.value.set(equipped.texture_key, headUrl)
			} catch (error) {
				console.warn('Failed to get head render for equipped skin:', error)
			}
		}
	} catch {
		if (accountMatchesId(activeAccount, defaultUser.value)) {
			equippedSkin.value = null
			equippedSkinAccountId.value = null
		}
	}
}

async function refreshValues() {
	await loadAccountList()
	void loadEquippedSkinForActiveAccount()
}

async function loadAccountsWithRetry() {
	for (let attempt = 0; attempt < 8; attempt++) {
		await loadAccountList()
		if (accounts.value.length > 0) {
			void loadEquippedSkinForActiveAccount()
			return
		}

		const defaultId = await get_default_user().catch(() => undefined)
		if (!defaultId) {
			return
		}

		await new Promise((resolve) => setTimeout(resolve, 75 * (attempt + 1)))
	}

	void loadEquippedSkinForActiveAccount()
}

function setLoginDisabled(value: boolean) {
	loginDisabled.value = value
}

defineExpose({
	refreshValues,
	setLoginDisabled,
	loginDisabled,
})

onMounted(() => {
	void loadAccountsWithRetry()
})

const selectedAccount = computed(() =>
	accounts.value.find((account) => accountMatchesId(account, defaultUser.value)),
)

const avatarUrl = computed(() => {
	const account = selectedAccount.value
	if (!account) {
		return 'https://launcher-files.modrinth.com/assets/steve_head.png'
	}

	const equipped = equippedSkin.value
	const skinMatchesAccount =
		equippedSkinAccountId.value === account.profile.id && equipped?.texture_key

	if (skinMatchesAccount && equipped) {
		const cachedUrl = headUrlCache.value.get(equipped.texture_key)
		if (cachedUrl) {
			return cachedUrl
		}
		return `https://mc-heads.net/avatar/${equipped.texture_key}/128`
	}

	return `https://mc-heads.net/avatar/${account.profile.id}/128`
})

function getAccountAvatarUrl(account: MinecraftCredential) {
	const equipped = equippedSkin.value
	const skinMatchesAccount =
		account.profile.id === equippedSkinAccountId.value && equipped?.texture_key

	if (skinMatchesAccount && equipped) {
		const cachedUrl = headUrlCache.value.get(equipped.texture_key)
		if (cachedUrl) {
			return cachedUrl
		}
	}

	return `https://mc-heads.net/avatar/${account.profile.id}/128`
}

async function setAccount(account: MinecraftCredential) {
	equippedSkin.value = null
	equippedSkinAccountId.value = null
	defaultUser.value = account.profile.id
	await set_default_user(account.profile.id).catch(handleError)
	await refreshValues()
	emit('change')
}

function beginAddAccount() {
	if (offlineDevModEnabled.value) {
		addAccountTypeModal.value?.show()
	} else {
		void login()
	}
}

function onMicrosoftAccountSelected() {
	addAccountTypeModal.value?.hide()
	void login()
}

function onOfflineAccountSelected() {
	addAccountTypeModal.value?.hide()
	addOfflineAccountModal.value?.show()
}

async function onOfflineAccountCreated(account: Awaited<ReturnType<typeof login_flow>>) {
	await setAccount(account)
	trackEvent('AccountLogIn')
}

async function login() {
	loginDisabled.value = true
	const loggedIn = await login_flow().catch(handleSevereError)

	if (loggedIn) {
		await setAccount(loggedIn)
	}

	trackEvent('AccountLogIn')
	loginDisabled.value = false
}

async function logout(id: string) {
	await remove_user(id).catch(handleError)
	await refreshValues()
	if (!selectedAccount.value && accounts.value.length > 0) {
		await setAccount(accounts.value[0])
	} else {
		emit('change')
	}
	trackEvent('AccountLogOut')
}

const unlisten = await process_listener(async (e: { event: string }) => {
	if (e.event === 'launched') {
		await refreshValues()
	}
})

onUnmounted(() => {
	unlisten()
})

const messages = defineMessages({
	notSignedIn: {
		id: 'minecraft-account.not-signed-in',
		defaultMessage: 'Not signed in',
	},
	addAccount: {
		id: 'minecraft-account.add-account',
		defaultMessage: 'Add account',
	},
	removeAccount: {
		id: 'minecraft-account.remove-account',
		defaultMessage: 'Remove account',
	},
	selectAccount: {
		id: 'minecraft-account.select-account',
		defaultMessage: 'Select account',
	},
	minecraftAccount: {
		id: 'minecraft-account.label',
		defaultMessage: 'Minecraft account',
	},
	offlineAccount: {
		id: 'offline-account.label',
		defaultMessage: 'Offline account',
	},
	signInToMinecraft: {
		id: 'minecraft-account.sign-in',
		defaultMessage: 'Sign in to Minecraft',
	},
})
</script>
