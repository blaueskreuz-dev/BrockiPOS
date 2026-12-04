/**
 * Audit log for manual cash drawer opens.
 *
 * Entries are queued in localStorage and flushed to the server, so opens made
 * while offline are still logged once the connection is back.
 */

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
			await call("pos_next.api.cash_drawer.log_cash_drawer_open", queue[0])
			queue = readQueue().slice(1)
			writeQueue(queue)
		}
	} catch (err) {
		console.warn("Cash drawer log sync failed, will retry", err)
	} finally {
		flushing = false
	}
}

export function logCashDrawerOpen({ posProfile, posOpeningShift }) {
	const queue = readQueue()
	queue.push({
		pos_profile: posProfile || null,
		pos_opening_shift: posOpeningShift || null,
		opened_at: new Date().toLocaleString("sv-SE"),
	})
	writeQueue(queue)
	return flushCashDrawerLog()
}

offlineState.subscribe((state) => {
	if (!state.isOffline) flushCashDrawerLog()
})
