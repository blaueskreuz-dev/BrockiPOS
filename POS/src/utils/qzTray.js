import qz from "qz-tray"
import { ref } from "vue"
import { call } from "@/utils/apiWrapper"
import { getSetting, setSetting } from "@/utils/offline/db"
import { logger } from "@/utils/logger"

const log = logger.create("QZTray")

// ============================================================================
// Reactive State
// ============================================================================

/** Whether QZ Tray is currently connected */
export const qzConnected = ref(false)

/** Whether a connection attempt is in progress */
export const qzConnecting = ref(false)

/**
 * Certificate trust status:
 *   "unknown"   — not yet determined (no connection or no print attempted)
 *   "trusted"   — cert was provided AND first signing succeeded (silent print)
 *   "untrusted" — cert or signing failed (dialogs will appear)
 */
export const qzCertStatus = ref("unknown")

// ============================================================================
// localStorage Persistence
// ============================================================================

const PRINTER_STORAGE_KEY = "pos_qz_printer_name"

export function getSavedPrinterName() {
	try {
		return localStorage.getItem(PRINTER_STORAGE_KEY) || ""
	} catch {
		return ""
	}
}

export function savePrinterName(name) {
	try {
		localStorage.setItem(PRINTER_STORAGE_KEY, name || "")
	} catch (e) {
		log.warn("Failed to save printer name to localStorage:", e)
	}
}

// ============================================================================
// Security Setup (once)
// ============================================================================

let _securityInitialized = false

const SIGNER_SETTING_KEY = "qz_register_signer"
const SIGN_ALGORITHM = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-512" }

let _signerPromise = null

function toBase64(buffer) {
	return btoa(String.fromCharCode(...new Uint8Array(buffer)))
}

