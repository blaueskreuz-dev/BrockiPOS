<template>
	<div class="flex flex-col bg-gray-50 overflow-x-hidden" style="height: 100vh; max-height: 100vh">
		<!-- Loading State -->
		<LoadingSpinner v-if="uiStore.isLoading" />

		<!-- Main App -->
		<template v-else>
			<!-- Header -->
			<POSHeader :profile-name="shiftStore.profileName" :user-name="userName" :user-image="userImage"
				:is-offline="offlineStore.isOffline" :is-syncing="offlineStore.isSyncing"
				:pending-invoices-count="offlineStore.pendingInvoicesCount" :cache-syncing="itemStore.cacheSyncing"
				:cache-stats="itemStore.cacheStats" :stock-sync-active="isStockSyncActive"
				:is-refreshing="stockStore.refreshing" @sync-click="handleSyncClick" @clear-cache="handleClearCache"
				@logout="uiStore.showLogoutDialog = true">
				<template #menu-items>
					<button @click="showPOSSettings = true"
						class="user-menu-item text-gray-900 hover:bg-gray-100 active:bg-gray-200">
						{{ __("Settings") }}
					</button>
					<button @click="openCustomerDisplayWindow"
						class="user-menu-item text-gray-900 hover:bg-gray-100 active:bg-gray-200">
						{{ __("Customer Display") }}
					</button>
					<button v-if="offlineStore.pendingInvoicesCount > 0" @click="
						uiStore.showOfflineInvoicesDialog = true;
					offlineStore.loadPendingInvoices();
					" class="user-menu-item text-gray-900 hover:bg-gray-100 active:bg-gray-200">
						{{ __("Offline Invoices") }}
						<span
							class="ms-auto min-w-8 h-8 px-2 flex items-center justify-center rounded-full bg-orange-600 text-white text-base font-bold">
							{{ offlineStore.pendingInvoicesCount }}
						</span>
					</button>
					<button v-if="canAccessShiftActions && canSwitchToDesk" @click="switchToDesk"
						class="user-menu-item text-gray-900 hover:bg-gray-100 active:bg-gray-200">
						{{ __("Switch To Desk") }}
					</button>
				</template>
				<template #additional-actions>
					<button v-if="canAccessShiftActions" @click="handleCloseShift()"
						class="user-menu-item text-gray-900 hover:bg-gray-100 active:bg-gray-200">
						{{ __("Close Shift") }}
					</button>
				</template>
			</POSHeader>

			<!-- Main Content: Responsive Layout -->
			<div v-if="shiftStore.hasOpenShift" class="flex-1 flex overflow-hidden relative"
				style="max-height: calc(100vh - var(--header-height, 60px))">
				<!-- Main Content Container -->
				<div ref="containerRef" :class="[
					'flex-1 overflow-hidden relative',
					uiStore.isDesktop
						? 'grid grid-cols-[5fr_2fr] grid-rows-[minmax(0,1fr)_auto]'
						: 'flex flex-col',
				]">
					<!-- Mobile Tab Navigation -->
					<div class="lg:hidden bg-white border-b border-gray-200 flex shadow-sm sticky top-0 z-[100]">
						<button @click="handleTabSwitch('items')" :class="[
							'flex-1 px-3 py-3 text-sm font-semibold transition-[color,background-color,border-color] duration-100 relative touch-manipulation',
							uiStore.mobileActiveTab === 'items'
								? 'text-blue-600 border-b-3 border-blue-600 bg-blue-50'
								: 'text-gray-600 hover:text-gray-800 hover:bg-gray-50 active:bg-gray-100',
						]" :aria-label="__('View items')" :aria-selected="uiStore.mobileActiveTab === 'items'" role="tab">
							<div class="flex items-center justify-center gap-1.5">
								<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
										d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
								</svg>
								<span>{{ __("Items") }}</span>
							</div>
						</button>
						<button @click="handleTabSwitch('cart')" :class="[
							'flex-1 px-3 py-3 text-sm font-semibold transition-[color,background-color,border-color] duration-100 relative touch-manipulation',
							uiStore.mobileActiveTab === 'cart'
								? 'text-blue-600 border-b-3 border-blue-600 bg-blue-50'
								: 'text-gray-600 hover:text-gray-800 hover:bg-gray-50 active:bg-gray-100',
						]" :aria-label="__('View cart')" :aria-selected="uiStore.mobileActiveTab === 'cart'" role="tab">
							<div class="flex items-center justify-center gap-1.5">
								<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
										d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
								</svg>
								<span>{{ __("Cart") }}</span>
								<span v-if="cartStore.itemCount > 0"
									class="bg-blue-600 text-white text-[10px] font-bold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center shadow-sm">
									{{ cartStore.itemCount }}
								</span>
							</div>
						</button>
					</div>

					<!-- Items Selector (Desktop: below the cart) / Tab Content (Mobile) -->
					<keep-alive>
						<div v-if="uiStore.isDesktop || uiStore.mobileActiveTab === 'items'" :class="[
							'flex flex-col bg-white overflow-hidden w-full',
							uiStore.isDesktop
								? 'col-start-1 row-start-2 max-h-[50vh] border-t border-gray-200'
								: 'flex-1',
						]" style="contain: layout style paint">
							<ItemsSelector ref="itemsSelectorRef" :pos-profile="shiftStore.profileName"
								:cart-items="cartStore.invoiceItems"
								@item-selected="handleItemSelected" />
						</div>
					</keep-alive>

					<!-- Invoice Cart (Desktop: top left) / Tab Content (Mobile) -->
					<keep-alive>
						<div v-if="uiStore.isDesktop || uiStore.mobileActiveTab === 'cart'" :class="[
							'flex flex-col bg-gray-50 overflow-hidden',
							uiStore.isDesktop ? 'col-start-1 row-start-1 min-h-0' : 'flex-1',
						]" style="min-width: 300px; contain: layout style paint">
							<InvoiceCart :items="cartStore.invoiceItems" :customer="cartStore.customer"
								:pos-profile="shiftStore.profileName" :currency="shiftStore.profileCurrency"
								@update-quantity="cartStore.updateItemQuantity" @remove-item="handleRemoveItem"
								@select-customer="handleCustomerSelected" @create-customer="handleCreateCustomer"
								@proceed-to-payment="handleProceedToPayment" @update-uom="cartStore.changeItemUOM"
								@edit-item="handleEditItem" />
						</div>
					</keep-alive>

					<!-- Action panel (Desktop): right column spanning cart and items -->
					<ActionPanel v-if="uiStore.isDesktop" class="col-start-2 row-start-1 row-span-2 min-w-0"
						:cart-empty="cartStore.isEmpty" :discount-percentage="cartStore.cartDiscountPercentage"
						:items="cartStore.invoiceItems" :subtotal="cartStore.subtotal" :tax-amount="cartStore.totalTax"
						:discount-amount="cartStore.totalDiscount" :rounding-adjustment="cartStore.roundingAdjustment"
						:currency="shiftStore.profileCurrency"
						@save-draft="handleSaveDraft" @show-drafts="openDraftDialog"
						@show-discount="uiStore.showCartDiscountDialog = true"
						@remove-discount="cartStore.clearCartDiscount" @show-return="openReturnDialog"
						@show-history="openHistoryDialog" @reprint-last="showReprintConfirm = true"
						@show-cancel-invoice="openCancelInvoiceDialog" @checkout="handleProceedToPayment" />

					<!-- Mobile Floating Cart Button -->
					<button v-if="
						!uiStore.isDesktop &&
						uiStore.mobileActiveTab === 'items' &&
						cartStore.itemCount > 0
					" @click="uiStore.setMobileTab('cart')"
						class="lg:hidden fixed bottom-20 end-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-full p-4 shadow-2xl hover:shadow-3xl hover:from-blue-700 hover:to-blue-800 active:from-blue-800 active:to-blue-900 transition-[background,box-shadow,transform] duration-200 z-50 touch-manipulation active:scale-95 ring-4 ring-blue-100"
						:aria-label="__('View cart with {0} items', [cartStore.itemCount])">
						<div class="relative">
							<svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"
								stroke-width="2.5">
								<path stroke-linecap="round" stroke-linejoin="round"
									d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
							</svg>
							<span
								class="absolute -top-2 -end-2 bg-red-500 text-white text-xs font-bold rounded-full min-w-[22px] h-[22px] px-1 flex items-center justify-center shadow-lg animate-pulse">
								{{ cartStore.itemCount }}
							</span>
						</div>
					</button>

					<!-- PWA Install Badge (Mobile Only) -->
					<InstallAppBadge />
				</div>
			</div>

			<!-- No Shift Placeholder -->
			<div v-else class="flex-1 flex items-center justify-center bg-gray-50 dark:bg-gray-950 p-4"
				style="max-height: calc(100vh - var(--header-height, 60px))">
				<div
					class="w-full max-w-md rounded-2xl bg-white dark:bg-gray-900 px-8 py-10 flex flex-col items-center text-center select-none">
					<div class="rounded-lg bg-white px-3 py-2">
						<img :src="blauesKreuzLogo" alt="Blaues Kreuz Schweiz" class="h-20 w-auto" draggable="false" />
					</div>
					<h3 class="mt-8 text-3xl font-bold text-gray-900 dark:text-gray-100">
						{{ __("Welcome to Brocki POS") }}
					</h3>
					<button type="button"
						class="mt-8 h-20 w-full rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-2xl font-bold flex items-center justify-center shadow-lg transition-colors duration-75 touch-manipulation"
						@click="uiStore.showOpenShiftDialog = true">
						{{ __("Open Shift") }}
					</button>
				</div>
			</div>

			<!-- Payment Dialog -->
			<PaymentDialog v-model="uiStore.showPaymentDialog" :grand-total="cartStore.grandTotal"
				:subtotal="cartStore.subtotal" :pos-profile="shiftStore.profileName"
				:currency="shiftStore.profileCurrency" :is-offline="offlineStore.isOffline"
				:allow-partial-payment="posSettingsStore.allowPartialPayment"
				:allow-credit-sale="posSettingsStore.allowCreditSale"
				:allow-customer-credit-payment="posSettingsStore.allowCustomerCreditPayment"
				:allow-write-off="posSettingsStore.allowWriteOffChange" :write-off-limit="shiftStore.writeOffLimit"
				:customer="cartStore.customer" :company="shiftStore.profileCompany"
				:additional-discount="cartStore.additionalDiscount" :items="cartStore.invoiceItems"
				:tax-amount="cartStore.totalTax"
				:target-doctype="cartStore.targetDoctype" :is-submitting="cartStore.isSubmitting"
				@payment-completed="handlePaymentCompleted"
				@update-additional-discount="handleAdditionalDiscountUpdate" />

			<!-- Customer Selection Dialog -->
			<CustomerDialog v-model="uiStore.showCustomerDialog" :pos-profile="shiftStore.profileName"
				@customer-selected="handleCustomerSelected" />

			<!-- Shift Opening Dialog -->
			<ShiftOpeningDialog v-model="uiStore.showOpenShiftDialog" @shift-opened="handleShiftOpened" />

			<!-- Shift Closing Dialog -->
			<ShiftClosingDialog v-model="uiStore.showCloseShiftDialog" :opening-shift="shiftStore.currentShift?.name"
				@shift-closed="handleShiftClosed" />

			<!-- Draft Invoices Dialog -->
			<DraftInvoicesDialog v-model="uiStore.showDraftDialog" :currency="shiftStore.profileCurrency"
				@load-draft="handleLoadDraft" @drafts-updated="draftsStore.updateDraftsCount" />

			<ReturnDialog v-model="uiStore.showReturnDialog" :currency="shiftStore.profileCurrency"
				@completed="handleReturnCompleted" />

			<!-- Cart Discount Dialog -->
			<CartDiscountDialog v-model="uiStore.showCartDiscountDialog"
				:current-percentage="cartStore.cartDiscountPercentage" @apply="cartStore.setCartDiscountPercentage" />

			<!-- Offers Dialog -->
			<OffersDialog ref="offersDialogRef" v-model="uiStore.showOffersDialog" :subtotal="cartStore.subtotal"
				:items="cartStore.invoiceItems" :pos-profile="shiftStore.profileName"
				:customer="cartStore.customer?.name || cartStore.customer" :company="shiftStore.profileCompany"
				:currency="shiftStore.profileCurrency" :applied-offers="cartStore.appliedOffers"
				@apply-offer="handleApplyOffer" @remove-offer="
					(offer) =>
						cartStore.removeOffer(
							offer,
							shiftStore.currentProfile,
							offersDialogRef.value
						)
				" />

			<PriceKeypadDialog v-model="uiStore.showPriceKeypad" :item="priceKeypadItem"
				@confirm="handlePriceEntered" />

			<!-- Batch/Serial Dialog -->
			<BatchSerialDialog v-model="uiStore.showBatchSerialDialog" :item="cartStore.pendingItem"
				:quantity="cartStore.pendingItemQty" :warehouse="shiftStore.profileWarehouse"
				:pos-profile="cartStore.posProfile" @batch-serial-selected="handleBatchSerialSelected" />

			<!-- Generic Item Selection Dialog -->
			<ItemSelectionDialog v-model="uiStore.showItemSelectionDialog" :item="cartStore.pendingItem"
				:mode="cartStore.selectionMode" :pos-profile="shiftStore.profileName"
				:currency="shiftStore.profileCurrency" @option-selected="handleOptionSelected" />

			<!-- Invoice History Dialog -->
			<InvoiceHistoryDialog v-model="uiStore.showHistoryDialog" :pos-profile="shiftStore.profileName"
				:pos-opening-shift="shiftStore.currentShift?.name" :currency="shiftStore.profileCurrency"
				@view-invoice="handleViewInvoice" @print-invoice="handleReprintInvoice"
				@return-created="handleReturnCreated" />

			<CancelInvoiceDialog v-model="uiStore.showCancelInvoiceDialog" :is-offline="offlineStore.isOffline"
				:pos-opening-shift="shiftStore.currentShift?.name"
				:currency="shiftStore.profileCurrency" />

			<!-- Offline Invoices Dialog -->
			<OfflineInvoicesDialog v-model="uiStore.showOfflineInvoicesDialog" :is-offline="offlineStore.isOffline"
				:pending-invoices="offlineStore.pendingInvoicesList" :is-syncing="offlineStore.isSyncing"
				:currency="shiftStore.profileCurrency" @sync-all="handleSyncAll"
				@refresh="offlineStore.loadPendingInvoices" />

			<!-- Create/Edit Customer Dialog -->
			<CreateCustomerDialog v-model="uiStore.showCreateCustomerDialog" :pos-profile="shiftStore.profileName"
				:initial-name="uiStore.initialCustomerName" :customer="editCustomer"
				@customer-created="handleCustomerCreated" @customer-updated="handleCustomerUpdated" />

			<!-- Promotion Management -->
			<PromotionManagement v-model="showPromotionManagement" :pos-profile="shiftStore.profileName"
				:company="shiftStore.profileCompany" :currency="shiftStore.profileCurrency"
				@promotion-saved="handlePromotionSaved" />

			<!-- POS Settings -->
			<POSSettings v-model="showPOSSettings" :pos-profile="shiftStore.profileName" />

			<!-- Invoice Management -->
			<InvoiceManagement v-model="showInvoiceManagement" :pos-profile="shiftStore.profileName"
				:currency="shiftStore.profileCurrency" :history-invoices="invoiceHistoryData"
				:draft-invoices="draftsStore.drafts" @view-invoice="handleViewInvoice"
				@print-invoice="handleReprintInvoice" @load-draft="handleLoadDraftFromManagement"
				@delete-draft="handleDeleteDraft" @refresh-history="loadInvoiceHistoryData" />

			<!-- Invoice Detail Dialog -->
			<InvoiceDetailDialog v-model="showInvoiceDetail" :invoice-name="selectedInvoiceForView"
				:pos-profile="shiftStore.profileName" :currency="shiftStore.profileCurrency" />


			<!-- Remove Item Confirmation Dialog -->
			<Dialog disable-outside-click-to-close :model-value="!!itemPendingRemoval"
				@update:model-value="(open) => !open && (itemPendingRemoval = null)" :options="{ size: 'md' }">
				<template #body>
					<div class="bg-white dark:bg-gray-900 p-5 select-none text-start">
						<h3 class="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
							{{ __("Remove Item?") }}
						</h3>
						<p class="mb-6 text-lg text-gray-700 dark:text-gray-300">
							{{ __("Remove {0} from cart?", [itemPendingRemoval?.item_name || itemPendingRemoval?.item_code]) }}
						</p>
						<div class="grid grid-cols-2 gap-3">
							<button type="button"
								class="h-20 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-xl font-semibold hover:bg-gray-200 active:bg-gray-300 dark:hover:bg-gray-700 dark:active:bg-gray-600 transition-colors duration-75 touch-manipulation"
								@click="itemPendingRemoval = null">
								{{ __("Cancel") }}
							</button>
							<button type="button"
								class="h-20 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-xl font-bold shadow-lg transition-colors duration-75 touch-manipulation"
								@click="confirmRemoveItem">
								{{ __("Remove") }}
							</button>
						</div>
					</div>
				</template>
			</Dialog>

			<!-- Reprint Last Invoice Confirmation Dialog -->
			<Dialog disable-outside-click-to-close v-model="showReprintConfirm" :options="{ size: 'md' }">
				<template #body>
					<div class="bg-white dark:bg-gray-900 p-5 select-none text-start">
						<h3 class="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
							{{ __("Reprint Invoice?") }}
						</h3>
						<p class="mb-6 text-lg text-gray-700 dark:text-gray-300">
							{{ __("The last receipt will be printed again") }}
						</p>
						<div class="grid grid-cols-2 gap-3">
							<button type="button"
								class="h-20 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-xl font-semibold hover:bg-gray-200 active:bg-gray-300 dark:hover:bg-gray-700 dark:active:bg-gray-600 transition-colors duration-75 touch-manipulation"
								@click="showReprintConfirm = false">
								{{ __("Cancel") }}
							</button>
							<button type="button"
								class="h-20 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-xl font-bold shadow-lg transition-colors duration-75 touch-manipulation"
								@click="confirmReprintLastInvoice">
								{{ __("Print") }}
							</button>
						</div>
					</div>
				</template>
			</Dialog>

			<!-- Shift from an earlier day (fallback while the server can't confirm it was closed).
			     Only :model-value is bound, so Escape / outside clicks can't close it -->
			<Dialog disable-outside-click-to-close
				:model-value="shiftStore.isShiftFromEarlierDay" :options="{ size: 'md' }">
				<template #body>
					<div class="bg-white dark:bg-gray-900 p-5 select-none text-start">
						<h3 class="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-3">
							{{ __("Shift closed") }}
						</h3>
						<p class="text-lg text-gray-700 dark:text-gray-300 mb-5">
							{{ __("This shift is from a previous day and was closed automatically. Please reload the page or restart the system.") }}
						</p>
						<button type="button"
							class="h-20 w-full rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-xl font-bold shadow-lg transition-colors duration-75 touch-manipulation"
							@click="reloadPage">
							{{ __("Reload") }}
						</button>
					</div>
				</template>
			</Dialog>

			<!-- Logout Confirmation Dialog (same look as the clear cart dialog) -->
			<Dialog disable-outside-click-to-close v-model="uiStore.showLogoutDialog" :options="{ size: 'md' }"
				:dismissable="!session.logout.loading">
				<template #body>
					<div class="bg-white dark:bg-gray-900 p-5 select-none text-start">
						<h3 class="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
							{{ shiftStore.hasOpenShift ? __("Your Shift is Still Open!") : __("Sign Out?") }}
						</h3>
						<p class="mb-6 text-lg text-gray-700 dark:text-gray-300">
							{{
								shiftStore.hasOpenShift
									? __("Close your shift first to save all transactions properly")
									: __("You will be logged out of POS Next")
							}}
						</p>

						<button v-if="shiftStore.hasOpenShift" type="button" :disabled="session.logout.loading"
							class="mb-3 w-full h-20 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active disabled:bg-primary-disabled disabled:shadow-none text-white text-xl font-bold shadow-lg transition-colors duration-75 touch-manipulation"
							@click="logoutWithCloseShift">
							{{ __("Close Shift & Sign Out") }}
						</button>

						<div class="grid grid-cols-2 gap-3">
							<button type="button" :disabled="session.logout.loading"
								class="h-20 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-xl font-semibold hover:bg-gray-200 active:bg-gray-300 dark:hover:bg-gray-700 dark:active:bg-gray-600 disabled:opacity-50 transition-colors duration-75 touch-manipulation"
								@click="uiStore.showLogoutDialog = false">
								{{ __("Cancel") }}
							</button>
							<button type="button" :disabled="session.logout.loading"
								class="h-20 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active disabled:bg-primary-disabled disabled:shadow-none text-white text-xl font-bold shadow-lg transition-colors duration-75 touch-manipulation"
								@click="confirmLogout">
								<template v-if="session.logout.loading">{{ __("Signing Out...") }}</template>
								<template v-else>{{ shiftStore.hasOpenShift ? __("Skip & Sign Out") : __("Sign Out")
									}}</template>
							</button>
						</div>
					</div>
				</template>
			</Dialog>

			<!-- Change Dialog: shown after "Complete Payment", drawer is open and the receipt is printing -->
			<Dialog disable-outside-click-to-close v-model="uiStore.showSuccessDialog" :options="{ size: 'lg' }">
				<template #body>
					<div class="bg-white dark:bg-gray-900 p-5 select-none text-start">
						<!-- Returns only need the cash to pay out -->
						<div v-if="uiStore.lastIsReturn" class="mb-6 rounded-xl flex items-center justify-between gap-2 px-5 py-5 bg-green-50 dark:bg-green-900/30">
							<span class="text-3xl font-bold text-gray-900 dark:text-gray-100">{{ __("Refund") }}</span>
							<span class="text-[64px] leading-none font-bold text-gray-900 dark:text-gray-100 tabular-nums">{{ formatCurrency(-uiStore.lastInvoiceTotal) }}</span>
						</div>
						<div v-else class="mb-6 rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700 overflow-hidden">
							<div class="flex items-baseline justify-between gap-2 px-5 py-3">
								<span class="text-xl font-semibold text-gray-600 dark:text-gray-400">{{ __("Total") }}</span>
								<span class="text-2xl font-bold text-gray-900 dark:text-gray-100 tabular-nums">{{ formatCurrency(uiStore.lastInvoiceTotal) }}</span>
							</div>
							<div class="flex items-baseline justify-between gap-2 px-5 py-3">
								<span class="text-xl font-semibold text-gray-600 dark:text-gray-400">{{ __("Paid") }}</span>
								<span class="text-2xl font-bold text-gray-900 dark:text-gray-100 tabular-nums">{{ formatCurrency(uiStore.lastPaidAmount) }}</span>
							</div>
							<!-- The change is what the cashier needs to read at a glance -->
							<div class="flex items-center justify-between gap-2 px-5 py-5 bg-green-50 dark:bg-green-900/30">
								<span class="text-3xl font-bold text-gray-900 dark:text-gray-100">{{ __("Change Due") }}</span>
								<span class="text-[64px] leading-none font-bold text-gray-900 dark:text-gray-100 tabular-nums">{{ formatCurrency(uiStore.lastChangeAmount) }}</span>
							</div>
						</div>
						<button type="button"
							class="w-full h-20 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-2xl font-bold shadow-lg transition-colors duration-75 touch-manipulation"
							@click="uiStore.showSuccessDialog = false">
							{{ __("OK") }}
						</button>
					</div>
				</template>
			</Dialog>

			<!-- Error Dialog -->
			<Dialog disable-outside-click-to-close v-model="uiStore.showErrorDialog"
				:options="{ title: uiStore.errorDialogTitle || __('Error'), size: 'md' }">
				<template #body-content>
					<div class="py-3">
						<p class="text-sm text-gray-700 whitespace-pre-line">
							{{ uiStore.errorDialogMessage || __("An unexpected error occurred.") }}
						</p>
						<div v-if="uiStore.errorDetails" class="mt-3 pt-3 border-t border-gray-200">
							<p class="text-xs text-gray-500">{{ uiStore.errorDetails }}</p>
						</div>
					</div>
				</template>
				<template #actions>
					<div class="flex justify-between items-center w-full">
						<div></div>
						<div class="flex gap-2">
							<Button variant="subtle" @click="uiStore.clearError()">
								{{ __("Close") }}
							</Button>
							<Button v-if="uiStore.errorRetryAction" variant="solid" @click="handleErrorRetry">
								{{ __("Try Again") }}
							</Button>
						</div>
					</div>
				</template>
			</Dialog>

			<!-- Clear Cache Overlay -->
			<ClearCacheOverlay ref="clearCacheOverlayRef" :show="showClearCacheDialog"
				@cancel="showClearCacheDialog = false" @confirm="confirmClearCache" />
		</template>

		<!-- Session Lock Screen (outside v-if/v-else so it renders even during loading) -->
		<SessionLockScreen />
	</div>
</template>

<script>
// Module-scoped init guard — prevents redundant heavy initialization
// when component remounts due to translationVersion changes.
// Tracks the profile+shift key so a user/shift change correctly re-initializes.
let _initializedKey = null
let _posInitPromise = null
</script>

<script setup>
import ShiftClosingDialog from "@/components/ShiftClosingDialog.vue";
import ShiftOpeningDialog from "@/components/ShiftOpeningDialog.vue";
import ClearCacheOverlay from "@/components/common/ClearCacheOverlay.vue";
import SessionLockScreen from "@/components/common/SessionLockScreen.vue";
import LoadingSpinner from "@/components/common/LoadingSpinner.vue";
import POSHeader from "@/components/pos/POSHeader.vue";
import BatchSerialDialog from "@/components/sale/BatchSerialDialog.vue";
import ActionPanel from "@/components/sale/ActionPanel.vue";
import PriceKeypadDialog from "@/components/sale/PriceKeypadDialog.vue";
import { generateUUID } from "@/utils/offline/uuid";
import CartDiscountDialog from "@/components/sale/CartDiscountDialog.vue";
import CreateCustomerDialog from "@/components/sale/CreateCustomerDialog.vue";
import CustomerDialog from "@/components/sale/CustomerDialog.vue";
import DraftInvoicesDialog from "@/components/sale/DraftInvoicesDialog.vue";
import InvoiceCart from "@/components/sale/InvoiceCart.vue";
import InvoiceHistoryDialog from "@/components/sale/InvoiceHistoryDialog.vue";
import CancelInvoiceDialog from "@/components/sale/CancelInvoiceDialog.vue";
import ItemSelectionDialog from "@/components/sale/ItemSelectionDialog.vue";
import ItemsSelector from "@/components/sale/ItemsSelector.vue";
import OffersDialog from "@/components/sale/OffersDialog.vue";
import OfflineInvoicesDialog from "@/components/sale/OfflineInvoicesDialog.vue";
import PaymentDialog from "@/components/sale/PaymentDialog.vue";
import PromotionManagement from "@/components/sale/PromotionManagement.vue";
import ReturnDialog from "@/components/sale/ReturnDialog.vue";
import POSSettings from "@/components/settings/POSSettings.vue";
import InvoiceManagement from "@/components/invoices/InvoiceManagement.vue";
import InvoiceDetailDialog from "@/components/invoices/InvoiceDetailDialog.vue";
import { useRealtimeStock } from "@/composables/useRealtimeStock";
import { openCustomerDisplayWindow, useCustomerDisplayPublisher } from "@/composables/useCustomerDisplay";
import { useSessionLock } from "@/composables/useSessionLock";
import { usePOSEvents } from "@/composables/usePOSEvents";
import { useLocale } from "@/composables/useLocale";
import { session } from "@/data/session";
import { useUserData } from "@/data/user";
import { parseError } from "@/utils/errorHandler";
import { cleanupUserSession } from "@/utils/sessionCleanup";
import { offlineWorker } from "@/utils/offline/workerClient";
import { cacheInvoiceHistory, getCachedInvoiceHistory } from "@/utils/offline/sync";
import { buildReceiptContext, buildReceiptContextFromInvoice, printReceipt } from "@/print/receipt";
import { userData } from "@/data/user";
import { qzConnected, connect as qzConnect, disconnect as qzDisconnect } from "@/utils/qzTray";

import { Button, Dialog, createResource } from "frappe-ui";
import blauesKreuzLogo from "@/assets/blaues-kreuz-logo.svg";
import { call } from "@/utils/apiWrapper";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useToast } from "@/composables/useToast";

