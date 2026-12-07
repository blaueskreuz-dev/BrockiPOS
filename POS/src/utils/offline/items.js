import { db, getSetting, setSetting } from "./db";

// Cache items in IndexedDB
export const cacheItems = async (items, priceList = null) => {
	try {
		if (!items || items.length === 0) return;

		// Process items with barcodes
		const processedItems = items.map((item) => ({
			...item,
			barcodes: item.item_barcode
				? Array.isArray(item.item_barcode)
					? item.item_barcode.map((b) => b.barcode).filter(Boolean)
					: [item.item_barcode]
				: [],
		}));

		// Save to items table
		await db.items.bulkPut(processedItems);

		// Save prices if price list is provided
		if (priceList) {
			const prices = items.map((item) => ({
				price_list: priceList,
				item_code: item.item_code,
				rate: item.rate || item.price_list_rate || 0,
				timestamp: Date.now(),
			}));
			await db.item_prices.bulkPut(prices);
		}

		// Update last sync time
		await setSetting("items_last_sync", Date.now());

		console.log(`Cached ${items.length} items`);
		return true;
	} catch (error) {
		console.error("Error caching items:", error);
		return false;
	}
};

// Get cached variants for a template item
export const getCachedVariants = async (templateItemCode) => {
	try {
		if (!templateItemCode) return [];

		// Query items where variant_of equals the template item code
		const variants = await db.items
			.where("variant_of")
			.equals(templateItemCode)
			.toArray();

		return variants;
	} catch (error) {
		console.error("Error getting cached variants:", error);
		return [];
	}
};

// Get cached batch data for an item
export const getCachedBatchData = async (itemCode) => {
	try {
		if (!itemCode) return [];

		const item = await db.items.get(itemCode);
		return item?.batch_no_data || [];
	} catch (error) {
		console.error("Error getting cached batch data:", error);
		return [];
	}
};

// Get cached serial number data for an item
export const getCachedSerialData = async (itemCode) => {
	try {
		if (!itemCode) return [];

		const item = await db.items.get(itemCode);
		return item?.serial_no_data || [];
	} catch (error) {
		console.error("Error getting cached serial data:", error);
		return [];
	}
};

// Update batch/serial data for items in cache
export const updateItemBatchSerialData = async (batchSerialDataMap) => {
	try {
		if (!batchSerialDataMap || Object.keys(batchSerialDataMap).length === 0) return;

		// Update each item with its batch/serial data
		const updates = Object.entries(batchSerialDataMap).map(async ([itemCode, data]) => {
			const item = await db.items.get(itemCode);
			if (item) {
				await db.items.update(itemCode, {
					batch_no_data: data.batch_no_data || [],
					serial_no_data: data.serial_no_data || [],
				});
			}
		});

		await Promise.all(updates);
		console.log(`Updated batch/serial data for ${Object.keys(batchSerialDataMap).length} items`);
		return true;
	} catch (error) {
		console.error("Error updating batch/serial data:", error);
		return false;
	}
};

// Get item with price
export const getItemWithPrice = async (itemCode, priceList) => {
	try {
		const item = await db.items.get(itemCode);
		if (!item) return null;

		if (priceList) {
			const price = await db.item_prices.get({
				price_list: priceList,
				item_code: itemCode,
			});
			if (price) {
				item.rate = price.rate;
				item.price_list_rate = price.rate;
			}
		}

		return item;
	} catch (error) {
		console.error("Error getting item with price:", error);
		return null;
	}
};

// Get items last sync time
export const getItemsLastSync = async () => {
	return await getSetting("items_last_sync", null);
};

// Check if cache is fresh (less than 24 hours old)
export const isCacheFresh = async () => {
	const lastSync = await getItemsLastSync();

	if (!lastSync) return false;

	const hoursSinceSync = (Date.now() - lastSync) / (1000 * 60 * 60);
	return hoursSinceSync < 24;
};

// Clear cache
export const clearItemsCache = async () => {
	try {
		await db.items.clear();
		await db.item_prices.clear();
		await setSetting("items_last_sync", null);
		console.log("Items cache cleared");
		return true;
	} catch (error) {
		console.error("Error clearing items cache:", error);
		return false;
	}
};
