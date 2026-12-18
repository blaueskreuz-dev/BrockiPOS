<template>
  <div class="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-950 p-4">
    <div class="w-full max-w-md rounded-2xl bg-white dark:bg-gray-900 shadow-2xl p-6 select-none">
      <!-- Compact header on the keypad, so it fits a 768px high screen -->
      <div class="flex flex-col items-center text-center mb-5">
        <div class="rounded-lg bg-white px-3 py-2">
          <img :src="blauesKreuzLogo" alt="Blaues Kreuz Schweiz" :class="[showKeypad ? 'h-12' : 'h-16', 'w-auto']" draggable="false" />
        </div>
        <h2 v-if="!showKeypad" class="mt-3 text-3xl font-bold text-gray-900 dark:text-gray-100">Brocki POS</h2>
      </div>

      <!-- Touch login: location, register, numeric password on a keypad -->
      <template v-if="useTouchLogin">
        <!-- 1. Location -->
        <template v-if="touchStep === 'profile'">
          <p class="mb-3 text-lg font-semibold text-gray-700 dark:text-gray-300">{{ __('Choose your Brocki') }}</p>
          <div class="flex flex-col gap-3">
            <button
              v-for="profile in loginRegisters"
              :key="profile.pos_profile"
              type="button"
              :class="tileClass"
              @click="selectProfile(profile)"
            >
              <span class="truncate">{{ profile.pos_profile }}</span>
              <FeatherIcon name="chevron-right" class="w-7 h-7 text-gray-400 flex-shrink-0" />
            </button>
          </div>
        </template>

        <!-- 2. Register, only if the location has more than one -->
        <template v-else-if="touchStep === 'register'">
          <div class="mb-3 flex items-center justify-between gap-3">
            <p class="text-lg font-semibold text-gray-700 dark:text-gray-300 truncate">{{ selectedProfile.pos_profile }}</p>
            <button type="button" :class="linkClass" @click="changeProfile">{{ __('Switch') }}</button>
          </div>
          <div class="flex flex-col gap-3">
            <button
              v-for="register in selectedProfile.registers"
              :key="register.user"
              type="button"
              :class="tileClass"
              @click="selectRegister(register)"
            >
              <span class="truncate">{{ register.label }}</span>
              <FeatherIcon name="chevron-right" class="w-7 h-7 text-gray-400 flex-shrink-0" />
            </button>
          </div>
        </template>

        <!-- 3. Numeric password -->
        <template v-else>
          <div class="mb-3 flex items-center justify-between gap-3 rounded-xl bg-gray-50 dark:bg-gray-800 px-4 py-3">
            <div class="min-w-0">
              <p class="text-xl font-bold text-gray-900 dark:text-gray-100 truncate">{{ selectedProfile.pos_profile }}</p>
              <p v-if="selectedProfile.registers.length > 1" class="text-base text-gray-600 dark:text-gray-400 truncate">
                {{ selectedRegister.label }}
              </p>
            </div>
            <button type="button" :class="linkClass" :disabled="session.login.loading" @click="changeRegister">
              {{ __('Switch') }}
            </button>
          </div>
          <PinEntry
            :error="loginError"
            :disabled="session.login.loading"
            @input="clearLoginError"
            @complete="submitPin"
          />
        </template>

        <div class="mt-4 text-center">
          <button type="button" :class="linkClass" @click="passwordMode = true">{{ __('Sign in with username') }}</button>
        </div>
      </template>

      <!-- Username and password, for admins and devices without touch login -->
      <template v-else>
        <form class="flex flex-col gap-4" @submit.prevent="submit">
          <input
            v-model="loginForm.email"
            required
            name="email"
            type="text"
            autocomplete="username"
            :placeholder="__('Enter your username or email')"
            :disabled="session.login.loading"
            :class="inputClass"
          />
          <input
            v-model="loginForm.password"
            required
            name="password"
            type="password"
            autocomplete="current-password"
            :placeholder="__('Enter your password')"
            :disabled="session.login.loading"
            :class="inputClass"
          />
          <p v-if="loginError" class="text-base font-medium text-red-600">{{ loginError }}</p>
          <button
            type="submit"
            :disabled="!loginForm.email || !loginForm.password || session.login.loading"
            class="mt-1 w-full h-20 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active disabled:bg-primary-disabled disabled:shadow-none disabled:cursor-not-allowed text-white text-2xl font-bold shadow-lg transition-colors duration-75 touch-manipulation"
          >
            {{ session.login.loading ? __('Signing in...') : __('Sign in') }}
          </button>
        </form>
        <div v-if="loginRegisters.length" class="mt-6 text-center">
          <button type="button" :class="linkClass" @click="passwordMode = false">{{ __('Back to register login') }}</button>
        </div>
      </template>
    </div>

    <!-- Shift Opening Dialog -->
    <ShiftOpeningDialog
      v-model="showShiftDialog"
      :preferred-profile="touchLoggedInProfile"
      @shift-opened="handleShiftOpened"
      @dialog-closed="handleDialogClosed"
    />
  </div>
