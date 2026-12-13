import type { id } from './dictionaries/id'

export type Locale = 'id' | 'en'

export type Dictionary = Record<keyof typeof id, string>

export type TranslationKey = keyof typeof id