import { useCustomerSearchStore } from "@/stores/customerSearch";
import { useItemSearchStore } from "@/stores/itemSearch";
import { useStockStore } from "@/stores/stock";
// Pinia Stores
import { usePOSCartStore } from "@/stores/posCart";
import { usePOSDraftsStore } from "@/stores/posDrafts";
import { usePOSSettingsStore } from "@/stores/posSettings";
import { usePOSShiftStore } from "@/stores/posShift";
import { usePOSSyncStore } from "@/stores/posSync";
import { usePOSUIStore } from "@/stores/posUI";
import { useBootstrapStore } from "@/stores/bootstrap";
import { logger } from "@/utils/logger";
import { shouldValidateItemStock } from "@/utils/stockValidator";

// Initialize stores
const cartStore = usePOSCartStore();
const shiftStore = usePOSShiftStore();
const uiStore = usePOSUIStore();
const offlineStore = usePOSSyncStore();
const draftsStore = usePOSDraftsStore();
const posSettingsStore = usePOSSettingsStore();
const itemStore = useItemSearchStore();
const stockStore = useStockStore();
const customerSearchStore = useCustomerSearchStore();
const bootstrapStore = useBootstrapStore();

useCustomerDisplayPublisher({
	cartStore,
	currency: () => shiftStore.profileCurrency,
});
// Note: settingsStore is an alias to posSettingsStore (same Pinia store singleton)
const settingsStore = posSettingsStore;

