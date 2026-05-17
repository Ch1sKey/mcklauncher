import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
	getActiveMinecraftAccount,
	isActiveMinecraftAccountOffline,
	isOfflineDevAccount,
} from '@/helpers/auth.js'

/**
 * Tracks whether the active Minecraft account is an offline dev profile and
 * blocks the Skins route (hidden nav + redirect to home).
 */
export function useOfflineDevAccountSkinsGuard() {
	const router = useRouter()
	const route = useRoute()

	const activeMinecraftAccount = ref<Awaited<ReturnType<typeof getActiveMinecraftAccount>>>(null)
	const offlineDevAccountActive = computed(() => isOfflineDevAccount(activeMinecraftAccount.value))

	async function refreshActiveMinecraftAccount() {
		activeMinecraftAccount.value = await getActiveMinecraftAccount().catch(() => null)

		if (offlineDevAccountActive.value && route.path.startsWith('/skins')) {
			await router.replace('/')
		}
	}

	const removeSkinsRouteGuard = router.beforeEach(async (to) => {
		if (to.path.startsWith('/skins') && (await isActiveMinecraftAccountOffline())) {
			return '/'
		}
	})

	onMounted(() => {
		void refreshActiveMinecraftAccount()
	})

	onUnmounted(() => {
		removeSkinsRouteGuard()
	})

	return {
		offlineDevAccountActive,
		refreshActiveMinecraftAccount,
	}
}
