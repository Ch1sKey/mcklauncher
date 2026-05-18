import { onMounted, onUnmounted } from 'vue'

import { get as getSettings, set as setSettings } from '@/helpers/settings.ts'
import { useTheming } from '@/store/theme.ts'

function isEditableTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false
	const tag = target.tagName
	return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable
}

function isOfflineDevModShortcut(event: KeyboardEvent): boolean {
	if (event.repeat || !event.shiftKey) return false
	if (!(event.ctrlKey || event.metaKey)) return false
	return event.key.toLowerCase() === 'd'
}

/**
 * Toggles `offline_dev_mod` with Ctrl+Shift+D (Cmd+Shift+D on macOS).
 */
export function useOfflineDevModShortcut(onToggled?: (enabled: boolean) => void) {
	const themeStore = useTheming()

	async function toggleOfflineDevMod() {
		const enabled = !themeStore.getFeatureFlag('offline_dev_mod')
		themeStore.featureFlags.offline_dev_mod = enabled

		const settings = await getSettings()
		settings.feature_flags.offline_dev_mod = enabled
		await setSettings(settings)

		onToggled?.(enabled)
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (!isOfflineDevModShortcut(event) || isEditableTarget(event.target)) return

		event.preventDefault()
		void toggleOfflineDevMod().catch((error) => {
			console.warn('Failed to toggle offline_dev_mod feature flag', error)
		})
	}

	onMounted(() => {
		window.addEventListener('keydown', handleKeyDown)
	})

	onUnmounted(() => {
		window.removeEventListener('keydown', handleKeyDown)
	})
}