// Real-time stock updates
const { onStockUpdate } = useRealtimeStock();

// Session lock (inactivity + tab-refocus)
const { configure: configureSessionLock, startActivityTracking, stopActivityTracking } = useSessionLock();

// POS Events system
const {
	onWarehouseChanged,
	onPricingChanged,
	onStockPolicyChanged,
	onSettingsChanged,
	onSalesOperationsChanged,
} = usePOSEvents();

// Initialize toast
const { showSuccess, showError, showWarning } = useToast();

// Initialize logger
const log = logger.create("POSSale");

// User data composable
const { userName, userImage } = useUserData();

// Locale composable for RTL support
const { isRTL } = useLocale();

// Component refs
const itemsSelectorRef = ref(null);
const priceKeypadItem = ref(null);
const offersDialogRef = ref(null);
const containerRef = ref(null);
const dividerRef = ref(null);
const pendingPaymentAfterCustomer = ref(false);
const logoutAfterClose = ref(false);
const editCustomer = ref(null); // Customer being edited (null for create mode)
const showClearCacheDialog = ref(false);
const clearCacheOverlayRef = ref(null);

// Debounce timer for offer reapplication
const offerReapplyTimer = ref(null);

// Performance: Cache previous cart state to avoid unnecessary reapplications
let previousCartHash = "";