</template>

<script setup>
import blauesKreuzLogo from "@/assets/blaues-kreuz-logo.svg"
import { FeatherIcon, createResource } from "frappe-ui"
import { computed, onMounted, reactive, ref, watch } from "vue"
import { useRouter } from "vue-router"
import PinEntry from "../components/common/PinEntry.vue"
import ShiftOpeningDialog from "../components/ShiftOpeningDialog.vue"
import { session } from "../data/session"
import { useSessionLock } from "../composables/useSessionLock"
import { cleanupUserSession } from "../utils/sessionCleanup"
import { ensureCSRFToken } from "../utils/csrf"
import { logger } from "@/utils/logger"
import { getLastTouchLogin, setLastTouchLogin } from "@/utils/touchLogin"

const log = logger.create("Login")

const router = useRouter()
const { cachePasswordHashFromLogin } = useSessionLock()

const loginForm = reactive({
	email: "",
	password: "",
})

const showShiftDialog = ref(false)

const tileClass =
	"h-20 px-6 rounded-xl border-2 border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-2xl font-semibold flex items-center justify-between gap-3 hover:border-primary active:border-primary active:bg-primary/5 transition-colors duration-75 touch-manipulation"
const linkClass =
	"px-3 py-2 rounded-lg text-lg font-semibold text-primary hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 touch-manipulation"

// --- Touch login -----------------------------------------------------------
// The registers have no keyboard: cashiers tap their Brocki (and register, if
// the Brocki has several) and type their numeric password on the keypad.
// Locations and registers come from POS Profile > Applicable for Users, for
// users with the role "Brocki Touch Login". The last choice is remembered.
const registersResource = createResource({
	url: "pos_next.api.auth.get_login_registers",
	auto: false,
})
const loginRegisters = computed(() => registersResource.data || [])
const passwordMode = ref(false)
const useTouchLogin = computed(
	() => !passwordMode.value && loginRegisters.value.length > 0,
)

const selectedProfile = ref(null)
const selectedRegister = ref(null)
// Profile chosen at login, handed to the shift dialog so it opens right away
const touchLoggedInProfile = ref(null)

const touchStep = computed(() => {
	if (!selectedProfile.value) return "profile"
	if (!selectedRegister.value) return "register"
	return "pin"
})
const showKeypad = computed(() => useTouchLogin.value && touchStep.value === "pin")

function selectProfile(profile) {
	selectedProfile.value = profile
	selectedRegister.value =
		profile.registers.length === 1 ? profile.registers[0] : null
}

function selectRegister(register) {
	selectedRegister.value = register
}

function changeProfile() {
	selectedProfile.value = null
	selectedRegister.value = null
}

