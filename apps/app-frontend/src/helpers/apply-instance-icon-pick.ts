import { edit_icon, edit_icon_bytes } from '@/helpers/profile'

import type { InstanceIconPickResult } from './instance-icon-pick'

export async function applyInstanceIconPick(
	profilePath: string,
	pick: InstanceIconPickResult,
): Promise<string> {
	if (pick.source === 'file') {
		await edit_icon(profilePath, pick.path)
		return pick.path
	}

	return edit_icon_bytes(profilePath, pick.bytes, pick.fileName)
}