// Helper function to compute cart hash
function computeCartHash() {
	return cartStore.invoiceItems
		.map(
			(i) =>
				`${i.item_code}-${i.quantity}-${i.rate}-${i.discount_percentage || 0}-${i.discount_amount || 0
				}-${i.uom || ""}-${i.warehouse || ""}`
		)
		.join("|");
}

// Promotion dialog
const showPromotionManagement = ref(false);

// Settings dialog
const showPOSSettings = ref(false);

// Invoice Management dialog
const showInvoiceManagement = ref(false);

// Invoice Detail dialog
const showInvoiceDetail = ref(false);
const selectedInvoiceForView = ref(null);

// Invoice history data (used by InvoiceManagement component)
const invoiceHistoryData = ref([]);

// Stock sync status
const isStockSyncActive = ref(false);

// Warehouses state and resource
const warehousesList = ref([]);

const warehousesResource = createResource({
	url: "pos_next.api.pos_profile.get_warehouses",
	makeParams() {
		return {
			pos_profile: shiftStore.profileName,
		};
	},
	auto: false,
	onSuccess(data) {
		const warehouses = data?.message || data || [];
		warehousesList.value = warehouses;
	},
	onError(error) {
		log.error("Error loading warehouses:", error);
		warehousesList.value = [];
	},
});

// Watch for profile changes to load warehouses
watch(
	() => shiftStore.profileName,
	(newProfile) => {
		if (newProfile) {
			warehousesResource.reload();
		}
	},
	{ immediate: true }
);

const canAccessShiftActions = computed(() => shiftStore.hasOpenShift);

/** Desk link only for users with the Nexus POS Manager role (from bootstrap API). */
const canSwitchToDesk = computed(() => Boolean(bootstrapStore.data?.can_switch_to_desk));

// Resize state
let resizeState = null;
let bodyStyleSnapshot = null;

onMounted(async () => {
	// Window resize listeners (passive for better performance)
	const handleResize = () => {
		uiStore.setWindowWidth(window.innerWidth);
		updateLayoutBounds();
	};
	window.addEventListener("resize", handleResize, { passive: true });

	// Set up real-time stock update listener
	const cleanup = onStockUpdate(async (stockUpdates) => {
		// Filter updates to only include items from our warehouse(s)
		const profileWarehouses = shiftStore.profileWarehouse
			? [shiftStore.profileWarehouse]
			: warehousesList.value.map((w) => w.warehouse_name || w.name);

		const relevantUpdates = stockUpdates.filter((update) =>
			profileWarehouses.includes(update.warehouse)
		);

		if (relevantUpdates.length > 0) {
			// Apply stock updates - Pinia auto-updates UI!
			stockStore.update(relevantUpdates);
			await offlineWorker.updateStockQuantities(relevantUpdates);
		}
	});

	// Set up POS events listeners
	// Listen to warehouse changes from settings
	onWarehouseChanged(async ({ newWarehouse, oldWarehouse }) => {
		log.info(`Event: Warehouse changed from ${oldWarehouse} to ${newWarehouse}`);
		await handleWarehouseChanged(newWarehouse);
	});

	// Listen to pricing changes from settings
	onPricingChanged(async ({ changes }) => {
		log.info("Event: Pricing settings changed", changes);

		// Recalculate cart items if there are any
		if (cartStore.invoiceItems.length > 0) {
			cartStore.invoiceItems.forEach((item) => {
				cartStore.recalculateItem(item);
			});
			cartStore.rebuildIncrementalCache();

			showSuccess(__("Discount settings changed. Cart recalculated."));
		}
	});

	// Listen to stock policy changes
	onStockPolicyChanged(({ changes, requiresReload }) => {
		log.info("Event: Stock policy changed", changes);

		if (changes.allow_negative_stock) {
			const isNowAllowed = changes.allow_negative_stock.new;

			const message = isNowAllowed
				? __("Negative stock sales are now allowed")
				: __("Negative stock sales are now restricted");

			showSuccess(message);
		}
	});

	// Listen to sales operations changes
	onSalesOperationsChanged(({ changes }) => {
		log.info("Event: Sales operations settings changed", changes);

		// Reload settings in the store to get fresh values
		posSettingsStore.reloadSettings();

		// Show notification for specific important changes
		const changeLabels = {
			allow_credit_sale: __("Credit Sale"),
			allow_return: __("Returns"),
			allow_write_off_change: __("Write Off Change"),
			allow_partial_payment: __("Partial Payment"),
			silent_print: __("Silent Print"),
		};

		const changedSettings = Object.keys(changes)
			.map((key) => changeLabels[key])
			.filter(Boolean)
			.join(", ");

		if (changedSettings) {
			showSuccess(__("{0} settings applied immediately", [changedSettings]));
		}
	});

	// Listen to general settings changes (catch-all for any setting change)
	onSettingsChanged(async ({ changes }) => {
		log.info("Event: Settings changed", changes);

		// Reload settings to ensure all computed properties are fresh
		await posSettingsStore.reloadSettings();

		// Reconfigure session lock in case security settings changed
		configureSessionLock({
			enabled: posSettingsStore.enableSessionLock,
			timeoutMinutes: posSettingsStore.sessionLockTimeout,
		});
	});

	// QZ Tray lifecycle — lazy connect when silent print is enabled
	watch(
		() => posSettingsStore.silentPrint,
		async (enabled) => {
			if (enabled) {
				await qzConnect();
			} else {
				await qzDisconnect();
			}
		},
		{ immediate: true }
	);

	// On each visibility change we ask the server if the shift is still active
	// to prevent issues with cached shifts when a pc has not been shut down over night
	// and the shift auto closed
	const handleVisibilityChange = () => {
		if (document.visibilityState === "visible") recheckShift();
	};
	document.addEventListener("visibilitychange", handleVisibilityChange);

	// Store cleanup function for unmount
	onUnmounted(() => {
		document.removeEventListener("visibilitychange", handleVisibilityChange);
		cleanup();
		stopActivityTracking();
		qzDisconnect();
	});

	try {
		// Start timers for current time and shift duration
		shiftStore.startTimers();

		// Skip heavy initialization if already completed for this profile+shift
		// (e.g., remount from translationVersion change). Pinia stores are
		// singletons — their state survives component remounts.
		// We include the shift name in the key so that a different user's shift
		// (even on the same POS Profile) correctly triggers re-initialization.
		const currentInitKey = `${shiftStore.profileName}::${shiftStore.currentShift?.name}`;
		if (_initializedKey && _initializedKey === currentInitKey) {
			log.debug("Skipping init — already initialized (remount)");
			startActivityTracking();
			updateLayoutBounds();
			return;
		}

		// If another mount is already running init, wait for it instead of duplicating
		if (_posInitPromise) {
			log.debug("Init already in progress, waiting...");
			try {
				await _posInitPromise;
			} catch {
				// Original caller handles errors; this mount just waits
			}
			if (_initializedKey) startActivityTracking();
			updateLayoutBounds();
			return;
		}

		_posInitPromise = initPOS();
		await _posInitPromise;
		_posInitPromise = null;

		// Start session lock tracking only after POS is fully ready
		if (_initializedKey) startActivityTracking();

		updateLayoutBounds();
	} catch (error) {
		_posInitPromise = null;
		log.error("Error checking shift:", error);
	} finally {
		uiStore.setLoading(false);
	}

	async function initPOS() {
		const hasShift = await shiftStore.checkShift();

		// No shift: show the welcome screen; the cashier taps "Open Shift"
		if (!hasShift) return;

		if (!shiftStore.currentProfile) return;

		cartStore.posProfile = shiftStore.profileName;
		cartStore.posOpeningShift = shiftStore.currentShift?.name;

		// Set warehouse context early (synchronous, no API call)
		if (shiftStore.profileWarehouse) {
			stockStore.setWarehouse(shiftStore.profileWarehouse);
		}

		// Fire independent operations in parallel while settings load.
		// Settings must complete before tax rules, but the rest are independent.
		const settingsPromise = posSettingsStore.loadSettings(shiftStore.profileName);

		const backgroundOps = Promise.allSettled([
			cartStore.setDefaultCustomer(),
			offlineStore.isOffline
				? offlineStore.checkOfflineCacheAvailability()
				: offlineStore.preloadDataForOffline(shiftStore.currentProfile),
			draftsStore.updateDraftsCount(),
		]);

		// Wait for settings (required for tax rules) + all background ops
		const [settingsResult] = await Promise.allSettled([settingsPromise, backgroundOps]);

		if (settingsResult.status === "rejected") {
			log.error("Failed to load POS settings:", settingsResult.reason);
			return;
		}

		log.info("POS Settings loaded:", {
			allowPartialPayment: posSettingsStore.allowPartialPayment,
		});

		// Configure session lock from settings
		configureSessionLock({
			enabled: posSettingsStore.enableSessionLock,
			timeoutMinutes: posSettingsStore.sessionLockTimeout,
		});

		// Load tax rules (depends on settings being loaded)
		await cartStore.loadTaxRules(shiftStore.profileName);

		_initializedKey = `${shiftStore.profileName}::${shiftStore.currentShift?.name}`;
	}
});

function reloadPage() {
	window.location.reload();
}

// We have to actively check if a shift has been closed remotely by the background job to prevent
// any issues with syncing invoices
watch(
	() => shiftStore.isShiftFromEarlierDay,
	(stale) => {
		if (stale && !offlineStore.isOffline) shiftStore.checkShift();
	}
);