function changeRegister() {
	clearLoginError()
	if (selectedProfile.value?.registers.length > 1) selectedRegister.value = null
	else changeProfile()
}

function restoreLastTouchLogin() {
	const last = getLastTouchLogin()
	if (!last) return
	const profile = loginRegisters.value.find((p) => p.pos_profile === last.pos_profile)
	const register = profile?.registers.find((r) => r.user === last.user)
	if (profile && register) {
		selectedProfile.value = profile
		selectedRegister.value = register
	} else if (profile) {
		selectProfile(profile)
	}
}

async function loadLoginRegisters() {
	try {
		await registersResource.fetch()
		restoreLastTouchLogin()
	} catch (error) {
		// Fall back to username and password
		log.error("Could not load registers for touch login:", error)
	}
}

function submitPin(pin) {
	if (!selectedRegister.value || session.login.loading) return
	clearLoginError()
	loginForm.email = selectedRegister.value.user
	loginForm.password = pin
	session.login.submit({ email: loginForm.email, password: pin })
}

const loginError = computed(() => {
	const error = session.login.error
	if (!error) return ""
	return error.messages?.join("\n") || error.message || __("Login failed")
})

function clearLoginError() {
	if (session.login.error) session.login.reset()
}

const inputClass =
	"block w-full h-16 rounded-xl border border-gray-300 dark:border-gray-600 px-4 text-2xl text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 placeholder:text-lg placeholder:text-gray-400 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-50"

// Reset state when login page mounts
onMounted(async () => {
	// Clear login form
	loginForm.email = ""
	loginForm.password = ""

	// Clear any login errors
	if (session.login.error) {
		session.login.reset()
	}

	// Only clear state if user is NOT logged in
	// If user is already logged in (e.g., after successful login), don't clear their session
	if (!session.isLoggedIn) {
		showShiftDialog.value = false
		await cleanupUserSession()
		await loadLoginRegisters()
	}
})

function submit() {
	if (!loginForm.email || !loginForm.password) {
		return
	}

	session.login.submit({
		email: loginForm.email.trim(),
		password: loginForm.password,
	})
}

// Watch for successful login
watch(
	() => session.isLoggedIn,
	async (isLoggedIn) => {
		if (isLoggedIn) {
			// Initialize CSRF token after successful login
			try {
				log.info("User logged in, initializing CSRF token...")
				await ensureCSRFToken()
			} catch (error) {
				log.error("Failed to initialize CSRF token after login:", error)
			}

			// Cache password hash for offline session unlock
			await cachePasswordHashFromLogin(loginForm.password)

			if (useTouchLogin.value && selectedProfile.value && selectedRegister.value) {
				setLastTouchLogin(selectedProfile.value.pos_profile, selectedRegister.value.user)
				touchLoggedInProfile.value = selectedProfile.value.pos_profile
			}

			// Show shift opening dialog after successful login
			showShiftDialog.value = true
		}
	},
)

// Watch for dialog being closed via X button (v-model update)
// When user closes dialog without action, navigate to POSSale
watch(showShiftDialog, (isOpen, wasOpen) => {
	// Only navigate if dialog was open and is now closed, and user is logged in
	if (wasOpen === true && isOpen === false && session.isLoggedIn) {
		router.push({ name: "POSSale" })
	}
})

function handleShiftOpened() {
	// Navigate to POS sale after shift is opened
	router.push({ name: "POSSale" })
}

function handleDialogClosed({ reason }) {
	// Navigate to /pos when dialog is cancelled or resumed
	// "cancelled" means user closed dialog without action
	// "resumed" means user chose to resume existing shift
	// In both cases, navigate to POSSale (existing shift will be active)
	if (reason === "cancelled" || reason === "resumed") {
		router.push({ name: "POSSale" })
	}
}

// Clear error when user starts typing
watch([() => loginForm.email, () => loginForm.password], () => {
	if (session.login.error) {
		session.login.reset()
	}
})
</script>
