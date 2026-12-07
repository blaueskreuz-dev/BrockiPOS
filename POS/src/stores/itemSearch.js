import { call } from "@/utils/apiWrapper"
import { isOffline } from "@/utils/offline"
import { offlineWorker } from "@/utils/offline/workerClient"
import { logger } from "@/utils/logger"
import { defineStore } from "pinia"
import { computed, ref } from "vue"
import { useRealtimePosProfile } from "@/composables/useRealtimePosProfile"

const log = logger.create('ItemSearch')

export const useItemSearchStore = defineStore("itemSearch", () => {
	// Real-time POS Profile updates
	const { onPosProfileUpdate } = useRealtimePosProfile()

	// State
	const allItems = ref([])
	const profileItemGroups = ref([]) // Item groups configured on the POS Profile (to detect remote changes)
	const loading = ref(false)
	const posProfile = ref(null)

	// Cache state
	const cacheReady = ref(false)
	const cacheSyncing = ref(false)
	const cacheStats = ref({ items: 0, lastSync: null })
	const serverDataFresh = ref(false) // Items fetched from server in this session

	const allItemsVersion = ref(0)

	// Real-time POS Profile update handler
	let posProfileUpdateCleanup = null

	/**
	 * Reload profile data and items when the POS Profile's item groups change remotely.
	 */
	async function handlePosProfileUpdate(updateData, profile) {
		if (updateData.pos_profile !== profile) return

		const oldGroups = new Set((profileItemGroups.value || []).map(g => g.item_group))
		const newGroups = new Set((updateData.item_groups || []).map(g => g.item_group))
		const changed = oldGroups.size !== newGroups.size || [...newGroups].some(g => !oldGroups.has(g))
		if (!changed) return

		log.info(`POS Profile ${profile} item groups changed remotely - reloading items`)
		serverDataFresh.value = false
		await setPosProfile(profile)
	}

	function replaceAllItems(items) {
		const next = Array.isArray(items) ? items : []
		allItems.value = next
		allItemsVersion.value += 1
	}

	// ========================================================================
	// FILTERED ITEMS
	// ========================================================================

	// Sorted list, rebuilt only when allItems changes (keyed by allItemsVersion)
	// or invalidateCache() is called.
	let sortedListCache = null
	let sortedListVersion = -1

	// Default POS order: POS Ordering Key ascending, empty order keys are last, then item name.
	// Remember to keep in sync with POS_ORDERING_SQL in pos_next/api/items.py.
	const compareByPosOrdering = (a, b) => {
		const keyA = a.brocki_pos_ordering_key || Infinity
		const keyB = b.brocki_pos_ordering_key || Infinity
		if (keyA !== keyB) return keyA < keyB ? -1 : 1
		return (a.item_name || '').localeCompare(b.item_name || '')
	}

	/**
	 * Items shown in the POS grid, sorted by POS Ordering Key.
	 * The server already restricts items to the POS Profile's item groups.
	 */
	const filteredItems = computed(() => {
		const sourceItems = allItems.value
		if (!sourceItems?.length) return []

		if (!sortedListCache || sortedListVersion !== allItemsVersion.value) {
			sortedListCache = [...sourceItems].sort(compareByPosOrdering)
			sortedListVersion = allItemsVersion.value
		}

		return sortedListCache
	})

	/**
	 * Load all POS items. The POS only has a handful of item buttons, so
	 * everything is loaded at once - no paging, search or group tabs.
	 *
	 * Online: fetch from server and replace the offline cache with the result
	 * (so items removed on the server also disappear offline).
	 * Offline or on server error: load from the offline cache.
	 *
	 * @param {string} profile - POS Profile name
	 */
	async function loadAllItems(profile) {
		if (!profile) return

		posProfile.value = profile
		loading.value = true

		try {
			if (!isOffline()) {
				try {
					const response = await call("pos_next.api.items.get_items", {
						pos_profile: profile,
					})
					const list = response?.message || response || []

					replaceAllItems(list)
					serverDataFresh.value = true
					log.success(`Loaded ${list.length} items from server`)

					updateOfflineCache(list)
					return
				} catch (error) {
					log.warn("Loading items from server failed, falling back to cache", error)
				}
			}

			const cached = await offlineWorker.getAllCachedItems()
			replaceAllItems(cached || [])
			log.info(`Loaded ${cached?.length || 0} items from cache`)
		} catch (error) {
			log.error("Error loading items", error)
			replaceAllItems([])
		} finally {
			loading.value = false
		}
	}

	/**
	 * Replace the offline item cache with the given items (runs in background).
	 */
	async function updateOfflineCache(items) {
		cacheSyncing.value = true
		try {
			await offlineWorker.clearItemsCache()
			if (items.length > 0) {
				await offlineWorker.cacheItems(items)
			}
			cacheReady.value = true
			cacheStats.value = await offlineWorker.getCacheStats()
		} catch (error) {
			log.warn("Updating offline item cache failed:", error.message)
		} finally {
			cacheSyncing.value = false
		}
	}

	function cleanup() {
		// Clean up real-time POS Profile update handler
		if (posProfileUpdateCleanup) {
			posProfileUpdateCleanup()
			posProfileUpdateCleanup = null
		}
	}

	/**
	 * Set POS Profile and load its items
	 * @param {string} profile - POS Profile name
	 * @param {boolean} autoLoadItems - Automatically load items after setting profile (default: true)
	 */
	async function setPosProfile(profile, autoLoadItems = true) {
		// Skip re-initialization if same profile is already loaded and initialized
		// This prevents redundant API calls when mobile tab switching
		// remounts the ItemsSelector component
		if (profile && profile === posProfile.value && serverDataFresh.value) {
			log.debug("setPosProfile skipped — same profile already active", { profile })
			return
		}

		posProfile.value = profile
		serverDataFresh.value = false

		if (posProfileUpdateCleanup) {
			posProfileUpdateCleanup()
			posProfileUpdateCleanup = null
		}

		if (!profile) {
			profileItemGroups.value = []
			return
		}

		try {
			const data = await call("pos_next.api.pos_profile.get_pos_profile_data", {
				pos_profile: profile
			})
			profileItemGroups.value = data?.pos_profile?.item_groups || []

			// Reload items when the profile's item groups change remotely
			posProfileUpdateCleanup = onPosProfileUpdate(async (updateData) => {
				await handlePosProfileUpdate(updateData, profile)
			})
		} catch (error) {
			// Offline: items still load from the offline cache below
			log.error("Error fetching POS Profile data", error)
			profileItemGroups.value = []
		}

		if (autoLoadItems) {
			loadAllItems(profile)
		}
	}

	function invalidateCache() {
		// Force the sorted list to be rebuilt
		sortedListCache = null
		allItemsVersion.value += 1
	}

	return {
		// State
		allItems,
		profileItemGroups,
		loading,
		posProfile,
		cacheReady,
		cacheSyncing,
		cacheStats,

		// Computed
		filteredItems,

		// Actions
		loadAllItems,
		setPosProfile,
		cleanup,
		invalidateCache,
	}
})