async function recheckShift() {
	if (!shiftStore.hasOpenShift || offlineStore.isOffline) return;
	if (uiStore.showPaymentDialog || cartStore.isSubmitting) return;

	try {
		await shiftStore.checkShift();
	} catch (error) {
		log.warn("Shift recheck failed:", error);
	}
}

watch(
	() => offlineStore.isOffline,
	(isOffline) => {
		if (!isOffline) recheckShift();
	}
);


watch(
	() => shiftStore.hasOpenShift,
	(value) => {
		if (value && typeof window !== "undefined") {
			updateLayoutBounds();
			return;
		}

		uiStore.showDraftDialog = false;
		uiStore.showHistoryDialog = false;
		uiStore.showReturnDialog = false;
	}
);

// Watch for cart changes to re-apply offers
// Comprehensive watcher that detects all cart changes including:
// - Items added/removed (length changes)
// - Quantity changes
// - Rate/price changes
// - Discount changes
// - Item properties that affect offers
watch(
	() => computeCartHash(),
	(newHash) => {
		// Only proceed if there are applied offers
		if (cartStore.appliedOffers.length === 0) {
			return;
		}

		// Skip if cart content hasn't actually changed
		if (newHash === previousCartHash) {
			return;
		}

		previousCartHash = newHash;

		// Clear existing timer to prevent multiple API calls
		if (offerReapplyTimer.value) {
			clearTimeout(offerReapplyTimer.value);
		}

		// Set new timer - reapply offers after 500ms of no changes
		offerReapplyTimer.value = setTimeout(async () => {
			await cartStore.reapplyOffer(shiftStore.currentProfile);
		}, 500);
	}
);

// Watch for customer changes - customer affects which offers are applicable
watch(
	() => cartStore.customer,
	(newCustomer, oldCustomer) => {
		const newCustomerName = newCustomer?.name || newCustomer;
		const oldCustomerName = oldCustomer?.name || oldCustomer;

		// Only reapply if customer actually changed
		if (newCustomerName !== oldCustomerName) {
			// Clear existing timer
			if (offerReapplyTimer.value) {
				clearTimeout(offerReapplyTimer.value);
			}

			// Reapply offers immediately when customer changes
			// This will discover newly eligible offers even if cart has no current offers
			offerReapplyTimer.value = setTimeout(async () => {
				await cartStore.reapplyOffer(shiftStore.currentProfile);
			}, 300);
		}
	},
	{ deep: true }
);

// Watch for applied offers changes - handle when offers are added/removed
watch(
	() => cartStore.appliedOffers.length,
	() => {
		// When offers are added or removed, update the cart hash to reflect new state
		if (cartStore.invoiceItems.length > 0) {
			previousCartHash = computeCartHash();
		}
	}
);

// ============================================================================
// PERIODIC STOCK SYNC - Setup when items are loaded
// ============================================================================

// Track if periodic sync has been initialized
let periodicSyncConfigured = false;
let lastSyncWarehouse = null;
let lastSyncItemSignature = "";

// Watch for items to be loaded or changed, then configure periodic stock sync
watch(
	() => {
		const items = itemStore.allItems;
		const warehouse = shiftStore.profileWarehouse;
		const count = items.length;

		// Create signature from item codes to detect catalog changes even with same count
		const signature =
			count > 0
				? `${items[0]?.item_code || ""}-${items[Math.floor(count / 2)]?.item_code || ""}-${items[count - 1]?.item_code || ""
				}`
				: "";

		return { count, warehouse, signature };
	},
	async ({ count, warehouse, signature }, oldValue) => {
		// Only proceed if we have a warehouse and items are loaded
		if (!warehouse || count === 0) return;

		const warehouseChanged = warehouse !== lastSyncWarehouse;
		const itemsChanged = signature !== lastSyncItemSignature;

		// Initial configuration when items first load
		if (!periodicSyncConfigured && count > 0) {
			log.info(`Items loaded (${count}), configuring periodic stock sync`);
			await setupPeriodicStockSync(warehouse);
			periodicSyncConfigured = true;
			lastSyncWarehouse = warehouse;
			lastSyncItemSignature = signature;
		}
		// Update configuration when warehouse changes or items change (including replacements)
		else if (periodicSyncConfigured && (warehouseChanged || itemsChanged)) {
			if (warehouseChanged) {
				log.info(
					`Warehouse changed (${lastSyncWarehouse} → ${warehouse}), updating periodic stock sync`
				);
			} else {
				log.info(
					`Items changed (catalog replacement or new items), updating periodic stock sync`
				);
			}
			await updatePeriodicStockSyncItems(warehouse);
			lastSyncWarehouse = warehouse;
			lastSyncItemSignature = signature;
		}
	}
);

onUnmounted(() => {
	window.removeEventListener("resize", () => {
		uiStore.setWindowWidth(window.innerWidth);
		updateLayoutBounds();
	});
	stopResize();

	// Stop periodic stock sync on unmount
	offlineWorker.stopStockSync().catch(() => { });
});

// ============================================================================
// PERIODIC STOCK SYNC
// ============================================================================

/**
 * Setup and start periodic stock sync from worker (called when items first load)
 */
async function setupPeriodicStockSync(warehouse) {
	try {
		// Check if user has enabled stock sync in settings
		let syncEnabled = false;
		let syncIntervalMs = 60000; // Default 60 seconds

		try {
			const savedSettings = localStorage.getItem("pos_stock_sync_settings");
			if (savedSettings) {
				const parsed = JSON.parse(savedSettings);
				syncEnabled = parsed.enabled ?? false;
				syncIntervalMs = (parsed.intervalSeconds ?? 60) * 1000;
			}
		} catch (error) {
			log.error("Failed to load stock sync settings:", error);
		}

		// Get all currently loaded item codes from the item store
		const itemCodes = itemStore.allItems.map((item) => item.item_code);

		// Configure stock sync with warehouse and items
		const config = await offlineWorker.configureStockSync({
			warehouse,
			itemCodes,
			intervalMs: syncIntervalMs,
		});

		log.info("Periodic stock sync configured:", config);

		// Only start sync if user has enabled it
		if (syncEnabled) {
			const result = await offlineWorker.startStockSync();
			log.success("Periodic stock sync started:", result.status);
			isStockSyncActive.value = true;
		} else {
			log.info("Stock sync is disabled in settings (not starting)");
			isStockSyncActive.value = false;
		}

		// Listen for stock sync completion events (regardless of enabled state)
		window.addEventListener("stockSyncComplete", handleStockSyncComplete);
		window.addEventListener("stockSyncError", handleStockSyncError);

		// Poll stock sync status every 10 seconds to update the indicator
		const statusPollInterval = setInterval(async () => {
			try {
				const status = await offlineWorker.getStockSyncStatus();
				isStockSyncActive.value = status.enabled;
			} catch (error) {
				// Ignore errors
			}
		}, 10000);

		// Cleanup on unmount
		onUnmounted(() => {
			clearInterval(statusPollInterval);
		});
	} catch (error) {
		log.error("Failed to setup periodic stock sync:", error);
	}
}

/**
 * Handle stock sync completion from worker
 */
async function handleStockSyncComplete(event) {
	const { updated, total, duration } = event.detail;

	log.success(`Background stock sync: ${updated}/${total} items updated in ${duration}ms`);

	// The worker has already updated IndexedDB
	// Now we need to refresh the Pinia stock store from IndexedDB or server
	if (updated > 0) {
		// Trigger a refresh of displayed stock
		// Note: refresh() now preserves reservations internally
		try {
			await stockStore.refresh(null, shiftStore.profileWarehouse);
		} catch (err) {
			log.error("Failed to refresh stock after background sync:", err);
		}

		// Refresh cache stats to update the "Last Sync" timestamp in the tooltip
		try {
			const stats = await offlineWorker.getCacheStats();
			itemStore.cacheStats = stats;
		} catch (error) {
			log.error("Failed to refresh cache stats:", error);
		}
	}
}

/**
 * Handle stock sync errors from worker
 */
function handleStockSyncError(event) {
	const { message } = event.detail;
	log.warn("Background stock sync error:", message);
}

/**
 * Update periodic stock sync with newly loaded items
 * Called when more items are loaded dynamically (pagination, background cache)
 */
async function updatePeriodicStockSyncItems(warehouse) {
	try {
		// Get all currently loaded item codes
		const itemCodes = itemStore.allItems.map((item) => item.item_code);

		// Reconfigure worker with updated item list
		await offlineWorker.configureStockSync({
			warehouse,
			itemCodes,
			// Keep existing interval setting
		});

		log.info(`Updated periodic stock sync with ${itemCodes.length} items`);
	} catch (error) {
		log.error("Failed to update periodic stock sync items:", error);
	}
}

// Cleanup event listeners on unmount
onUnmounted(() => {
	window.removeEventListener("stockSyncComplete", handleStockSyncComplete);
	window.removeEventListener("stockSyncError", handleStockSyncError);
});

// Handlers
async function handleShiftOpened() {
	uiStore.showOpenShiftDialog = false;
	if (!shiftStore.currentProfile) return;

	cartStore.posProfile = shiftStore.profileName;
	cartStore.posOpeningShift = shiftStore.currentShift?.name;

	// Set warehouse context early (synchronous, no API call)
	if (shiftStore.profileWarehouse) {
		stockStore.setWarehouse(shiftStore.profileWarehouse);
	}

	// Mirror initPOS: fire independent operations in parallel while settings load
	const settingsPromise = posSettingsStore.loadSettings(shiftStore.profileName);

	const backgroundOps = Promise.allSettled([
		cartStore.setDefaultCustomer(),
		offlineStore.isOffline
			? offlineStore.checkOfflineCacheAvailability()
			: offlineStore.preloadDataForOffline(shiftStore.currentProfile),
		draftsStore.updateDraftsCount(),
	]);

	// Wait for settings (required for tax rules) + all background ops
	const [settingsResult] = await Promise.allSettled([settingsPromise, backgroundOps]);

	if (settingsResult.status === "rejected") {
		log.error("Failed to load POS settings:", settingsResult.reason);
		return;
	}

	// Configure session lock from settings
	configureSessionLock({
		enabled: posSettingsStore.enableSessionLock,
		timeoutMinutes: posSettingsStore.sessionLockTimeout,
	});

	// Load tax rules (depends on settings being loaded)
	await cartStore.loadTaxRules(shiftStore.profileName);

	_initializedProfile = shiftStore.profileName;

	// Start session lock tracking now that a shift is open and POS is ready
	startActivityTracking();
	showSuccess(__("You can now start making sales"));
}

