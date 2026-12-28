import { call } from "@/utils/apiWrapper"
import { offlineState } from "@/utils/offline/offlineState"

const STORAGE_KEY = "brocki_cash_drawer_log_queue"

function readQueue() {
	try {
		return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []
	} catch {
		return []
	}
}

function writeQueue(queue) {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(queue))
}

let flushing = false

export async function flushCashDrawerLog() {
	if (flushing || offlineState.isOffline) return
	flushing = true
	try {
		let queue = readQueue()
		while (queue.length) {
			await call("pos_next.api.cash_drawer.log_event", queue[0])
			queue = readQueue().slice(1)
			writeQueue(queue)
		}
	} catch (err) {
		console.warn("Cash register log sync failed, will retry", err)
	} finally {
		flushing = false
	}
}

export const REGISTER_EVENTS = {
	drawerOpen: "Drawer Open",
	receiptReprint: "Receipt Reprint",
	receiptCleared: "Receipt Cleared",
}

export function logRegisterEvent(
	event,
	{ posProfile, posOpeningShift, invoice = null, amount = null },
) {
	const queue = readQueue()
	queue.push({
		event,
		pos_profile: posProfile || null,
		pos_opening_shift: posOpeningShift || null,
		opened_at: new Date().toLocaleString("sv-SE"),
		invoice,
		amount,
	})
	writeQueue(queue)
	return flushCashDrawerLog()
}

offlineState.subscribe((state) => {
	if (!state.isOffline) flushCashDrawerLog()
})
