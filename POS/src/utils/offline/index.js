// Main offline module - exports all offline functionality

export { db, initDB, checkDBHealth, getSetting, setSetting } from "./db"

// Centralized offline state manager (single source of truth)
export {
	offlineState,
	isOffline,
	setManualOffline,
	toggleManualOffline,
	getOfflineState,
	checkConnectivity,
	getConnectionQuality,
} from "./offlineState"

export {
	pingServer,
	saveOfflineInvoice,
	getOfflineInvoices,
	getOfflineInvoiceCount,
	syncOfflineInvoices,
	deleteOfflineInvoice,
	updateLocalStock,
	getLocalStock,
	saveOfflinePayment,
	cacheInvoiceHistory,
	getCachedInvoiceHistory,
	clearInvoiceHistoryCache,
	cacheUnpaidInvoices,
	getCachedUnpaidInvoices,
	cacheUnpaidSummary,
	getCachedUnpaidSummary,
} from "./sync"

export {
	cacheItems,
	getItemWithPrice,
	getItemsLastSync,
	isCacheFresh,
	clearItemsCache,
} from "./items"

// New cache system exports (excluding setManualOffline/toggleManualOffline - use offlineState instead)
export {
	memory,
	initMemoryCache,
	isCacheReady,
	isStockCacheReady,
	isManualOffline,
	cachePaymentMethodsFromServer,
	getCachedPaymentMethods,
	cacheSalesPersonsFromServer,
	getCachedSalesPersons,
	getCachedItem,
	needsCacheRefresh,
	clearAllCache,
	getCacheStats,
} from "./cache"