async function handleShiftClosed() {
	uiStore.showCloseShiftDialog = false;
	showSuccess(__("Shift closed successfully"));

	// Check if logout should happen after closing shift
	if (logoutAfterClose.value) {
		logoutAfterClose.value = false;
		_initializedKey = null;
		await cleanupUserSession();
		session.logout.submit();
	}
	// Otherwise the welcome screen with "Open Shift" is shown
}

function handleItemSelected(item) {
	// Early out-of-stock guard — prevent opening dialogs for zero-stock items
	// Full qty validation happens in cartStore.addItem()
	if (!item.has_variants && settingsStore.shouldEnforceStockValidation() && shouldValidateItemStock(item)) {
		const actualQty = item.actual_qty ?? item.stock_qty ?? 0;
		if (actualQty <= 0) {
			uiStore.showError(
				__("Insufficient Stock"),
				__('"{0}" is out of stock in warehouse "{1}".', [
					item.item_name,
					item.warehouse || shiftStore.profileWarehouse,
				]),
				__("Item: {0}", [item.item_code])
			);
			return;
		}
	}

	// Check for variants
	if (item.has_variants) {
		cartStore.setPendingItem(item, 1, "variant");
		uiStore.showItemSelectionDialog = true;
		return;
	}

	// Check for UOMs
	if (item.item_uoms && item.item_uoms.length > 0) {
		cartStore.setPendingItem(item, 1, "uom");
		uiStore.showItemSelectionDialog = true;
		return;
	}

	// Check for batch/serial
	if (item.has_batch_no || item.has_serial_no) {
		cartStore.setPendingItem(item, 1);
		uiStore.showBatchSerialDialog = true;
		return;
	}

	// Ask for the piece price, then add to cart (see handlePriceEntered)
	priceKeypadItem.value = item;
	uiStore.showPriceKeypad = true;
}

function handlePriceEntered(price) {
	const item = priceKeypadItem.value;
	if (!item) return;
	try {
		cartStore.addItem(
			{ ...item, rate: price, price_list_rate: price },
			1,
			false,
			shiftStore.currentProfile
		);
	} catch (error) {
		uiStore.showError(
			__("Insufficient Stock"),
			error.message,
			__("Item: {0}", [item.item_code])
		);
	}
}

async function handleEditItem(updatedItem) {
	await cartStore.updateItemDetails(updatedItem.row_id, updatedItem);
}

function handleAdditionalDiscountUpdate(discountAmount) {
	// Update the additional discount value in the cart store
	cartStore.additionalDiscount = discountAmount;

	// Rebuild the cache to recalculate totals
	cartStore.rebuildIncrementalCache();
}

function handleCustomerSelected(selectedCustomer) {
	if (selectedCustomer) {
		cartStore.setCustomer(selectedCustomer);
		uiStore.showCustomerDialog = false;
		showSuccess(__("{0} selected", [selectedCustomer.customer_name]));

		if (pendingPaymentAfterCustomer.value) {
			pendingPaymentAfterCustomer.value = false;
			uiStore.showPaymentDialog = true;
		}
	} else {
		cartStore.setCustomer(null);
	}
}

function handleCreateCustomer(searchValue) {
	editCustomer.value = null; // Clear edit mode
	uiStore.setInitialCustomerName(searchValue || "");
	uiStore.showCreateCustomerDialog = true;
}

function handleEditCustomer(customer) {
	editCustomer.value = customer; // Set customer for edit mode
	uiStore.setInitialCustomerName("");
	uiStore.showCreateCustomerDialog = true;
}

function handleProceedToPayment() {
	if (cartStore.isEmpty) {
		showWarning(__("Please add items to cart before proceeding to payment"));
		return;
	}

	const customerValue = cartStore.customer?.name || cartStore.customer;
	if (!customerValue && !shiftStore.profileCustomer) {
		showWarning(__("Please select a customer before proceeding"));
		uiStore.showCustomerDialog = true;
		pendingPaymentAfterCustomer.value = true;
		return;
	}

	uiStore.showPaymentDialog = true;
}

async function handleErrorRetry() {
	uiStore.clearError();
	if (uiStore.errorRetryAction === "payment") {
		setTimeout(() => {
			uiStore.showPaymentDialog = true;
		}, 300);
	} else if (uiStore.errorRetryAction === "sync") {
		await offlineStore.loadPendingInvoices();
		setTimeout(() => {
			handleSyncClick();
		}, 300);
	}
}

async function handlePaymentCompleted(paymentData) {
	const customer = cartStore.customer?.name || cartStore.customer || shiftStore.profileCustomer;
	if (!customer) {
		showWarning(__("Please select a customer before proceeding"));
		uiStore.showPaymentDialog = false;
		uiStore.showCustomerDialog = true;
		return;
	}

	try {
		applyPaymentToCart(paymentData);
		const draftId = cartStore.currentDraftId;

		if (offlineStore.isOffline) {
			await completeOfflineSale(paymentData, customer, draftId);
		} else {
			await completeOnlineSale(paymentData, draftId);
		}
	} catch (error) {
		showPaymentError(error);
	}
}

function applyPaymentToCart(paymentData) {
	cartStore.payments = Array.isArray(paymentData.payments)
		? paymentData.payments.map((p) => ({ ...p }))
		: [];
	cartStore.salesTeam = Array.isArray(paymentData.sales_team) ? paymentData.sales_team : [];

	if (paymentData.delivery_date) {
		cartStore.setDeliveryDate(paymentData.delivery_date);
	}
	if (paymentData.write_off_amount > 0) {
		cartStore.setWriteOffAmount(paymentData.write_off_amount);
	}
}

function resetAfterSale(draftId) {
	uiStore.showPaymentDialog = false;
	cartStore.clearCart();
	previousCartHash = "";
	if (draftId) {
		draftsStore.deleteDraft(draftId);
	}
}

async function completeOfflineSale(paymentData, customer, draftId) {
	await offlineStore.saveInvoiceOffline(buildOfflineInvoice(paymentData, customer));

	// The receipt has to be built before the cart is cleared. It is kept for
	// printing and reprinting, since there is no server invoice to load yet.
	lastOfflineReceipt.value = buildOfflineReceipt(paymentData);

	const name = `OFFLINE-${Date.now()}`;
	const total = cartStore.grandTotal;
	resetAfterSale(draftId);

	showSuccess(__("Invoice saved offline. Will sync when online"));

	// Change info right away, the receipt prints in the background
	uiStore.showSuccess(name, total, paymentData.paid_amount, paymentData.change_amount);
	printLastOfflineReceipt().catch((err) => log.error("Error printing offline receipt:", err));
}

// Same item format as the online submit, so the sync sends what ERPNext expects
function buildOfflineInvoice(paymentData, customer) {
	return {
		pos_profile: cartStore.posProfile,
		posa_pos_opening_shift: cartStore.posOpeningShift,
		customer,
		items: cartStore.formatItemsForSubmission(cartStore.invoiceItems),
		payments: JSON.parse(JSON.stringify(cartStore.payments)),
		sales_team: JSON.parse(JSON.stringify(cartStore.salesTeam || [])),
		grand_total: cartStore.grandTotal,
		total_tax: cartStore.totalTax,
		total_discount: cartStore.totalDiscount,
		write_off_amount: paymentData.write_off_amount || 0,
	};
}

function buildOfflineReceipt(paymentData) {
	return buildShiftReceipt({
		items: cartStore.invoiceItems,
		payments: cartStore.payments,
		grandTotal: cartStore.grandTotal,
		roundingAdjustment: cartStore.roundingAdjustment,
		changeAmount: paymentData.change_amount,
		outstandingAmount: paymentData.outstanding_amount,
	});
}

function buildShiftReceipt(params) {
	return buildReceiptContext({
		...params,
		posProfile: shiftStore.profileName,
		company: shiftStore.profileCompany,
		address: shiftStore.profileAddress,
		taxId: shiftStore.companyTaxId,
		logo: shiftStore.receiptLogo,
		cashier: userData.getDisplayName(),
	});
}

async function completeOnlineSale(paymentData, draftId) {
	const soldItemCodes = cartStore.invoiceItems.map((item) => item.item_code);

	const result = await cartStore.submitInvoice();
	if (!result) return;

	const name = result.name || result.message?.name || __("Unknown");
	const total = result.grand_total || result.total || 0;
	resetAfterSale(draftId);

	// Change info right away, the receipt prints in the background
	uiStore.showSuccess(name, total, paymentData.paid_amount || total, paymentData.change_amount);
	handlePrintInvoice({ name });

	await stockStore.refresh(soldItemCodes, shiftStore.profileWarehouse);
	loadInvoiceHistoryData().catch((err) =>
		log.debug("Background invoice cache refresh failed:", err)
	);
}

function showPaymentError(error) {
	log.error("Error submitting invoice:", error);
	uiStore.showPaymentDialog = false;

	const errorContext = parseError(error);
	uiStore.showError(
		errorContext.title || __("Error"),
		errorContext.message || __("An unexpected error occurred"),
		errorContext.technicalDetails || null,
		errorContext.retryable ? "payment" : null
	);

	if (errorContext.type === "error") {
		showError(errorContext.message);
	} else {
		showWarning(errorContext.message);
	}
}

// Cart line waiting for the user to confirm its removal
const itemPendingRemoval = ref(null);

function handleRemoveItem(rowId) {
	const item = cartStore.invoiceItems.find((i) => i.row_id === rowId);
	if (!item) return;
	itemPendingRemoval.value = item;
}

function confirmRemoveItem() {
	if (itemPendingRemoval.value) cartStore.removeItem(itemPendingRemoval.value.row_id);
	itemPendingRemoval.value = null;
}

