import { createContext } from '@modrinth/ui'

import type { InstanceIconPickResult } from '@/helpers/instance-icon-pick'

export type InstanceIconPicker = {
	pick: () => Promise<InstanceIconPickResult | null>
}

export const [injectInstanceIconPicker, provideInstanceIconPicker] =
	createContext<InstanceIconPicker>('InstanceIconPicker')

let registeredPicker: InstanceIconPicker | null = null

export function registerInstanceIconPicker(picker: InstanceIconPicker) {
	registeredPicker = picker
}

export function unregisterInstanceIconPicker() {
	registeredPicker = null
}

/** For use outside Vue setup (e.g. file picker callbacks). */
export function getInstanceIconPicker() {
	return registeredPicker
}
