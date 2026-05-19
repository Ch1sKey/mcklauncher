import type { AbstractWebNotificationManager } from '@modrinth/ui'
import { provideTags } from '@modrinth/ui'
import { ref } from 'vue'

import { get_game_versions, get_loaders } from '@/helpers/tags'

/**
 * Registers the tags injection context. Must run synchronously during App setup.
 */
export function provideTagsContext() {
	const gameVersions = ref([])
	const loaders = ref([])

	provideTags({ gameVersions, loaders })

	return { gameVersions, loaders }
}

/**
 * Fetches loader and game version tags from the backend. Call after launcher state is ready.
 */
export function loadTagsData(
	notificationManager: AbstractWebNotificationManager,
	tags: ReturnType<typeof provideTagsContext>,
) {
	const { handleError } = notificationManager

	get_game_versions()
		.then((v) => {
			tags.gameVersions.value = v
		})
		.catch(handleError)
	get_loaders()
		.then((v) => {
			tags.loaders.value = v
		})
		.catch(handleError)
}