async function handleOptionSelected(option) {
	if (!cartStore.pendingItem) return;

	try {
		if (option.type === "variant") {
			const variant = option.data;

			// Early out-of-stock guard for variants
			// Full qty validation happens in cartStore.addItem()
			if (settingsStore.shouldEnforceStockValidation() && shouldValidateItemStock(variant)) {
				const actualQty = variant.actual_qty ?? 0;
				if (actualQty <= 0) {
					uiStore.showError(
						__("Insufficient Stock"),
						__('"{0}" is out of stock in warehouse "{1}".', [
							variant.item_name,
							variant.warehouse || shiftStore.profileWarehouse,
						]),
						__("Item: {0}", [variant.item_code])
					);
					return;
				}
			}

			if (variant.item_uoms && variant.item_uoms.length > 0) {
				cartStore.setPendingItem(variant, cartStore.pendingItemQty, "uom");
				return;
			}

			if (variant.has_batch_no || variant.has_serial_no) {
				cartStore.setPendingItem(variant, cartStore.pendingItemQty);
				uiStore.showItemSelectionDialog = false;
				uiStore.showBatchSerialDialog = true;
			} else {
				try {
					cartStore.addItem(
						variant,
						cartStore.pendingItemQty,
						false,
						shiftStore.currentProfile
					);
					uiStore.showItemSelectionDialog = false;
					cartStore.clearPendingItem();
					showSuccess(__("{0} added to cart", [variant.item_name]));
				} catch (error) {
					showError(error.message);
				}
			}
		} else if (option.type === "uom") {
			const qty = option.quantity || cartStore.pendingItemQty;
			const pricing = await cartStore.resolveUomPricing(
				cartStore.pendingItem, option.uom, option.conversion_factor, qty
			);

			const itemToAdd = {
				...cartStore.pendingItem,
				uom: option.uom,
				conversion_factor: option.conversion_factor,
				rate: pricing.rate,
				price_list_rate: pricing.price_list_rate,
			};

			if (itemToAdd.has_batch_no || itemToAdd.has_serial_no) {
				cartStore.setPendingItem(itemToAdd, qty);
				uiStore.showItemSelectionDialog = false;
				uiStore.showBatchSerialDialog = true;
			} else {
				try {
					cartStore.addItem(itemToAdd, qty, false, shiftStore.currentProfile);
					uiStore.showItemSelectionDialog = false;
					cartStore.clearPendingItem();
					showSuccess(__("{0} ({1}) added to cart", [itemToAdd.item_name, option.uom]));
				} catch (error) {
					showError(error.message);
				}
			}
		}
	} catch (error) {
		log.error("Error handling option selection:", error);
		showError(__("Failed to process selection. Please try again."));
	}
}

function handleCloseShift() {
	if (!canAccessShiftActions.value) {
		return;
	}

	uiStore.showCloseShiftDialog = true;
}

function openDraftDialog() {
	if (!canAccessShiftActions.value) {
		return;
	}

	uiStore.showDraftDialog = true;
}

function openHistoryDialog() {
	if (!canAccessShiftActions.value) {
		return;
	}

	uiStore.showHistoryDialog = true;
}

function openCancelInvoiceDialog() {
	if (!canAccessShiftActions.value) {
		return;
	}

	uiStore.showCancelInvoiceDialog = true;
}

function openReturnDialog() {
	if (!canAccessShiftActions.value) {
		return;
	}

	uiStore.showReturnDialog = true;
}

function switchToDesk() {
	if (!canAccessShiftActions.value || !canSwitchToDesk.value || typeof window === "undefined") {
		return;
	}

	window.location.assign("/app");
}

function formatCurrency(amount) {
	return Number.parseFloat(amount || 0).toFixed(2);
}

async function confirmLogout() {
	logoutAfterClose.value = false;
	_initializedKey = null;
	await cleanupUserSession();
	session.logout.submit();
}

function logoutWithCloseShift() {
	// Open close shift dialog and remember to logout after closing
	logoutAfterClose.value = true;
	uiStore.showLogoutDialog = false;
	uiStore.showCloseShiftDialog = true;
}

async function handleSaveDraft() {
	const savedDraft = await draftsStore.saveDraftInvoice(
		cartStore.invoiceItems,
		cartStore.customer,
		cartStore.posProfile,
		cartStore.appliedOffers,
		cartStore.currentDraftId
	);
	if (savedDraft) {
		cartStore.clearCart();
		// Reset cart hash when cart is saved as draft and cleared
		previousCartHash = "";
	}
}

async function handleLoadDraft(draft) {
	try {
		// If current cart has items, save it as draft before loading new one
		if (!cartStore.isEmpty) {
			const saved = await draftsStore.saveDraftInvoice(
				cartStore.invoiceItems,
				cartStore.customer,
				cartStore.posProfile,
				cartStore.appliedOffers,
				cartStore.currentDraftId
			);

			if (!saved) {
				showError(
					__(
						"Failed to save current cart. Draft loading cancelled to prevent data loss."
					)
				);
				return;
			}
			// No need to clear here as we're about to overwrite cart contents
		}

		const draftData = await draftsStore.loadDraft(draft);
		// Drafts saved before row_ids existed have none; every cart line needs one
		cartStore.invoiceItems = draftData.items.map((item) => ({
			...item,
			row_id: item.row_id || generateUUID(),
		}));
		cartStore.setCustomer(draftData.customer);
		cartStore.currentDraftId = draft.draft_id; // Set current draft ID

		// Rebuild incremental cache to recalculate totals
		cartStore.rebuildIncrementalCache();

		// Restore applied offers if they were saved
		if (draftData.applied_offers && draftData.applied_offers.length > 0) {
			cartStore.appliedOffers = draftData.applied_offers;
			// Trigger offer reapplication to ensure they apply to all items
			await cartStore.reapplyOffer(shiftStore.currentProfile);
		}

		// Initialize cart hash for the loaded cart so watchers work correctly
		previousCartHash = computeCartHash();

		uiStore.showDraftDialog = false;
	} catch (error) {
		log.error("Error loading draft:", error);
	}
}

function handleReturnCreated(returnInvoice) {
	// Success message is already shown by ReturnInvoiceDialog
	log.debug("Return invoice created:", returnInvoice.name)
}

function handleReturnCompleted({ name, total, items, payments }) {
	if (name.startsWith("OFFLINE-")) {
		lastOfflineReceipt.value = buildShiftReceipt({ items, payments, grandTotal: total, isReturn: true });
	}
	uiStore.showSuccess(name, total, total, 0, { isReturn: true });
	handlePrintInvoice({ name }).catch((err) => log.error("Error printing return receipt:", err));
	if (!offlineStore.isOffline) {
		loadInvoiceHistoryData().catch((err) => log.debug("Background invoice cache refresh failed:", err));
	}
}

async function handleApplyOffer(offer) {
	const success = await cartStore.applyOffer(
		offer,
		shiftStore.currentProfile,
		offersDialogRef.value
	);
	if (success) {
		uiStore.showOffersDialog = false;
	}
}

function handleBatchSerialSelected(batchSerial) {
	if (cartStore.pendingItem) {
		// Use quantity from batchSerial if provided (for multiple serial numbers), otherwise use pendingItemQty
		const qty = batchSerial.quantity || cartStore.pendingItemQty;
		const itemToAdd = {
			...cartStore.pendingItem,
			quantity: qty,
			...batchSerial,
		};
		try {
			cartStore.addItem(itemToAdd, qty, false, shiftStore.currentProfile);
			cartStore.clearPendingItem();
		} catch (error) {
			showError(error.message);
		}
	}
}

async function handleCustomerCreated(newCustomer) {
	cartStore.setCustomer(newCustomer);
	uiStore.showCreateCustomerDialog = false;
	editCustomer.value = null; // Clear edit mode

	// Add new customer to IndexedDB cache for instant search availability
	await customerSearchStore.addCustomerToCache(newCustomer);

	showSuccess(__("{0} created and selected", [newCustomer.customer_name]));
}

async function handleCustomerUpdated(updatedCustomer) {
	cartStore.setCustomer(updatedCustomer);
	uiStore.showCreateCustomerDialog = false;
	editCustomer.value = null; // Clear edit mode

	// Update customer in IndexedDB cache for instant search availability
	await customerSearchStore.addCustomerToCache(updatedCustomer);

	showSuccess(__("{0} updated", [updatedCustomer.customer_name]));
}

function handleClearCache() {
	showClearCacheDialog.value = true;
}

async function confirmClearCache() {
	try {
		// Keep overlay open to show clearing animation
		log.info("Clearing cached data...");

		// Import the clear functions from db.js
		const { clearCachedData, clearBrowserCache } = await import("@/utils/offline/db.js");

		// Clear IndexedDB cache (preserves invoices, drafts, and settings by default)
		const dbResult = await clearCachedData({
			preserveInvoices: true,
			preserveDrafts: true,
			preserveSettings: true,
		});

		// Clear browser localStorage and sessionStorage
		const browserResult = clearBrowserCache();

		if (dbResult.success && browserResult.success) {
			log.success("Cache cleared successfully", {
				db: dbResult.cleared,
				browser: browserResult.cleared,
			});

			// Invalidate item store cache
			itemStore.invalidateCache();

			// Reload items to fetch fresh data
			if (itemsSelectorRef.value) {
				await itemsSelectorRef.value.loadItems();
			}

			// Refresh stock
			await stockStore.refresh(null, shiftStore.profileWarehouse);

			// Update cache stats
			const stats = await offlineWorker.getCacheStats();
			itemStore.cacheStats = stats;

			// Close overlay and reset state
			showClearCacheDialog.value = false;
			if (clearCacheOverlayRef.value) {
				clearCacheOverlayRef.value.reset();
			}

			showSuccess(__("All cached data has been cleared successfully"));
		} else {
			throw new Error("Failed to clear cache completely");
		}
	} catch (error) {
		log.error("Error clearing cache:", error);

		// Close overlay on error
		showClearCacheDialog.value = false;
		if (clearCacheOverlayRef.value) {
			clearCacheOverlayRef.value.reset();
		}

		showError(__("Failed to clear cache. Please try again."));
	}
}

async function handleSyncClick() {
	if (offlineStore.hasPendingInvoices) {
		await offlineStore.loadPendingInvoices();
		uiStore.showOfflineInvoicesDialog = true;
		return;
	}

	showSuccess(__("No pending invoices to sync"));
}