async function createSigner() {
	const { privateKey, publicKey } = await crypto.subtle.generateKey(
		{ ...SIGN_ALGORITHM, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
		false,
		["sign"],
	)
	const spki = await crypto.subtle.exportKey("spki", publicKey)
	const response = await call("pos_next.api.qz.issue_register_certificate", {
		public_key: toBase64(spki),
	})
	const signer = { privateKey, certificate: response?.message || response }
	await setSetting(SIGNER_SETTING_KEY, signer)
	log.info("Created QZ signing key for this cash register")
	return signer
}

function loadSigner() {
	if (!_signerPromise) {
		_signerPromise = getSetting(SIGNER_SETTING_KEY)
			.then((stored) => stored || createSigner())
			.catch((err) => {
				_signerPromise = null
				throw err
			})
	}
	return _signerPromise
}

function setupSecurity() {
	if (_securityInitialized) return
	_securityInitialized = true

	qz.security.setCertificatePromise((resolve) => {
		loadSigner()
			.then((signer) => resolve(signer.certificate))
			.catch((err) => {
				log.warn("No QZ signing key on this cash register:", err?.message || err)
				qzCertStatus.value = "untrusted"
				resolve()
			})
	})

	qz.security.setSignatureAlgorithm("SHA512")
	qz.security.setSignaturePromise((toSign) => {
		return (resolve) => {
			loadSigner()
				.then((signer) =>
					crypto.subtle.sign(SIGN_ALGORITHM, signer.privateKey, new TextEncoder().encode(toSign)),
				)
				.then((signature) => {
					qzCertStatus.value = "trusted"
					resolve(toBase64(signature))
				})
				.catch((err) => {
					log.warn("Could not sign QZ message:", err?.message || err)
					qzCertStatus.value = "untrusted"
					resolve()
				})
		}
	})
}

// ============================================================================
// Connection Management
// ============================================================================

/** Guards against concurrent connect() calls */
let _connectPromise = null

/**
 * Connect to the locally-running QZ Tray application.
 * Singleton — concurrent calls share the same promise.
 * @returns {Promise<boolean>} true if connected successfully
 */
export async function connect() {
	if (qz.websocket.isActive()) {
		qzConnected.value = true
		return true
	}

	// Deduplicate concurrent calls
	if (_connectPromise) return _connectPromise

	_connectPromise = _doConnect()
	try {
		return await _connectPromise
	} finally {
		_connectPromise = null
	}
}

async function _doConnect() {
	setupSecurity()

	qz.websocket.setClosedCallbacks(() => {
		log.info("QZ Tray connection closed")
		qzConnected.value = false
		qzConnecting.value = false
		qzCertStatus.value = "unknown"
	})

	qzConnecting.value = true

	try {
		await qz.websocket.connect()
		qzConnected.value = true
		log.info("Connected to QZ Tray")

		// Probe trust status — findPrinters triggers the signature callback,
		// which updates qzCertStatus to "trusted" or "untrusted".
		qz.printers.find().catch(() => {})

		return true
	} catch (err) {
		qzConnected.value = false
		log.warn("Could not connect to QZ Tray:", err?.message || err)
		return false
	} finally {
		qzConnecting.value = false
	}
}

/**
 * Disconnect from QZ Tray.
 */
export async function disconnect() {
	if (!qz.websocket.isActive()) {
		qzConnected.value = false
		return
	}

	try {
		await qz.websocket.disconnect()
	} catch (err) {
		log.warn("Error disconnecting from QZ Tray:", err?.message || err)
	} finally {
		qzConnected.value = false
	}
}

// ============================================================================
// Printer Discovery
// ============================================================================

/**
 * List all printers available on the system via QZ Tray.
 * Connects automatically if not already connected.
 * @returns {Promise<string[]>} Array of printer names
 */
export async function findPrinters() {
	if (!qz.websocket.isActive()) {
		const ok = await connect()
		if (!ok) return []
	}

	try {
		const printers = await qz.printers.find()
		log.info(`Found ${printers.length} printer(s)`)
		return printers
	} catch (err) {
		log.error("Error discovering printers:", err?.message || err)
		return []
	}
}

// ============================================================================
// Print Dispatch
// ============================================================================

/**
 * Send rendered HTML to a printer via QZ Tray pixel printing.
 *
 * @param {string} html - Full HTML document string to print
 * @param {string} [printerName] - Target printer. Falls back to saved printer.
 * @param {Object} [options] - Extra print options
 * @param {number} [options.width] - Paper width in mm (default 80)
 * @param {string} [options.orientation] - "portrait" | "landscape" (default "portrait")
 * @returns {Promise<boolean>} true if print was dispatched successfully
 */
export async function printHTML(html, printerName, options = {}) {
	if (!qz.websocket.isActive()) {
		const ok = await connect()
		if (!ok) {
			throw new Error("QZ Tray is not available")
		}
	}

	const printer = printerName || getSavedPrinterName()
	if (!printer) {
		throw new Error("No printer selected. Please select a printer in POS Settings.")
	}

	// Compared to default POSNext we are definining width and create a html with that page width
	// our printer drivers (CK710) only print on their default roll format width and
	// output nothing when that width does not match
	const width = options.width || 80

	const config = qz.configs.create(printer, {
		units: "mm",
		orientation: options.orientation || "portrait",
		margins: { top: 0, right: 0, bottom: 0, left: 0 },
		colorType: "grayscale",
		interpolation: "nearest-neighbor",
	})

	const data = [
		{
			type: "pixel",
			format: "html",
			flavor: "plain",
			data: html,
			options: { pageWidth: width },
		},
	]

	try {
		await qz.print(config, data)
		log.info(`Print job sent to "${printer}"`)
		return true
	} catch (err) {
		log.error(`Print failed on "${printer}":`, err?.message || err)
		throw err
	}
}

// ============================================================================
// Cash Drawer
// ============================================================================

// The Cash drawer Needs a ESC pulse on the kick out connector pin 2 OR 5 (m = 0).
//   1B 70 00 19 FA -> pin 2 (m = 0), 50ms on / 500ms off
//   1B 70 01 19 FA -> pin 5 (m = 1), 50ms on / 500ms off

// In our case we send a signal to both pins to make 
// sure it works on more hardware
const DRAWER_KICK_COMMAND = "1B700019FA" + "1B700119FA"

/**
 * Open the cash drawer attached to the saved receipt printer via an ESC/POS pulse.
 *
 * @returns {Promise<boolean>} true if the pulse was sent successfully
 */
export async function openCashDrawer() {
	if (!qz.websocket.isActive()) {
		const ok = await connect()
		if (!ok) {
			throw new Error("QZ Tray is not available")
		}
	}

	const printer = getSavedPrinterName()
	if (!printer) {
		throw new Error("No printer selected. Please select a printer in POS Settings.")
	}

	const config = qz.configs.create(printer)
	const data = [
		{
			type: "raw",
			format: "command",
			flavor: "hex",
			data: DRAWER_KICK_COMMAND,
		},
	]

	try {
		await qz.print(config, data)
		return true
	} catch (err) {
		log.error(`Cash drawer pulse failed on "${printer}":`, err?.message || err)
		throw err
	}
}