async function handleSyncAll() {
	if (offlineStore.isOffline) {
		showWarning(__("Cannot sync while offline"));
		return;
	}

	try {
		const result = await offlineStore.syncAllPending();

		// Refresh stock after successful sync (when online)
		if (result.success > 0 && itemsSelectorRef.value) {
			await itemsSelectorRef.value.loadItems();
		}

		if (result.failed > 0 && result.errors && result.errors.length > 0) {
			const firstError = result.errors[0];
			const errorContext = parseError(firstError.error);

			uiStore.showError(
				errorContext.title,
				__(
					"Failed to sync invoice for {0}\n\n{1}",
					[firstError.customer, errorContext.message]
				),
				errorContext.technicalDetails || __("Invoice ID: {0}", [firstError.invoiceId]),
				"sync"
			);
		} else if (result.failed > 0) {
			showWarning(__("{0} invoice(s) failed to sync", [result.failed]));
		}
	} catch (error) {
		log.error("Sync error:", error);
		const errorContext = parseError(error);
		uiStore.showError(
			errorContext.title,
			errorContext.message,
			errorContext.technicalDetails,
			"sync"
		);
	}
}

// Resizable layout helpers
function updateLayoutBounds() {
	if (!containerRef.value) return;
	const containerWidth = containerRef.value.offsetWidth;
	uiStore.updateLayoutBounds(containerWidth);
}

function startResize(event) {
	if (!containerRef.value || !dividerRef.value) {
		return;
	}
	if (event.isPrimary === false) {
		return;
	}
	if (event.button !== undefined && event.button !== 0 && event.pointerType !== "touch") {
		return;
	}

	updateLayoutBounds();

	resizeState = {
		pointerId: event.pointerId,
		startX: event.clientX,
		startWidth: uiStore.leftPanelWidth,
		containerWidth: containerRef.value?.offsetWidth ?? 1120,
	};

	uiStore.setResizing(true);

	bodyStyleSnapshot = {
		cursor: document.body.style.cursor,
		userSelect: document.body.style.userSelect,
	};

	// Add document-level event listeners for dragging
	document.addEventListener("pointermove", handleResize);
	document.addEventListener("pointerup", stopResize);
	document.addEventListener("pointercancel", stopResize);

	dividerRef.value.setPointerCapture?.(event.pointerId);
	document.body.style.cursor = "col-resize";
	document.body.style.userSelect = "none";
	event.preventDefault();
}

function handleResize(event) {
	if (
		!uiStore.isResizing ||
		!resizeState ||
		(event.pointerId ?? resizeState.pointerId) !== resizeState.pointerId
	) {
		return;
	}

	event.preventDefault();

	const containerWidth = containerRef.value?.offsetWidth ?? resizeState.containerWidth;
	resizeState.containerWidth = containerWidth;

	const deltaX = event.clientX - resizeState.startX;
	// In RTL, dragging right should decrease width, so invert deltaX
	const adjustedDelta = isRTL.value ? -deltaX : deltaX;
	const rawWidth = resizeState.startWidth + adjustedDelta;

	uiStore.setLeftPanelWidth(rawWidth, containerWidth);
}

function stopResize(event) {
	if (!uiStore.isResizing || !resizeState) {
		return;
	}

	if (event?.pointerId !== undefined && event.pointerId !== resizeState.pointerId) {
		return;
	}

	if (event?.preventDefault) {
		event.preventDefault();
	}

	// Remove document-level event listeners
	document.removeEventListener("pointermove", handleResize);
	document.removeEventListener("pointerup", stopResize);
	document.removeEventListener("pointercancel", stopResize);

	if (dividerRef.value?.hasPointerCapture?.(resizeState.pointerId)) {
		dividerRef.value.releasePointerCapture(resizeState.pointerId);
	}

	uiStore.setResizing(false);
	resizeState = null;
	restoreBodyStyles();
	updateLayoutBounds();
}

function restoreBodyStyles() {
	if (!bodyStyleSnapshot) {
		return;
	}

	document.body.style.cursor = bodyStyleSnapshot.cursor || "";
	document.body.style.userSelect = bodyStyleSnapshot.userSelect || "";
	bodyStyleSnapshot = null;
}

// Load invoice history data
async function loadInvoiceHistoryData() {
	log.info("Loading invoice history data for profile:", shiftStore.profileName);

	// Also reload drafts
	await draftsStore.loadDrafts();

	// Check if offline - use cached data
	if (offlineStore.isOffline) {
		log.info("Offline mode - loading invoice history from cache");
		try {
			const cachedInvoices = await getCachedInvoiceHistory(shiftStore.profileName, {
				limit: 100,
			});
			invoiceHistoryData.value = cachedInvoices || [];
			log.info("Loaded", invoiceHistoryData.value.length, "invoices from offline cache");
		} catch (error) {
			log.error("Error loading cached invoice history:", error);
			invoiceHistoryData.value = [];
		}
		return;
	}

	try {
		// Use custom API from pos_next.api.invoices
		const result = await call("pos_next.api.invoices.get_invoices", {
			pos_profile: shiftStore.profileName,
			limit: 100,
		});

		invoiceHistoryData.value = result || [];
		log.info("Loaded invoice history:", invoiceHistoryData.value.length, "invoices");

		// Cache invoices for offline use
		if (result && result.length > 0) {
			cacheInvoiceHistory(result, shiftStore.profileName);
		}
	} catch (error) {
		log.error("Error loading invoice history:", error);

		// Fallback to cached data on error
		try {
			const cachedInvoices = await getCachedInvoiceHistory(shiftStore.profileName, {
				limit: 100,
			});
			if (cachedInvoices && cachedInvoices.length > 0) {
				invoiceHistoryData.value = cachedInvoices;
				log.info("Loaded", cachedInvoices.length, "invoices from cache (fallback)");
				return;
			}
		} catch (cacheError) {
			log.error("Error loading fallback cache:", cacheError);
		}

		invoiceHistoryData.value = [];
	}
}

// Handle invoice actions from InvoiceManagement
function handleViewInvoice(invoice) {
	selectedInvoiceForView.value = invoice.name || invoice;
	showInvoiceDetail.value = true;
}

const lastOfflineReceipt = ref(null);

async function printLastOfflineReceipt({ reprint = false } = {}) {
	if (!lastOfflineReceipt.value) {
		showWarning(__("No invoice to reprint"));
		return;
	}
	await printReceipt(
		{ ...lastOfflineReceipt.value, reprint },
		{ silent: posSettingsStore.silentPrint }
	);
}

async function handlePrintInvoice(invoiceData, { reprint = false } = {}) {
	// Offline sales have no server document yet, print the local receipt
	if (invoiceData?.name?.startsWith("OFFLINE-")) {
		await printLastOfflineReceipt({ reprint });
	} else {
		await printServerInvoice(invoiceData, { reprint });
	}
}

function handleReprintInvoice(invoiceData) {
	return handlePrintInvoice(invoiceData, { reprint: true });
}

// Print a submitted invoice: load it from the server and render the receipt locally
async function printServerInvoice(invoiceData, { reprint = false } = {}) {
	try {
		const invoice = await call("pos_next.api.invoices.get_invoice", {
			invoice_name: invoiceData.name,
		});
		const context = buildReceiptContextFromInvoice(invoice, {
			address: shiftStore.profileAddress,
			taxId: shiftStore.companyTaxId,
			logo: shiftStore.receiptLogo,
		});
		context.reprint = reprint;
		await printReceipt(context, { silent: posSettingsStore.silentPrint });
	} catch (error) {
		log.error("Error printing invoice:", error);
		showError(__("Failed to print invoice"));
	}
}

/**
 * Reprint the most recent invoice of this POS profile.
 * Uses the invoice submitted in this session if known, otherwise asks the server
 * to prevent reprint issues on offline states getting back online or page reloads
 */
const showReprintConfirm = ref(false);

function confirmReprintLastInvoice() {
	showReprintConfirm.value = false;
	handleReprintLastInvoice();
}

async function handleReprintLastInvoice() {
	if (offlineStore.isOffline) {
		await reprintLastOfflineInvoice();
	} else {
		await reprintLastServerInvoice();
	}
}

// Reprint the locally rendered receipt, if the last sale was made offline
async function reprintLastOfflineInvoice() {
	if (uiStore.lastInvoiceName?.startsWith("OFFLINE-") && lastOfflineReceipt.value) {
		await printLastOfflineReceipt({ reprint: true });
	} else {
		showWarning(__("Reprint is not available while offline"));
	}
}

async function reprintLastServerInvoice() {
	let name = uiStore.lastInvoiceName;

	// Try to load offline invoice synced later via the server
	if (!name || name.startsWith("OFFLINE-")) {
		try {
			const rows = await call("frappe.client.get_list", {
				doctype: "Sales Invoice",
				filters: { is_pos: 1, docstatus: 1, pos_profile: shiftStore.profileName },
				fields: ["name"],
				order_by: "creation desc",
				limit_page_length: 1,
			});
			name = rows?.[0]?.name;
		} catch (error) {
			log.error("Failed to load last invoice:", error);
			showError(__("Failed to load last invoice"));
			return;
		}
	}
	if (!name) {
		showWarning(__("No invoice to reprint"));
		return;
	}

	await handleReprintInvoice({ name });
}

// Note: handleLoadDraft already exists above, will delegate to it
function handleLoadDraftFromManagement(draft) {
	handleLoadDraft(draft);
	showInvoiceManagement.value = false;
}

function handleDeleteDraft(draftId) {
	draftsStore.deleteDraft(draftId);
}

async function handleWarehouseChanged(newWarehouse) {
	log.info("Warehouse changed to:", newWarehouse);

	try {
		// Update the shift store with new warehouse
		if (shiftStore.currentProfile) {
			shiftStore.currentProfile.warehouse = newWarehouse;
		}

		// Clear item search cache to force reload from new warehouse
		itemStore.invalidateCache();

		// Reload items with new warehouse stock quantities
		if (itemsSelectorRef.value) {
			await itemsSelectorRef.value.loadItems();
		}

		showSuccess(__("Switched to {0}. Stock quantities refreshed.", [newWarehouse]));
	} catch (error) {
		log.error("Error handling warehouse change:", error);
		showWarning(__("Warehouse updated but failed to reload stock. Please refresh manually."));
	}
}

function handlePromotionSaved(data) {
	showSuccess(data.message || __("Promotion saved successfully"));
}

// Optimized tab switching for mobile with RAF for smooth transitions
function handleTabSwitch(tab) {
	// Use requestAnimationFrame to ensure smooth transitions
	requestAnimationFrame(() => {
		uiStore.setMobileTab(tab);
	});
}
</script>
