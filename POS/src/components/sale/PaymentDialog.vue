<template>
	<Dialog disable-outside-click-to-close v-model="show" :options="{ size: dynamicDialogSize }">
		<template #body>
			<div class="bg-white dark:bg-gray-900 p-5 select-none">
			<!-- Header (same look as the other Brocki dialogs) -->
			<div class="flex items-center justify-between mb-4">
				<h3 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">
					{{ isSalesOrder ? __('Complete Sales Order') : __('Payment') }}
				</h3>
				<div class="flex items-center gap-3">
					<!-- Open Cash Drawer (manual, same as in the action panel) -->
					<button
						class="h-11 px-4 rounded-xl border-2 border-primary text-primary font-semibold text-base hover:bg-primary hover:text-white active:bg-primary-active active:text-white touch-manipulation transition-colors duration-75"
						@click="handleOpenCashDrawer"
					>
						{{ __('Open cash register') }}
					</button>
					<button
						class="-me-2 p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 touch-manipulation"
						:aria-label="__('Close')"
						@click="show = false"
					>
						<FeatherIcon name="x" class="w-7 h-7" />
					</button>
				</div>
			</div>
			<!-- Two Column Layout - auto-sized on mobile, constrained on desktop -->
			<div
				:class="[
					'grid grid-cols-1 lg:grid-cols-2 items-stretch lg:gap-6',
					dynamicGap,
					isMobileView ? '' : 'overflow-hidden'
				]"
				:style="isMobileView ? {} : { maxHeight: dialogContentMaxHeight }"
			>
				<!-- Left Column (2/5): Sales Person + Invoice Summary -->
				<div
					:class="[
						'flex flex-col min-h-0',
						isSmallMobile ? 'gap-1' : 'gap-1.5',
						isMobileView ? 'overflow-visible' : 'overflow-hidden'
					]"
					:style="{ maxHeight: isMobileView ? 'none' : dynamicLeftColumnHeight }"
				>
					<!-- Delivery Date for Sales Orders -->
					<div v-if="isSalesOrder" class="bg-orange-50 border border-orange-200 rounded-lg p-2">
						<div class="flex items-center gap-2">
							<svg class="w-4 h-4 text-orange-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
							</svg>
							<label class="text-xs font-medium text-orange-700 flex-shrink-0">{{ __("Delivery Date") }}</label>
							<input
								type="date"
								v-model="deliveryDate"
								:min="today"
								class="flex-1 h-8 border border-orange-300 rounded-lg px-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white"
							/>
						</div>
					</div>

					<!-- Sales Person Selection (Compact) -->
					<div v-if="settingsStore.enableSalesPersons" :class="[
						'rounded-lg p-2',
						!isSalesPersonValid ? 'bg-red-50 border-2 border-red-300' : 'bg-purple-50 border border-purple-200'
					]">
						<!-- Single Mode: Show selected person or dropdown -->
						<template v-if="settingsStore.isSingleSalesPerson">
							<!-- Show selected person as a nice display -->
							<div v-if="selectedSalesPersons.length > 0" class="flex items-center justify-between">
								<div class="flex items-center gap-2">
									<svg class="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
									</svg>
									<span class="text-sm font-medium text-gray-900">
										{{ selectedSalesPersons[0].sales_person_name || selectedSalesPersons[0].sales_person }}
									</span>
								</div>
								<button
									@click="clearSalesPersons"
									class="text-purple-500 hover:text-purple-700 p-1 rounded hover:bg-purple-100"
									:title="__('Change sales person')"
								>
									<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/>
									</svg>
								</button>
							</div>
							<!-- Show dropdown when no selection -->
							<div v-else ref="salesPersonDropdownRef">
								<label class="text-xs font-medium text-purple-700 flex items-center gap-1 mb-1">
									<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
									</svg>
									{{ __('Sales Person') }}
									<span class="text-red-500">*</span>
									<!-- Refresh: re-fetch sales persons from server -->
									<button
										@click.prevent="refreshSalesPersons"
										class="ms-auto p-0.5 text-purple-500 hover:text-purple-700 rounded hover:bg-purple-100 transition-colors"
										:class="{ 'animate-spin': loadingSalesPersons }"
										:title="__('Refresh sales persons')"
										:disabled="loadingSalesPersons"
									>
										<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
										</svg>
									</button>
								</label>
								<div class="relative">
									<input
										v-model="salesPersonSearch"
										type="text"
										:placeholder="loadingSalesPersons ? __('Loading...') : __('Select sales person...')"
										@focus="onSalesPersonFocus"
										@blur="handleSalesPersonBlur"
										class="w-full px-3 py-2 ps-3 pe-8 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
										:class="!isSalesPersonValid ? 'border-red-300' : 'border-purple-300'"
									/>
									<svg
										class="w-4 h-4 text-purple-500 absolute end-2 top-1/2 -translate-y-1/2 pointer-events-none transition-transform"
										:class="{ 'rotate-180': salesPersonDropdownOpen }"
										fill="none" stroke="currentColor" viewBox="0 0 24 24"
									>
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
									</svg>
									<!-- Dropdown -->
									<div
										v-if="salesPersonDropdownOpen && availableSalesPersons.length > 0"
										class="absolute z-50 mt-1 w-full max-h-40 overflow-y-auto border border-purple-200 rounded-lg bg-white shadow-lg"
									>
										<div
											v-for="person in availableSalesPersons"
											:key="person.name"
											@mousedown.prevent="addSalesPerson(person)"
											class="flex items-center justify-between p-2 hover:bg-purple-50 cursor-pointer border-b border-purple-100 last:border-b-0 text-xs"
										>
											<span class="font-medium text-gray-900">{{ person.sales_person_name || person.name }}</span>
											<span v-if="person.commission_rate" class="text-purple-500 text-[10px]">
												{{ person.commission_rate }}% {{ __('comm.') }}
											</span>
										</div>
									</div>
									<!-- No Results -->
									<div
										v-if="salesPersonDropdownOpen && availableSalesPersons.length === 0 && !loadingSalesPersons"
										class="absolute z-50 mt-1 w-full border border-purple-200 rounded-lg bg-white shadow-lg"
									>
										<div class="text-center py-3 text-xs text-gray-500">
											{{ __('No sales persons available') }}
										</div>
									</div>
								</div>
								<!-- Validation message -->
								<div v-if="!isSalesPersonValid" class="mt-1 text-xs text-red-600 flex items-center gap-1">
									<svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
										<path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
									</svg>
									{{ __('Sales person is required') }}
								</div>
							</div>
						</template>

						<!-- Multiple Mode: Show label, dropdown, and chips -->
						<template v-else>
							<!-- Label with required indicator -->
							<div class="flex items-center justify-between mb-1.5">
								<label class="text-xs font-medium text-purple-700 flex items-center gap-1">
									<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
									</svg>
									{{ __('Sales Persons') }}
									<span class="text-red-500">*</span>
									<!-- Refresh: re-fetch sales persons from server -->
									<button
										@click.prevent="refreshSalesPersons"
										class="ms-1 p-0.5 text-purple-500 hover:text-purple-700 rounded hover:bg-purple-100 transition-colors"
										:class="{ 'animate-spin': loadingSalesPersons }"
										:title="__('Refresh sales persons')"
										:disabled="loadingSalesPersons"
									>
										<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
										</svg>
									</button>
								</label>
								<span v-if="selectedSalesPersons.length > 0" class="text-[10px] text-purple-600">
									{{ __('Total: {0}%', [Math.round(totalSalesAllocation)]) }}
								</span>
							</div>

							<!-- Search Input with dropdown -->
							<div class="relative" ref="salesPersonDropdownRef">
								<input
									v-model="salesPersonSearch"
									type="text"
									:placeholder="loadingSalesPersons ? __('Loading...') : (selectedSalesPersons.length > 0
										? __('Add another...')
										: __('Select sales person...'))"
									@focus="onSalesPersonFocus"
									@blur="handleSalesPersonBlur"
									class="w-full px-3 py-2 ps-3 pe-8 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
									:class="!isSalesPersonValid ? 'border-red-300' : 'border-purple-300'"
								/>
								<svg
									class="w-4 h-4 text-purple-500 absolute end-2 top-1/2 -translate-y-1/2 pointer-events-none transition-transform"
									:class="{ 'rotate-180': salesPersonDropdownOpen }"
									fill="none" stroke="currentColor" viewBox="0 0 24 24"
								>
									<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
								</svg>

								<!-- Dropdown Results -->
								<div
									v-if="salesPersonDropdownOpen && availableSalesPersons.length > 0"
									class="absolute z-50 mt-1 w-full max-h-40 overflow-y-auto border border-purple-200 rounded-lg bg-white shadow-lg"
								>
									<div
										v-for="person in availableSalesPersons"
										:key="person.name"
										@mousedown.prevent="addSalesPerson(person)"
										class="flex items-center justify-between p-2 hover:bg-purple-50 cursor-pointer border-b border-purple-100 last:border-b-0 text-xs"
									>
										<span class="font-medium text-gray-900">{{ person.sales_person_name || person.name }}</span>
										<span v-if="person.commission_rate" class="text-purple-500 text-[10px]">
											{{ person.commission_rate }}% {{ __('comm.') }}
										</span>
									</div>
								</div>

								<!-- No Results -->
								<div
									v-if="salesPersonDropdownOpen && availableSalesPersons.length === 0 && !loadingSalesPersons"
									class="absolute z-50 mt-1 w-full border border-purple-200 rounded-lg bg-white shadow-lg"
								>
									<div class="text-center py-3 text-xs text-gray-500">
										{{ salesPersons.length === 0 ? __('No sales persons available') : __('All sales persons selected') }}
									</div>
								</div>
							</div>

							<!-- Validation message -->
							<div v-if="!isSalesPersonValid" class="mt-1 text-xs text-red-600 flex items-center gap-1">
								<svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
									<path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
								</svg>
								{{ __('Sales person is required') }}
							</div>

							<!-- Selected Sales Persons (chips) -->
							<div v-if="selectedSalesPersons.length > 0" class="mt-2 flex flex-wrap gap-1">
								<div
									v-for="person in selectedSalesPersons"
									:key="person.sales_person"
									class="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 border border-purple-300 rounded text-xs"
								>
									<span class="font-medium text-gray-900 truncate max-w-[120px]">
										{{ person.sales_person_name || person.sales_person }}
									</span>
									<span class="text-purple-600 font-semibold">
										{{ Math.round(person.allocated_percentage) }}%
									</span>
									<button
										@click="removeSalesPerson(person.sales_person)"
										class="text-purple-500 hover:text-purple-700"
									>
										<svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
											<path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/>
										</svg>
									</button>
								</div>
								<!-- Clear all button -->
								<button
									v-if="selectedSalesPersons.length > 1"
									@click="clearSalesPersons"
									class="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:text-red-700"
								>
									<svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
										<path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/>
									</svg>
									{{ __('Clear all') }}
								</button>
							</div>
						</template>
					</div>

					<!-- Outstanding Balance Row (full width, two columns) -->
					<div v-if="customerCreditEnabled && totalAvailableCredit !== 0" :class="[
						'rounded-lg border p-2 flex items-center justify-between',
						totalAvailableCredit < 0
							? 'bg-red-50 border-red-200'
							: 'bg-emerald-50 border-emerald-200'
					]">
						<span :class="[
							'text-xs font-semibold',
							totalAvailableCredit < 0 ? 'text-red-700' : 'text-emerald-700'
						]">
							{{ totalAvailableCredit < 0 ? __('Outstanding Balance') : __('Credit Balance') }}
						</span>
						<!-- Show remaining credit (after used amount is deducted) for positive balance -->
						<span :class="[
							'text-base font-bold',
							totalAvailableCredit < 0 ? 'text-red-600' : 'text-emerald-600'
						]">
							{{ totalAvailableCredit < 0 ? formatCurrency(Math.abs(totalAvailableCredit)) : formatCurrency(remainingAvailableCredit) }}
						</span>
					</div>

					<!-- Invoice Summary (payments + totals, the cart behind the dialog shows the items) -->
					<div class="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col flex-1 min-h-0">
						<!-- Payments List Header -->
						<div class="flex items-center justify-between px-4 py-2 border-b border-gray-200 text-base font-semibold text-gray-600">
							<span class="text-start">{{ __('Payment Method') }}</span>
							<span class="text-end pe-12">{{ __('Amount') }}</span>
						</div>

						<!-- Payments List (one row per logged payment, scrollable) -->
						<div class="flex-1 overflow-y-auto divide-y divide-gray-100 min-h-0">
							<div
								v-for="(payment, index) in paymentLog"
								:key="payment.id"
								class="flex items-center justify-between gap-2 ps-4 pe-1 h-14 text-lg"
							>
								<span class="flex-1 min-w-0 truncate text-start text-gray-900">{{ __(payment.mode_of_payment) }}</span>
								<span v-if="payment.foreign_amount != null" class="flex flex-col items-end leading-tight tabular-nums">
									<span class="font-semibold text-gray-900">{{ formatCurrencyUtil(payment.foreign_amount, 'EUR') }}</span>
									<span class="text-sm text-gray-500">{{ formatCurrency(payment.amount) }}</span>
								</span>
								<span v-else class="font-semibold text-gray-900 text-end tabular-nums">{{ formatCurrency(payment.amount) }}</span>
								<button
									@click="removeLoggedPayment(index)"
									class="w-11 h-11 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 active:bg-gray-200 transition-colors touch-manipulation"
									:title="__('Remove payment')"
								>
									<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
									</svg>
								</button>
							</div>
						</div>

						<!-- Additional Discount controls (only when enabled in the profile) -->
						<div v-if="settingsStore.allowAdditionalDiscount" class="border-t border-gray-200 bg-gray-50 px-4 py-3 space-y-1">
							<!-- Additional Discount Row -->
							<div v-if="settingsStore.allowAdditionalDiscount" class="pb-1.5 mb-1 border-b border-dashed border-orange-200">
								<!-- Label with calculated amount -->
								<div class="flex items-center justify-between gap-2 mb-1.5">
									<div class="flex items-center gap-1.5 min-w-0">
										<svg class="w-3.5 h-3.5 text-orange-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"/>
										</svg>
										<span class="text-xs font-medium text-orange-700">{{ __('Additional Discount') }}</span>
									</div>
									<span v-if="localAdditionalDiscount > 0" class="text-xs font-bold text-red-600">
										-{{ formatCurrency(calculatedAdditionalDiscount) }}
									</span>
								</div>
								<!-- Grid: 1/2 Counter Input, 1/4 Percentage, 1/4 Amount -->
								<div class="grid grid-cols-4 gap-1.5">
									<!-- Counter Input (2/4 = 1/2) -->
									<div class="col-span-2 flex items-center border border-orange-300 rounded-lg bg-white overflow-hidden">
										<!-- Decrement Button -->
										<button
											@click="decrementDiscount"
											:disabled="localAdditionalDiscount <= 0"
											class="h-9 w-9 flex items-center justify-center text-orange-600 hover:bg-orange-50 disabled:text-gray-300 disabled:hover:bg-transparent transition-colors flex-shrink-0"
										>
											<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
												<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4"/>
											</svg>
										</button>
										<!-- Input -->
										<input
											type="number"
											v-model.number="localAdditionalDiscount"
											@input="handleAdditionalDiscountChange"
											:placeholder="additionalDiscountType === 'percentage' ? '0' : '0.00'"
											min="0"
											:max="additionalDiscountType === 'percentage' ? 100 : subtotal"
											step="1"
											class="flex-1 h-9 px-1 text-sm font-semibold text-center bg-transparent border-none focus:outline-none focus:ring-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
										/>
										<!-- Increment Button -->
										<button
											@click="incrementDiscount"
											class="h-9 w-9 flex items-center justify-center text-orange-600 hover:bg-orange-50 transition-colors flex-shrink-0"
										>
											<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
												<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
											</svg>
										</button>
									</div>
									<!-- Percentage Button (1/4) -->
									<button
										@click="additionalDiscountType = 'percentage'; handleAdditionalDiscountTypeChange()"
										:class="[
											'h-9 rounded-lg text-sm font-bold transition-colors',
											additionalDiscountType === 'percentage'
												? 'bg-orange-500 text-white'
												: 'bg-white text-orange-600 border border-orange-300 hover:bg-orange-50'
										]"
									>
										%
									</button>
									<!-- Amount Button (1/4) -->
									<button
										@click="additionalDiscountType = 'amount'; handleAdditionalDiscountTypeChange()"
										:class="[
											'h-9 rounded-lg text-sm font-bold transition-colors',
											additionalDiscountType === 'amount'
												? 'bg-orange-500 text-white'
												: 'bg-white text-orange-600 border border-orange-300 hover:bg-orange-50'
										]"
									>
										{{ currencySymbol }}
									</button>
								</div>
							</div>
							</div>

							<!-- Totals: Total / Paid / Remaining (or Change Due).
							     Amounts share the right edge of the payment rows above (pe-12 = width of the remove button). -->
							<div class="border-t border-gray-200 divide-y divide-gray-200">
								<!-- Total -->
								<div class="bg-gray-50 ps-4 pe-12 py-3">
									<div class="flex items-baseline justify-between gap-2">
										<span class="text-lg font-semibold text-gray-900">{{ __('Total') }}</span>
										<span class="text-2xl font-bold text-gray-900 tabular-nums">{{ formatDisplay(grandTotal) }}</span>
									</div>
									<!-- Discount applied (only when there is one) -->
									<div v-if="discountAmount > 0" class="flex items-baseline justify-between gap-2 text-sm text-gray-500">
										<span>{{ __('Discount') }}</span>
										<span class="tabular-nums">-{{ formatDisplay(discountAmount) }}</span>
									</div>
									<!-- EUR mode: rate used and the CHF total -->
									<div v-if="isEurMode" class="flex items-baseline justify-between gap-2 text-sm text-gray-500">
										<span>{{ formatRate(eurRate) }}</span>
										<span class="tabular-nums">{{ formatCurrency(grandTotal) }}</span>
									</div>
								</div>

								<!-- Paid -->
								<div class="flex items-baseline justify-between gap-2 ps-4 pe-12 py-3 bg-white">
									<span class="text-lg font-semibold text-gray-600">{{ __('Paid') }}</span>
									<span class="text-2xl font-bold text-gray-900 tabular-nums">{{ formatDisplay(totalPaid) }}</span>
								</div>

								<!-- Remaining -->
								<div v-if="remainingAmount > 0 && !applyWriteOff" class="flex items-baseline justify-between gap-2 ps-4 pe-12 py-3 bg-orange-500">
									<span class="text-lg font-semibold text-white">{{ __('Remaining') }}</span>
									<span class="text-2xl font-bold text-white tabular-nums">{{ formatDisplay(remainingAmount) }}</span>
								</div>
								<!-- Write-off Applied -->
								<div v-else-if="applyWriteOff && canWriteOff" class="flex items-baseline justify-between gap-2 ps-4 pe-12 py-3 bg-gray-50">
									<span class="text-lg font-semibold text-gray-600">{{ __('Write Off') }}</span>
									<span class="text-2xl font-bold text-gray-900 tabular-nums">{{ formatCurrency(writeOffAmount) }}</span>
								</div>
								<!-- Change is ALWAYS in company currency (CHF), even after EUR payments -->
								<div v-else-if="changeAmount > 0 && allowsOverpayment" class="flex items-baseline justify-between gap-2 ps-4 pe-12 py-3 bg-secondary">
									<span class="text-lg font-semibold text-white">{{ __('Change Due') }}</span>
									<span class="text-2xl font-bold text-white tabular-nums">{{ formatCurrency(changeAmount) }}</span>
								</div>
								<!-- Exact Amount Warning (when overpayment not allowed) -->
								<div v-else-if="changeAmount > 0 && !allowsOverpayment" class="flex items-baseline justify-between gap-2 ps-4 pe-12 py-3 bg-red-50">
									<span class="text-lg font-semibold text-red-700">{{ __('Overpayment') }}</span>
									<span class="text-2xl font-bold text-red-700 tabular-nums">{{ formatCurrency(changeAmount) }}</span>
								</div>
								<div v-else class="flex items-baseline justify-between gap-2 ps-4 pe-12 py-3 bg-secondary">
									<span class="text-lg font-semibold text-white">{{ __('Fully Paid') }}</span>
									<span class="text-2xl font-bold text-white tabular-nums">{{ formatCurrency(0) }}</span>
								</div>
							</div>

						<!-- Write-Off Toggle -->
						<div v-if="canWriteOff" class="border-t border-gray-200 px-4 py-3 bg-white">
							<div class="flex items-center justify-between mb-1.5">
								<span class="text-xs font-medium text-gray-500 uppercase tracking-wider">{{ __('Write Off') }}</span>
								<span class="text-xs text-gray-400">{{ __('Max') }}: {{ formatCurrency(writeOffLimit) }}</span>
							</div>
							<div
								class="relative h-12 rounded-lg overflow-hidden select-none cursor-pointer border"
								:class="applyWriteOff ? 'bg-teal-500 border-teal-500' : 'bg-gray-100 border-gray-200'"
								@click="applyWriteOff = !applyWriteOff"
								style="transition: all 0.25s ease"
							>
								<!-- Center Text -->
								<div class="absolute inset-0 flex items-center justify-center z-10">
									<span
										class="text-base font-semibold tracking-wide"
										:class="applyWriteOff ? 'text-white' : 'text-gray-700'"
									>
										{{ formatCurrency(remainingAmount) }}
									</span>
								</div>

								<!-- Toggle Handle -->
								<div
									class="absolute top-1.5 bottom-1.5 w-11 rounded-md flex items-center justify-center z-20 bg-white border border-gray-200"
									:style="{
										left: applyWriteOff ? 'calc(100% - 3rem)' : '0.375rem',
										transition: 'left 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
										boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
									}"
								>
									<svg v-if="applyWriteOff" class="w-5 h-5 text-teal-500" fill="currentColor" viewBox="0 0 20 20">
										<path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
									</svg>
									<svg v-else class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
									</svg>
								</div>
							</div>
						</div>
					</div>
				</div>
				<!-- End Left Column -->

				<!-- Right Column (3/5): Payment Methods + Quick Amounts + Numpad -->
				<div
					ref="rightColumnRef"
					:class="[
						'flex flex-col',
						isCompactMode ? 'lg:gap-2' : 'lg:gap-3'
					]"
					:style="isMobileView ? {} : { minHeight: rightColumnMinHeight }"
				>
					<!-- Payment Methods -->
					<div :class="isSmallMobile ? 'mb-1' : 'mb-1.5 lg:mb-0'">
						<div v-if="loadingPaymentMethods" class="flex items-center gap-2">
							<div :class="['animate-spin rounded-full border-b-2 border-blue-500', isSmallMobile ? 'h-4 w-4' : 'h-5 w-5']"></div>
							<span :class="['text-gray-500', isSmallMobile ? 'text-xs' : 'text-sm']">{{ __('Loading...') }}</span>
						</div>
						<!-- Payment method tiles (same look as the item selector tiles) -->
						<div v-else-if="filteredPaymentMethods.length > 0" :class="['grid grid-cols-2 lg:grid-cols-4', isSmallMobile ? 'gap-1.5' : 'gap-2', !isCompactMode && 'lg:gap-3']">
							<button
								v-for="method in filteredPaymentMethods"
								:key="method.mode_of_payment"
								@pointerdown="onPaymentMethodDown(method, $event)"
								@pointerup="onPaymentMethodUp(method)"
								@pointerleave="onPaymentMethodCancel"
								@pointercancel="onPaymentMethodCancel"
								:disabled="(isWalletPaymentMethod(method.mode_of_payment) && availableWalletBalance <= 0 && getMethodTotal(method.mode_of_payment) === 0) || (isEurMethod(method) && !(eurRate > 0))"
								:class="[
									paymentTileClass,
									paymentTileStateClass(lastSelectedMethod?.mode_of_payment === method.mode_of_payment)
								]"
							>
								<span class="text-base sm:text-lg font-semibold text-center leading-tight line-clamp-2 break-words">{{ __(method.mode_of_payment) }}</span>
								<!-- EUR rate used for this shift -->
								<span v-if="isEurMethod(method)" class="text-xs tabular-nums opacity-80">
									{{ eurRate > 0 ? formatRate(eurRate) : __('No exchange rate') }}
								</span>
								<!-- Wallet Balance -->
								<span v-if="isWalletPaymentMethod(method.mode_of_payment) && walletInfo.wallet_enabled" class="text-xs opacity-90">
									{{ formatCurrency(availableWalletBalance) }}
								</span>
							</button>
							<!-- Credit Balance as Payment Method -->
							<button
								v-if="customerCreditEnabled && (remainingAvailableCredit > 0 || getMethodTotal('Customer Credit') > 0)"
								@click="applyCustomerCredit"
								:disabled="remainingAmount === 0 || remainingAvailableCredit === 0"
								:class="[paymentTileClass, paymentTileStateClass(false)]"
							>
								<span class="text-base sm:text-lg font-semibold text-center leading-tight line-clamp-2 break-words">{{ __('Credit Balance') }}</span>
								<span v-if="getMethodTotal('Customer Credit') > 0" class="text-xs font-bold bg-blue-50 text-primary rounded px-1.5 py-0.5">
									{{ formatCurrency(getMethodTotal('Customer Credit')) }}
								</span>
							</button>
							<!-- Clear All Payments -->
							<button
								v-if="paymentEntries.length > 0"
								@click="clearAll"
								:class="[
									isSmallMobile ? 'h-14' : 'h-16',
									'flex items-center justify-center p-2 rounded-xl border-2 border-primary bg-primary text-white hover:bg-primary-hover active:bg-primary-active touch-manipulation transition-colors duration-75 select-none'
								]"
							>
								<span class="text-base sm:text-lg font-semibold text-center leading-tight">{{ __('Clear all payments') }}</span>
							</button>
						</div>
						<div v-else :class="['text-gray-500', isSmallMobile ? 'text-xs' : 'text-sm']">{{ __('No payment methods available') }}</div>

						<!-- Exact Amount Mode Info Banner -->
						<div v-if="isExactAmountModeActive && paymentEntries.length > 0 && hasNonCashPayment"
							:class="['mt-2 p-2 rounded-lg border', !isExactAmountValid ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200']">
							<div class="flex items-center gap-2">
								<span :class="['text-base font-medium', !isExactAmountValid ? 'text-red-700' : 'text-green-700']">
									{{ !isExactAmountValid ? __('Total must equal invoice amount') : __('Payment amount is correct') }}
								</span>
							</div>
						</div>
					</div>

					<div v-if="!lastSelectedMethod && remainingAmount > 0" class="hidden lg:block bg-gray-100 rounded-xl text-center p-3">
						<p class="text-base text-gray-700">{{ __('Select a payment method to start') }}</p>
					</div>

					<!-- Mobile Payment Section - Dynamic & Responsive -->
					<div class="lg:hidden flex flex-col" :class="isSmallMobile ? 'gap-1' : 'gap-1.5'">
						<!-- Mobile Custom Input -->
						<div v-if="lastSelectedMethod && remainingAmount > 0" :class="['space-y-1 flex-shrink-0', isSmallMobile ? 'mb-1' : 'mb-1.5']">
							<!-- Custom Amount Row (disabled for non-cash when exact amount mode is active) -->
							<div :class="['flex', isSmallMobile ? 'gap-0.5' : 'gap-1']">
								<div class="relative flex-1">
									<span :class="[
										'absolute start-2 top-1/2 -translate-y-1/2',
										isSmallMobile ? 'text-[10px]' : 'text-xs',
										isExactAmountModeActive && !isCashPaymentMethod(lastSelectedMethod) ? 'text-gray-300' : 'text-gray-400'
									]">{{ inputCurrencySymbol }}</span>
									<input
										v-model="mobileCustomAmount"
										type="number"
										:inputmode="isEurMode ? 'numeric' : 'decimal'"
										:placeholder="isExactAmountModeActive && !isCashPaymentMethod(lastSelectedMethod) ? __('Exact amount only') : __('Custom')"
										min="0"
										:step="isEurMode ? 5 : 0.01"
										:disabled="isExactAmountModeActive && !isCashPaymentMethod(lastSelectedMethod)"
										:class="[
											'w-full border rounded focus:outline-none font-semibold',
											isSmallMobile ? 'h-7 ps-5 pe-1.5 text-xs' : 'h-8 ps-6 pe-2 text-sm',
											isExactAmountModeActive && !isCashPaymentMethod(lastSelectedMethod)
												? 'bg-gray-50 border-gray-100 text-gray-300 cursor-not-allowed'
												: 'bg-white border-gray-200 focus:ring-1 focus:ring-blue-500'
										]"
									/>
								</div>
								<button
									@click="addMobileCustomPayment"
									:disabled="(isExactAmountModeActive && !isCashPaymentMethod(lastSelectedMethod)) || !mobileCustomAmount || mobileCustomAmount <= 0"
									:class="[
										'font-semibold rounded transition-all flex-shrink-0',
										isSmallMobile ? 'h-7 px-2 text-[10px]' : 'h-8 px-3 text-xs',
										(isExactAmountModeActive && !isCashPaymentMethod(lastSelectedMethod)) || !mobileCustomAmount || mobileCustomAmount <= 0
											? 'bg-gray-100 text-gray-400'
											: 'bg-blue-500 text-white active:bg-blue-600'
									]"
								>
									{{ __('Add') }}
								</button>
							</div>
						</div>

						<!-- Mobile: Select payment method prompt -->
						<div v-else-if="!lastSelectedMethod && remainingAmount > 0"
							:class="['bg-blue-50 rounded text-center', isSmallMobile ? 'p-1.5 mb-1' : 'p-2 mb-1.5']">
							<p :class="isSmallMobile ? 'text-[10px]' : 'text-xs'" class="text-blue-600">{{ __('Select a payment method') }}</p>
						</div>

						<!-- Mobile Action Buttons - Always visible at bottom -->
						<div :class="['flex-shrink-0', isSmallMobile ? 'space-y-1' : 'space-y-1.5']">
							<!-- Two buttons side by side when both needed -->
							<div v-if="lastSelectedMethod && remainingAmount > 0 && allowCreditSale && paymentEntries.length === 0"
								class="grid grid-cols-2" :class="isSmallMobile ? 'gap-1' : 'gap-1.5'">
								<!-- Pay Full Amount Button -->
								<button
									@click="addCustomPayment(lastSelectedMethod, remainingInInputCurrency)"
									:class="[
										'font-bold rounded-lg bg-secondary text-white active:bg-secondary-active flex items-center justify-center',
										mobileButtonSize.height, mobileButtonSize.text, mobileButtonSize.gap
									]"
								>
									<span class="truncate">{{ remainingInputDisplay }}</span>
								</button>
								<!-- Pay on Account Button -->
								<button
									@click="addCreditAccountPayment"
									:disabled="isSubmitting"
									:class="[
										'font-semibold rounded-lg flex items-center justify-center',
										isSubmitting
											? 'bg-orange-300 text-white cursor-not-allowed'
											: 'bg-orange-500 text-white active:bg-orange-600',
										mobileButtonSize.height, mobileButtonSize.text, mobileButtonSize.gap
									]"
								>
									<span class="truncate">{{ isSubmitting ? __('Processing...') : __('On Account') }}</span>
								</button>
							</div>

							<!-- Single Pay button (when no credit sale option) -->
							<button
								v-else-if="lastSelectedMethod && remainingAmount > 0"
								@click="addCustomPayment(lastSelectedMethod, remainingInInputCurrency)"
								:disabled="isSubmitting"
								:class="[
									'w-full font-bold rounded-lg flex items-center justify-center',
									isSubmitting
										? 'bg-secondary-disabled text-white cursor-not-allowed'
										: 'bg-secondary text-white active:bg-secondary-active',
									mobileButtonSize.height, mobileButtonSize.text, mobileButtonSize.gap
								]"
							>
								<span>{{ __('Pay') }} {{ remainingInputDisplay }}</span>
							</button>

							<!-- Complete Payment Button -->
							<button
								v-if="(remainingAmount === 0 || (applyWriteOff && canWriteOff)) && totalPaid > 0"
								@click="completePayment"
								:disabled="isSubmitting || !canComplete"
								:class="[
									'w-full font-bold rounded-lg flex items-center justify-center',
									isSubmitting
										? 'bg-secondary-disabled text-white cursor-not-allowed'
										: 'bg-secondary text-white hover:bg-secondary-hover active:bg-secondary-active',
									mobileButtonSize.height, 'text-lg'
								]"
							>
								<span>{{ isSubmitting ? __('Processing...') : __('Complete Payment') }}</span>
							</button>
						</div>
					</div>
					<!-- End Mobile Payment Section -->

					<!-- Numeric Keypad (Desktop only, same keypad as the other Brocki dialogs) -->
					<div class="hidden lg:block select-none">
						<!-- Amount Display -->
						<div dir="ltr" class="mb-3 rounded-xl bg-gray-100 dark:bg-gray-800 px-4 py-4 text-end tabular-nums">
							<span class="text-lg font-medium text-gray-500 dark:text-gray-400 me-2">{{ inputCurrencySymbol }}</span>
							<span
								:class="[
									'text-[40px] leading-none font-bold',
									numpadDisplay ? 'text-gray-900 dark:text-gray-100' : 'text-gray-400 dark:text-gray-500',
								]"
							>{{ numpadDisplay || '0.00' }}</span>
						</div>

						<NumericKeypad
							:decimal="!isEurMode"
							@press="numpadInput"
							@backspace="numpadBackspace"
							@clear="numpadClear"
						>
							<template #confirm>
								<button
									type="button"
									:disabled="!numpadValue || numpadValue <= 0 || !lastSelectedMethod"
									class="rounded-xl bg-secondary text-white text-lg font-bold flex flex-col items-center justify-center gap-1 hover:bg-secondary-hover active:bg-secondary-active disabled:bg-gray-200 disabled:text-gray-400 dark:disabled:bg-gray-800 dark:disabled:text-gray-600 transition-colors duration-75 touch-manipulation"
									@click="numpadAddPayment"
								>
									<FeatherIcon name="check" class="w-7 h-7" />
									{{ __('Add') }}
								</button>
							</template>
						</NumericKeypad>
					</div>

					<!-- Action Buttons - Below Keypad (Desktop only) -->
					<div class="hidden lg:flex items-center gap-3">
						<!-- Pay on Account Button (if credit sales enabled) -->
						<button
							v-if="allowCreditSale"
							@click="addCreditAccountPayment"
							:disabled="paymentEntries.length > 0 || isSubmitting"
							class="flex-1 h-16 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active disabled:bg-primary-disabled disabled:cursor-not-allowed text-white text-xl font-bold transition-colors duration-75 touch-manipulation"
						>
							{{ isSubmitting ? __('Processing...') : __('Pay on Account') }}
						</button>

						<!-- Complete/Partial Payment Button -->
						<button
							@click="completePayment"
							:disabled="!canComplete || isSubmitting"
							class="flex-1 h-16 rounded-xl bg-secondary hover:bg-secondary-hover active:bg-secondary-active disabled:bg-secondary-disabled disabled:cursor-not-allowed text-white text-xl font-bold transition-colors duration-75 touch-manipulation"
						>
							{{ isSubmitting ? __('Processing...') : paymentButtonText }}
						</button>
					</div>
				</div>
				<!-- End Right Column -->
			</div>
			<!-- End Two Column Layout -->
			</div>
		</template>
	</Dialog>

</template>

<script setup>
import { usePOSSettingsStore } from "@/stores/posSettings"
import { usePOSShiftStore } from "@/stores/posShift"
import {
	DEFAULT_CURRENCY,
	formatCurrency as formatCurrencyUtil,
	getCurrencySymbol,
	roundCurrency,
} from "@/utils/currency"
import { offlineWorker } from "@/utils/offline/workerClient"
import { logger } from "@/utils/logger"
import { openCashDrawer } from "@/utils/qzTray"
import NumericKeypad from "@/components/common/NumericKeypad.vue"
import { Dialog, FeatherIcon, createResource, call } from "frappe-ui"
import { computed, ref, watch, nextTick } from "vue"
import { useToast } from "@/composables/useToast"
import { useLongPress } from "@/composables/useLongPress"
import { usePaymentNumpad } from "@/composables/usePaymentNumpad"
import { useResponsivePayment } from "@/composables/useResponsivePayment"
import { useExchangeRate, getPaymentMethodCurrency } from "@/composables/useExchangeRate"

const log = logger.create("PaymentDialog")
const settingsStore = usePOSSettingsStore()
const { showWarning, showInfo, showError } = useToast()

const props = defineProps({
	modelValue: Boolean,
	grandTotal: {
		type: Number,
		default: 0,
	},
	subtotal: {
		type: Number,
		default: 0,
	},
	posProfile: String,
	currency: {
		type: String,
		default: DEFAULT_CURRENCY,
	},
	isOffline: {
		type: Boolean,
		default: false,
	},
	allowPartialPayment: {
		type: Boolean,
		default: false,
	},
	allowCreditSale: {
		type: Boolean,
		default: false,
	},
	allowCustomerCreditPayment: {
		type: Boolean,
		default: false,
	},
	customer: {
		type: [String, Object],
		default: null,
	},
	items: {
		type: Array,
		default: () => [],
	},
	taxAmount: {
		type: Number,
		default: 0,
	},
	discountAmount: {
		type: Number,
		default: 0,
	},
	company: {
		type: String,
		default: "",
	},
	additionalDiscount: {
		type: Number,
		default: 0,
	},
	targetDoctype: {
		type: String,
		default: "Sales Invoice",
	},
	isSubmitting: {
		type: Boolean,
		default: false,
	},
	writeOffLimit: {
		type: Number,
		default: 0,
	},
	allowWriteOff: {
		type: Boolean,
		default: false,
	},
})

const emit = defineEmits([
	"update:modelValue",
	"payment-completed",
	"update-additional-discount",
])

const show = computed({
	get: () => props.modelValue,
	set: (val) => emit("update:modelValue", val),
})

const paymentMethods = ref([])
const loadingPaymentMethods = ref(false)
const lastSelectedMethod = ref(null)
const customAmount = ref("")
const paymentEntries = ref([])
// Every individual payment as entered, for display. paymentEntries stays
// consolidated per mode of payment because that is what gets submitted.
const paymentLog = ref([])
let paymentLogId = 0
const customerCredit = ref([])
const customerBalance = ref({
	total_outstanding: 0,
	total_credit: 0,
	net_balance: 0,
})
const loadingCredit = ref(false)

// Wallet state
const walletInfo = ref({
	wallet_enabled: false,
	wallet_exists: false,
	wallet_balance: 0,
	wallet_name: null,
})
const loadingWallet = ref(false)
const walletPaymentMethods = ref(new Set()) // Set of mode_of_payment names that are wallet payments

// Delivery date for Sales Orders
const deliveryDate = ref("")
const today = new Date().toISOString().split("T")[0]
const isSalesOrder = computed(() => props.targetDoctype === "Sales Order")

// Column refs for height matching
const rightColumnRef = ref(null)
const rightColumnMinHeight = ref("auto")

// Use responsive payment composable for viewport tracking and dynamic sizing
const {
	dynamicDialogSize,
	isMobileView,
	dialogContentMaxHeight,
	dynamicLeftColumnHeight,
	isCompactMode,
	isSmallMobile,
	dynamicGap,
	mobileButtonSize,
} = useResponsivePayment()

// Payment method tiles share the item selector tile look
const paymentTileClass = computed(() => [
	isSmallMobile.value ? "h-14" : "h-16",
	"flex flex-col items-center justify-center gap-1 p-2 rounded-xl border-2 shadow-sm touch-manipulation transition-colors duration-75 select-none disabled:opacity-50 disabled:cursor-not-allowed",
])

function paymentTileStateClass(isActive) {
	return isActive
		? "bg-primary border-primary text-white"
		: "bg-white border-gray-300 text-gray-800 hover:bg-gray-50 active:bg-gray-100"
}

// Calculate and sync column heights when dialog opens
function syncColumnHeights() {
	nextTick(() => {
		if (rightColumnRef.value) {
			const rightHeight = rightColumnRef.value.offsetHeight
			// Preserve initial height to prevent shrinking when the method prompt is hidden
			rightColumnMinHeight.value = `${rightHeight}px`
		}
	})
}

// Watch for dialog open to sync heights
watch(
	() => props.modelValue,
	(isOpen) => {
		if (isOpen) {
			// Reset min height when dialog opens so we can measure fresh
			rightColumnMinHeight.value = "auto"
			// Small delay to ensure DOM is rendered
			setTimeout(syncColumnHeights, 100)
		}
	},
)

// Handle Enter key from numpad keyboard input
function handleNumpadEnter(value) {
	if (value > 0 && lastSelectedMethod.value) {
		numpadAddPayment()
	} else if (
		remainingAmount.value === 0 &&
		totalPaid.value > 0 &&
		canComplete.value
	) {
		// If fully paid and can complete, trigger complete payment
		completePayment()
	}
}

// Use numpad composable for keypad input handling with keyboard support
const {
	numpadDisplay,
	numpadValue,
	numpadInput,
	numpadBackspace,
	numpadClear,
	setNumpadValue,
} = usePaymentNumpad({
	isEnabled: computed(() => props.modelValue), // Only enabled when dialog is open
	onEnter: handleNumpadEnter,
	allowDecimal: () => !isEurMode.value,
})

// Mobile custom amount state
const mobileCustomAmount = ref("")

function addMobileCustomPayment() {
	const amount = Number.parseFloat(mobileCustomAmount.value)
	if (amount > 0 && lastSelectedMethod.value) {
		addCustomPayment(lastSelectedMethod.value, amount)
		mobileCustomAmount.value = ""
	}
}

function numpadAddPayment() {
	if (numpadValue.value > 0 && lastSelectedMethod.value) {
		addCustomPayment(lastSelectedMethod.value, numpadValue.value)
		numpadClear()
	}
}

// Additional discount state
const localAdditionalDiscount = ref(0)
// Initialize discount type from settings (default to percentage if enabled, otherwise amount)
const additionalDiscountType = ref(
	settingsStore.usePercentageDiscount ? "percentage" : "amount",
)

const paymentMethodsResource = createResource({
	url: "pos_next.api.pos_profile.get_payment_methods",
	makeParams() {
		return {
			pos_profile: props.posProfile,
		}
	},
	auto: false,
	onSuccess(data) {
		paymentMethods.value = data?.message || data || []
		// Preselect the first method so the numpad is ready to use
		if (paymentMethods.value.length > 0) {
			const defaultMethod = paymentMethods.value.find((m) => m.default)
			lastSelectedMethod.value = defaultMethod || paymentMethods.value[0]
		}
		// Identify wallet payment methods
		identifyWalletPaymentMethods()
	},
})

const customerCreditResource = createResource({
	url: "pos_next.api.credit_sales.get_available_credit",
	makeParams() {
		const customerName = props.customer?.name || props.customer
		log.debug("[PaymentDialog] Fetching credit for customer:", customerName)
		return {
			customer: customerName,
			company: props.company,
			pos_profile: props.posProfile,
		}
	},
	auto: false,
	onSuccess(data) {
		log.debug("[PaymentDialog] Customer credit loaded:", data)
		customerCredit.value = data || []
		// Note: loadingCredit is managed by customerBalanceResource since it provides the net_balance for UI
		log.debug(
			"[PaymentDialog] Total available credit:",
			totalAvailableCredit.value,
		)
	},
	onError(error) {
		log.error("[PaymentDialog] Error loading customer credit:", error)
		customerCredit.value = []
		// Note: loadingCredit is managed by customerBalanceResource since it provides the net_balance for UI
	},
})

const customerBalanceResource = createResource({
	url: "pos_next.api.credit_sales.get_customer_balance",
	makeParams() {
		const customerName = props.customer?.name || props.customer
		log.debug("[PaymentDialog] Fetching balance for customer:", customerName)
		return {
			customer: customerName,
			company: props.company,
		}
	},
	auto: false,
	onSuccess(data) {
		log.debug("[PaymentDialog] Customer balance loaded:", data)
		customerBalance.value = data || {
			total_outstanding: 0,
			total_credit: 0,
			net_balance: 0,
		}
		log.debug("[PaymentDialog] Net balance:", customerBalance.value.net_balance)
		loadingCredit.value = false
	},
	onError(error) {
		log.error("[PaymentDialog] Error loading customer balance:", error)
		customerBalance.value = {
			total_outstanding: 0,
			total_credit: 0,
			net_balance: 0,
		}
		loadingCredit.value = false
	},
})

// Wallet resource
const walletInfoResource = createResource({
	url: "pos_next.api.wallet.get_wallet_info",
	makeParams() {
		const customerName = props.customer?.name || props.customer
		log.debug(
			"[PaymentDialog] Fetching wallet info for customer:",
			customerName,
		)
		return {
			customer: customerName,
			company: props.company,
			pos_profile: props.posProfile,
		}
	},
	auto: false,
	onSuccess(data) {
		log.debug("[PaymentDialog] Wallet info loaded:", data)
		walletInfo.value = data || {
			wallet_enabled: false,
			wallet_exists: false,
			wallet_balance: 0,
			wallet_name: null,
		}
		loadingWallet.value = false
	},
	onError(error) {
		log.error("[PaymentDialog] Error loading wallet info:", error)
		walletInfo.value = {
			wallet_enabled: false,
			wallet_exists: false,
			wallet_balance: 0,
			wallet_name: null,
		}
		loadingWallet.value = false
	},
})

// Identify which payment methods are wallet payments (batch query)
async function identifyWalletPaymentMethods() {
	walletPaymentMethods.value = new Set()

	if (paymentMethods.value.length === 0) return

	try {
		// Single batch API call instead of N individual calls
		const methodNames = paymentMethods.value.map((m) => m.mode_of_payment)
		const result = await call(
			"pos_next.api.pos_profile.get_wallet_payment_flags",
			{
				methods: methodNames,
			},
		)

		if (result) {
			for (const [methodName, isWallet] of Object.entries(result)) {
				if (isWallet) {
					walletPaymentMethods.value.add(methodName)
					log.debug(
						"[PaymentDialog] Wallet payment method identified:",
						methodName,
					)
				}
			}
		}
	} catch (error) {
		log.error("[PaymentDialog] Error checking wallet payment methods:", error)
	}
}

// Check if a payment method is a wallet payment
function isWalletPaymentMethod(methodName) {
	return walletPaymentMethods.value.has(methodName)
}

// Check if a payment method is a cash payment (allows overpayment/change)
function isCashPaymentMethod(method) {
	if (!method) return false
	// Check by account_type first (most reliable - from linked Account)
	const accountType = (method.account_type || "").toLowerCase()
	if (accountType === "cash") return true
	// Fallback to Mode of Payment type
	const type = (method.type || "").toLowerCase()
	if (type === "cash") return true
	// Check by mode_of_payment name as fallback
	const name = (method.mode_of_payment || "").toLowerCase()
	return name.includes("cash") || name.includes("نقد") || name.includes("نقدي")
}

// Get available wallet balance for payment (considering already added wallet payments)
const availableWalletBalance = computed(() => {
	const totalWalletPayments = paymentEntries.value
		.filter((p) => isWalletPaymentMethod(p.mode_of_payment))
		.reduce((sum, p) => sum + (p.amount || 0), 0)
	return Math.max(0, walletInfo.value.wallet_balance - totalWalletPayments)
})

// Filter payment methods - hide wallet methods when loyalty is not enabled
const filteredPaymentMethods = computed(() => {
	return paymentMethods.value.filter((method) => {
		// If it's a wallet payment method, only show when loyalty/wallet is enabled
		if (isWalletPaymentMethod(method.mode_of_payment)) {
			return walletInfo.value.wallet_enabled
		}
		return true
	})
})

// Sales Persons state
const salesPersons = ref([])
const selectedSalesPersons = ref([])
const salesPersonSearch = ref("")
const loadingSalesPersons = ref(false)
const salesPersonDropdownOpen = ref(false)
const salesPersonDropdownRef = ref(null)

const salesPersonsResource = createResource({
	url: "pos_next.api.pos_profile.get_sales_persons",
	makeParams() {
		return {
			pos_profile: props.posProfile,
		}
	},
	auto: false,
	onSuccess(data) {
		log.debug("[PaymentDialog] Sales persons loaded:", data)
		const persons = data?.message || data || []
		salesPersons.value = persons
		loadingSalesPersons.value = false
		// Cache for offline use
		if (persons.length > 0 && props.posProfile) {
			const personsWithProfile = persons.map((p) => ({
				...p,
				pos_profile: props.posProfile,
			}))
			offlineWorker.cacheSalesPersons(personsWithProfile).catch(() => {})
		}
	},
	onError(error) {
		log.error("[PaymentDialog] Error loading sales persons:", error)
		salesPersons.value = []
		loadingSalesPersons.value = false
	},
})

// Computed: Available sales persons (exclude already selected, filter by search)
const availableSalesPersons = computed(() => {
	const selectedIds = selectedSalesPersons.value.map((p) => p.sales_person)
	const searchLower = (salesPersonSearch.value || "").toLowerCase()

	return salesPersons.value
		.filter((person) => {
			// Exclude already selected
			if (selectedIds.includes(person.name)) {
				return false
			}
			// Filter by search term if provided
			if (searchLower) {
				const name = (
					person.sales_person_name ||
					person.name ||
					""
				).toLowerCase()
				return name.includes(searchLower)
			}
			return true
		})
		.slice(0, 10) // Limit to 10 results for performance
})

// Computed: Total allocation percentage
const totalSalesAllocation = computed(() => {
	return selectedSalesPersons.value.reduce(
		(sum, p) => sum + (p.allocated_percentage || 0),
		0,
	)
})

// Computed: Validation - sales person is required when enabled and online
const isSalesPersonValid = computed(() => {
	// If sales persons feature is disabled, always valid
	if (!settingsStore.enableSalesPersons) {
		return true
	}
	// Skip validation when offline — sales persons can't be fetched,
	// don't block the sale. Team data is omitted from offline invoices.
	if (props.isOffline) {
		return true
	}
	// At least one sales person must be selected
	return selectedSalesPersons.value.length > 0
})

// Helper functions for sales persons
function addSalesPerson(person) {
	// For Single mode, replace the existing selection with 100%
	if (settingsStore.isSingleSalesPerson) {
		selectedSalesPersons.value = [
			{
				sales_person: person.name,
				sales_person_name: person.sales_person_name || person.name,
				allocated_percentage: 100,
				commission_rate: person.commission_rate,
			},
		]
		// Close dropdown after single selection
		salesPersonSearch.value = ""
		salesPersonDropdownOpen.value = false
	} else {
		// For Multiple mode, add to the list and redistribute evenly
		selectedSalesPersons.value.push({
			sales_person: person.name,
			sales_person_name: person.sales_person_name || person.name,
			allocated_percentage: 0, // Will be recalculated
			commission_rate: person.commission_rate,
		})
		// Redistribute commission evenly among all selected
		redistributeCommission()
		// Keep dropdown open for multiple selection, just clear search
		salesPersonSearch.value = ""
		// Keep dropdown open so user can continue selecting
	}
}

function removeSalesPerson(personName) {
	const index = selectedSalesPersons.value.findIndex(
		(p) => p.sales_person === personName,
	)
	if (index > -1) {
		selectedSalesPersons.value.splice(index, 1)
		// Redistribute commission among remaining
		if (selectedSalesPersons.value.length > 0) {
			redistributeCommission()
		}
	}
}

function clearSalesPersons() {
	selectedSalesPersons.value = []
	salesPersonSearch.value = ""
}

// Force re-fetch sales persons — from server when online, from cache when offline
async function refreshSalesPersons() {
	if (loadingSalesPersons.value) return
	loadingSalesPersons.value = true
	if (props.isOffline) {
		try {
			const cached = await offlineWorker.getCachedSalesPersons(props.posProfile)
			salesPersons.value = cached || []
		} catch {
			salesPersons.value = []
		}
		loadingSalesPersons.value = false
	} else {
		salesPersonsResource.fetch()
	}
}

// Auto-retry fetch when dropdown opens and list is empty
function onSalesPersonFocus() {
	salesPersonDropdownOpen.value = true
	// If list is empty and not loading, re-fetch as a safety net
	if (salesPersons.value.length === 0 && !loadingSalesPersons.value && props.posProfile) {
		refreshSalesPersons()
	}
}

// Redistribute commission evenly among all selected sales persons
function redistributeCommission() {
	const count = selectedSalesPersons.value.length
	if (count === 0) return

	const evenShare = 100 / count
	selectedSalesPersons.value.forEach((person) => {
		person.allocated_percentage = evenShare
	})
}

// Handle blur event for dropdown
function handleSalesPersonBlur() {
	// Delay closing to allow click events on dropdown items
	setTimeout(() => {
		salesPersonDropdownOpen.value = false
	}, 150)
}

// Load payment methods - from cache if offline, from server if online
async function loadPaymentMethods() {
	// Guard: Don't load if posProfile is not set or already loading
	if (!props.posProfile) {
		log.warn(
			"PaymentDialog: Cannot load payment methods - posProfile is not set",
		)
		return
	}

	// Skip if already loading or already loaded for this profile
	if (loadingPaymentMethods.value) {
		return
	}

	loadingPaymentMethods.value = true

	try {
		if (props.isOffline) {
			// Load from cache when offline using worker
			const cached = await offlineWorker.getCachedPaymentMethods(
				props.posProfile,
			)
			if (cached && cached.length > 0) {
				paymentMethods.value = cached
				if (paymentMethods.value.length > 0) {
					const defaultMethod = paymentMethods.value.find((m) => m.default)
					lastSelectedMethod.value = defaultMethod || paymentMethods.value[0]
				}
			}
		} else {
			// Load from server when online
			await paymentMethodsResource.fetch()
		}
	} catch (error) {
		log.error("Error loading payment methods:", error)
	} finally {
		loadingPaymentMethods.value = false
	}
}

// Currency symbol for display
const currencySymbol = computed(() => getCurrencySymbol(props.currency))

// ===========================================
// Foreign cash (Bar EUR) - see README "Paying in euros (Bar EUR)"
// Everything is stored and submitted in company currency (CHF). EUR only
// changes how amounts are entered and displayed while a EUR method is
// selected. Change is always given (and shown) in CHF.
// ===========================================
// One rate per shift: fetched once when the shift is known, cached in the browser
const shiftStore = usePOSShiftStore()
const { rate: eurRate, ensureShiftRate } = useExchangeRate("EUR")
watch(
	() => shiftStore.currentShift?.name,
	(shiftName) => ensureShiftRate(shiftName, props.currency),
	{ immediate: true },
)

function isEurMethod(method) {
	return !!method && getPaymentMethodCurrency(method.mode_of_payment) === "EUR"
}

// EUR mode: a EUR method is selected and we have a rate to convert with
const isEurMode = computed(() => isEurMethod(lastSelectedMethod.value) && eurRate.value > 0)
const inputCurrency = computed(() => (isEurMode.value ? "EUR" : props.currency))

// Any change of payment method clears the typed amount
watch(
	() => lastSelectedMethod.value?.mode_of_payment,
	() => {
		numpadClear()
		mobileCustomAmount.value = ""
	},
)

const inputCurrencySymbol = computed(() => getCurrencySymbol(inputCurrency.value))

// Format a company-currency amount in the currently selected input currency
function formatDisplay(amount) {
	const value = Number.parseFloat(amount || 0)
	return isEurMode.value
		? formatCurrencyUtil(value / eurRate.value, "EUR")
		: formatCurrency(value)
}

function chfToEur(chf) {
	return roundCurrency(chf / eurRate.value)
}

// Convert entered EUR to CHF. Paying exactly the displayed EUR remaining
// settles the invoice exactly, so no 0.01 CHF leftovers from conversion.
function eurToChf(eur) {
	if (remainingAmount.value > 0 && Math.abs(eur - chfToEur(remainingAmount.value)) < 0.005) {
		return remainingAmount.value
	}
	return roundCurrency(eur * eurRate.value)
}

const EUR_SMALLEST_NOTE = 5

function isWholeEurNotes(eur) {
	const notes = eur / EUR_SMALLEST_NOTE
	return Math.abs(notes - Math.round(notes)) < 1e-9
}

function roundUpToEurNotes(eur) {
	return Math.ceil(roundCurrency(eur) / EUR_SMALLEST_NOTE) * EUR_SMALLEST_NOTE
}

const remainingInInputCurrency = computed(() =>
	isEurMode.value ? roundUpToEurNotes(chfToEur(remainingAmount.value)) : remainingAmount.value,
)

const remainingInputDisplay = computed(() =>
	isEurMode.value
		? formatCurrencyUtil(remainingInInputCurrency.value, "EUR")
		: formatCurrency(remainingAmount.value),
)

function formatRate(rate) {
	return `1 € = ${Number(rate).toFixed(4)} ${props.currency}`
}

const totalPaid = computed(() => {
	const sum = paymentEntries.value.reduce(
		(sum, entry) => sum + (entry.amount || 0),
		0,
	)
	return roundCurrency(sum)
})

// Customer credit payment is enabled if either:
// - allowCreditSale is enabled (allows going into debt AND using credit)
// - allowCustomerCreditPayment is enabled (only allows using positive credit)
const customerCreditEnabled = computed(() => {
	return props.allowCreditSale || props.allowCustomerCreditPayment
})

const totalAvailableCredit = computed(() => {
	// Use net_balance: negative means customer has credit, positive means they owe
	// Return negative of net_balance so positive = credit available, negative = outstanding
	return roundCurrency(-customerBalance.value.net_balance)
})

// Remaining credit after deducting what's already been applied as payment
const remainingAvailableCredit = computed(() => {
	const usedCredit = getMethodTotal("Customer Credit")
	const remaining = totalAvailableCredit.value - usedCredit
	return remaining > 0 ? roundCurrency(remaining) : 0
})

// Calculate the actual discount amount based on type (percentage or fixed amount)
const calculatedAdditionalDiscount = computed(() => {
	if (additionalDiscountType.value === "percentage") {
		return roundCurrency((props.subtotal * localAdditionalDiscount.value) / 100)
	}
	return roundCurrency(localAdditionalDiscount.value)
})

const remainingAmount = computed(() => {
	const remaining = roundCurrency(props.grandTotal) - totalPaid.value
	return remaining > 0 ? roundCurrency(remaining) : 0
})

const changeAmount = computed(() => {
	const change = totalPaid.value - roundCurrency(props.grandTotal)
	return change > 0 ? roundCurrency(change) : 0
})

// ===========================================
// Write-Off Logic
// When enabled, allows small remaining amounts to be written off
// ===========================================

// Check if write-off is possible for the current remaining amount
const canWriteOff = computed(() => {
	// Write-off is only possible if:
	// 1. Write-off is allowed (setting enabled and limit > 0)
	// 2. There is a remaining amount to write off
	// 3. Remaining amount is within the write-off limit
	// 4. There is at least one payment entry
	return (
		props.allowWriteOff &&
		props.writeOffLimit > 0 &&
		remainingAmount.value > 0 &&
		remainingAmount.value <= props.writeOffLimit &&
		paymentEntries.value.length > 0
	)
})

// State to track if user wants to write off
const applyWriteOff = ref(false)

// Slide track ref for write-off slider
const slideTrack = ref(null)

// Slide position (0-100%)
const slidePosition = ref(0)
const isDragging = ref(false)

// Watch applyWriteOff to sync with slidePosition
watch(applyWriteOff, (newVal) => {
	if (!isDragging.value) {
		slidePosition.value = newVal ? 100 : 0
	}
})

// Smooth slide to activate write-off
const startSlide = (e) => {
	e.preventDefault()
	const track = slideTrack.value
	if (!track) return

	isDragging.value = true
	const rect = track.getBoundingClientRect()
	const trackWidth = rect.width
	const handleWidth = 48 // w-12 = 3rem = 48px

	const getX = (event) => {
		if (event.touches && event.touches.length > 0) {
			return event.touches[0].clientX - rect.left
		}
		return event.clientX - rect.left
	}

	const startX = getX(e)
	const startPosition = slidePosition.value

	const onMove = (event) => {
		event.preventDefault()
		const currentX = event.touches
			? event.touches[0].clientX - rect.left
			: event.clientX - rect.left
		const deltaX = currentX - startX
		const deltaPercent = (deltaX / (trackWidth - handleWidth)) * 100

		let newPosition = startPosition + deltaPercent
		newPosition = Math.max(0, Math.min(100, newPosition))
		slidePosition.value = newPosition
	}

	const onEnd = () => {
		isDragging.value = false

		// Snap to activated or deactivated based on threshold
		if (slidePosition.value > 40) {
			slidePosition.value = 100
			applyWriteOff.value = true
		} else {
			slidePosition.value = 0
			applyWriteOff.value = false
		}

		document.removeEventListener("mousemove", onMove)
		document.removeEventListener("mouseup", onEnd)
		document.removeEventListener("touchmove", onMove)
		document.removeEventListener("touchend", onEnd)
	}

	document.addEventListener("mousemove", onMove)
	document.addEventListener("mouseup", onEnd)
	document.addEventListener("touchmove", onMove, { passive: false })
	document.addEventListener("touchend", onEnd)
}

// The amount to be written off (0 if not applying write-off)
const writeOffAmount = computed(() => {
	if (canWriteOff.value && applyWriteOff.value) {
		return remainingAmount.value
	}
	return 0
})

// Effective remaining amount after write-off
const effectiveRemainingAmount = computed(() => {
	if (applyWriteOff.value && canWriteOff.value) {
		return 0
	}
	return remainingAmount.value
})

// ===========================================
// Exact Amount Validation Logic
// When useExactAmount is enabled:
// - Cash only: allows overpayment (change)
// - Non-cash only: must be exact amount
// - Mixed (cash + non-cash): must be exact total
// ===========================================

// Check if exact amount mode is active
// Note: Backend validation in POS Settings already prevents enabling use_exact_amount
// together with allow_credit_sale or allow_partial_payment
const isExactAmountModeActive = computed(() => {
	return settingsStore.useExactAmount
})

// Check if payment entries contain any cash payments
const hasCashPayment = computed(() => {
	return paymentEntries.value.some((entry) => {
		const method = paymentMethods.value.find(
			(m) => m.mode_of_payment === entry.mode_of_payment,
		)
		return isCashPaymentMethod(method)
	})
})

// Check if payment entries contain any non-cash payments
const hasNonCashPayment = computed(() => {
	return paymentEntries.value.some((entry) => {
		const method = paymentMethods.value.find(
			(m) => m.mode_of_payment === entry.mode_of_payment,
		)
		return method && !isCashPaymentMethod(method) && !entry.is_customer_credit
	})
})

// Check if current payment scenario allows overpayment (change)
const allowsOverpayment = computed(() => {
	// If exact amount mode is not active, allow overpayment
	if (!isExactAmountModeActive.value) return true

	// If no payments yet, default to allowing overpayment
	if (paymentEntries.value.length === 0) return true

	// Cash only: allows overpayment
	if (hasCashPayment.value && !hasNonCashPayment.value) return true

	// Non-cash or mixed: no overpayment allowed
	return false
})

// Check if current payment is valid according to exact amount rules
const isExactAmountValid = computed(() => {
	if (!isExactAmountModeActive.value) return true

	// If no payments, it's valid (nothing to validate yet)
	if (paymentEntries.value.length === 0) return true

	// Cash only: always valid (allows overpayment)
	if (hasCashPayment.value && !hasNonCashPayment.value) return true

	// Non-cash or mixed: total paid must not exceed grand total
	return totalPaid.value <= roundCurrency(props.grandTotal)
})

const canComplete = computed(() => {
	// Check sales person validation first (mandatory when enabled)
	if (!isSalesPersonValid.value) {
		return false
	}

	// Check exact amount validation
	if (!isExactAmountValid.value) {
		return false
	}

	// If partial payment is allowed, can complete with any amount > 0
	if (props.allowPartialPayment) {
		return totalPaid.value > 0 && paymentEntries.value.length > 0
	}

	// If write-off is applied and covers the remaining amount, can complete
	if (applyWriteOff.value && canWriteOff.value) {
		return paymentEntries.value.length > 0
	}

	// Otherwise require full payment
	return remainingAmount.value === 0 && paymentEntries.value.length > 0
})

const paymentButtonText = computed(() => {
	// Show "Complete Payment" if fully paid or write-off covers remaining
	if (
		remainingAmount.value === 0 ||
		(applyWriteOff.value && canWriteOff.value)
	) {
		return __("Complete Payment")
	}
	if (props.allowPartialPayment && totalPaid.value > 0) {
		return __("Partial Payment")
	}
	return __("Complete Payment")
})

// Preload payment methods and sales persons when posProfile is set.
// Watches both posProfile AND enableSalesPersons to fix a race condition:
// posProfile is available immediately (from shiftStore), but POS settings
// load asynchronously (from bootstrap/API). When settings load after the
// posProfile watcher fires, enableSalesPersons is still "Disabled" (default)
// and the sales persons fetch gets skipped entirely. By watching both
// dependencies, the fetch triggers as soon as both conditions are met,
// regardless of which resolves first.
watch(
	() => [props.posProfile, settingsStore.enableSalesPersons],
	([newProfile, salesPersonsEnabled]) => {
		if (!newProfile) return

		// Payment methods have their own internal loading guard
		loadPaymentMethods()

		// Fetch sales persons only when: feature is enabled, not already loaded, and not in-flight
		if (salesPersonsEnabled && salesPersons.value.length === 0 && !loadingSalesPersons.value) {
			refreshSalesPersons()
		}
	},
	{ immediate: true },
)

// Pre-fetch customer balance when customer changes (before dialog opens)
// This ensures data is available immediately when dialog opens
watch(
	() => [props.customer, props.company, props.allowCreditSale, props.allowCustomerCreditPayment],
	([customer, company, allowCreditSale, allowCustomerCreditPayment]) => {
		const creditEnabled = allowCreditSale || allowCustomerCreditPayment
		if (creditEnabled && customer && company) {
			log.debug("[PaymentDialog] Pre-fetching customer balance for:", customer)
			customerBalanceResource.fetch()
			customerCreditResource.fetch()
		}
	},
	{ immediate: true },
)

watch(show, (newVal) => {
	if (newVal) {
		// Reset state when dialog opens (but NOT customerBalance - it's pre-fetched)
		paymentEntries.value = []
		paymentLog.value = []
		customAmount.value = ""
		numpadClear()
		mobileCustomAmount.value = ""
		lastSelectedMethod.value = null
		customerCredit.value = []
		// Note: Don't reset customerBalance here - it's pre-fetched when customer changes
		selectedSalesPersons.value = []
		salesPersonSearch.value = ""
		applyWriteOff.value = false // Reset write-off state
		// Retry the shift's EUR rate if it couldn't be fetched yet (no-op once cached)
		if (!props.isOffline) ensureShiftRate(shiftStore.currentShift?.name, props.currency)
		// Set default delivery date to today for Sales Orders
		deliveryDate.value = isSalesOrder.value ? today : ""

		// Debug logging
		log.debug("[PaymentDialog] Dialog opened with props:", {
			allowCreditSale: props.allowCreditSale,
			allowCustomerCreditPayment: props.allowCustomerCreditPayment,
			allowWriteOff: props.allowWriteOff,
			writeOffLimit: props.writeOffLimit,
			customer: props.customer,
			company: props.company,
			posProfile: props.posProfile,
		})

		// Set default payment method if already loaded
		if (paymentMethods.value.length > 0 && !lastSelectedMethod.value) {
			const defaultMethod = paymentMethods.value.find((m) => m.default)
			lastSelectedMethod.value = defaultMethod || paymentMethods.value[0]
		}

		// Customer credit and balance is pre-fetched when customer changes (see watcher above)
		// Just log for debugging
		const creditEnabled = props.allowCreditSale || props.allowCustomerCreditPayment
		if (creditEnabled) {
			log.debug("[PaymentDialog] Customer credit/balance should be pre-loaded, current balance:", customerBalance.value)
		}

		// Load wallet info if customer is selected
		if (props.customer && props.company) {
			log.debug("[PaymentDialog] Loading wallet info...")
			loadingWallet.value = true
			walletInfoResource.fetch()
		} else {
			// Reset wallet info only if no customer
			walletInfo.value = {
				wallet_enabled: false,
				wallet_exists: false,
				wallet_balance: 0,
				wallet_name: null,
			}
		}
	}
})

// ===========================================
// Payment Method Press Handler (Long Press Support)
// Uses composable for clean, reusable press handling
// ===========================================

// Select payment method (tap action)
function selectPaymentMethod(method) {
	lastSelectedMethod.value = method
	log.debug("[PaymentDialog] Selected payment method:", method.mode_of_payment)
}

// Helper to get default non-wallet payment method
function getDefaultNonWalletMethod() {
	// First try to find the default method that's not a wallet payment
	const defaultMethod = paymentMethods.value.find(
		(m) => m.default && !isWalletPaymentMethod(m.mode_of_payment),
	)
	if (defaultMethod) return defaultMethod

	// Otherwise, find any non-wallet method (preferably Cash)
	const cashMethod = paymentMethods.value.find(
		(m) =>
			!isWalletPaymentMethod(m.mode_of_payment) &&
			(m.mode_of_payment.toLowerCase().includes("cash") ||
				m.type?.toLowerCase() === "cash"),
	)
	if (cashMethod) return cashMethod

	// Fall back to first non-wallet method
	return paymentMethods.value.find(
		(m) => !isWalletPaymentMethod(m.mode_of_payment),
	)
}

// Helper to switch to next payment method after partial wallet payment
function switchToNextPaymentMethod(partialAmount) {
	const nextMethod = getDefaultNonWalletMethod()
	if (nextMethod) {
		lastSelectedMethod.value = nextMethod
		// Pre-fill numpad with remaining amount for convenience
		const newRemaining = roundCurrency(remainingAmount.value)
		if (newRemaining > 0) {
			setNumpadValue(newRemaining)
			// Also set mobile custom amount
			mobileCustomAmount.value = newRemaining.toFixed(2)
		}
		showInfo(
			__("Points applied: {0}. Please pay remaining {1} with {2}", [
				formatCurrency(partialAmount),
				formatCurrency(newRemaining),
				__(nextMethod.mode_of_payment),
			]),
		)
	}
}

// Consolidate payment entries: if a row with the same mode already exists,
// add to it instead of creating a duplicate row.
// amt is always company currency (CHF). foreignAmount is the EUR actually
// handed over, kept for display only (the invoice is booked in CHF).
function _upsertPaymentEntry(method, amt, foreignAmount = null) {
	const existing = paymentEntries.value.find(
		(e) => e.mode_of_payment === method.mode_of_payment && !e.is_customer_credit,
	)
	if (existing) {
		existing.amount = roundCurrency((existing.amount || 0) + amt)
		if (foreignAmount != null) {
			existing.foreign_amount = roundCurrency((existing.foreign_amount || 0) + foreignAmount)
		}
	} else {
		paymentEntries.value.push({
			mode_of_payment: method.mode_of_payment,
			amount: roundCurrency(amt),
			type: method.type || __("Cash"),
			is_wallet_payment: isWalletPaymentMethod(method.mode_of_payment),
			...(foreignAmount != null && {
				foreign_currency: "EUR",
				foreign_amount: roundCurrency(foreignAmount),
				exchange_rate: eurRate.value,
			}),
		})
	}
	_logPayment(method.mode_of_payment, amt, false, foreignAmount)

	// Every payment method with type "Cash" open the drawer automatically
	if (isCashPaymentMethod(method)) {
		handleOpenCashDrawer()
	}
}

// Open the cash drawer (manual button and automatic on cash payments)
function handleOpenCashDrawer() {
	openCashDrawer().catch((err) =>
		showError(err?.message || __("Failed to open cash register")),
	)
}

function _logPayment(modeOfPayment, amt, isCustomerCredit, foreignAmount = null) {
	paymentLog.value.push({
		id: ++paymentLogId,
		mode_of_payment: modeOfPayment,
		amount: roundCurrency(amt),
		is_customer_credit: isCustomerCredit,
		foreign_amount: foreignAmount != null ? roundCurrency(foreignAmount) : null,
	})
}

// Remove a single logged payment and subtract it from its consolidated entry
function removeLoggedPayment(index) {
	const [payment] = paymentLog.value.splice(index, 1)
	if (!payment) return
	const entryIndex = paymentEntries.value.findIndex(
		(e) =>
			e.mode_of_payment === payment.mode_of_payment &&
			!!e.is_customer_credit === payment.is_customer_credit,
	)
	if (entryIndex === -1) return
	const entry = paymentEntries.value[entryIndex]
	entry.amount = roundCurrency((entry.amount || 0) - payment.amount)
	if (payment.foreign_amount != null) {
		entry.foreign_amount = roundCurrency((entry.foreign_amount || 0) - payment.foreign_amount)
	}
	if (entry.amount <= 0) {
		paymentEntries.value.splice(entryIndex, 1)
	}
}

// Quick add payment (long press action)
function quickAddPayment(method) {
	if (remainingAmount.value <= 0) return

	lastSelectedMethod.value = method

	let amt = remainingAmount.value
	let isPartialWalletPayment = false

	// Wallet payment validation: limit to available balance
	if (isWalletPaymentMethod(method.mode_of_payment)) {
		const walletAvailable = availableWalletBalance.value
		if (walletAvailable <= 0) {
			showWarning(__("No redeemable points available"))
			return
		}
		if (amt > walletAvailable) {
			// Limit payment to available redeemable points
			amt = walletAvailable
			isPartialWalletPayment = true
		}
	}

	// Exact amount validation for non-cash payments
	if (isExactAmountModeActive.value && !isCashPaymentMethod(method)) {
		const currentNonCashTotal = paymentEntries.value
			.filter((entry) => {
				const m = paymentMethods.value.find(
					(pm) => pm.mode_of_payment === entry.mode_of_payment,
				)
				return m && !isCashPaymentMethod(m) && !entry.is_customer_credit
			})
			.reduce((sum, entry) => sum + (entry.amount || 0), 0)

		const maxAllowed = roundCurrency(props.grandTotal) - currentNonCashTotal

		if (maxAllowed <= 0) {
			showWarning(
				__("Cannot add more non-cash payments. Use cash for overpayment."),
			)
			return
		}

		// For quick add (long press), always use exact remaining amount
		amt = maxAllowed
	}

	// For mixed payments in exact amount mode, validate total doesn't exceed grand total
	if (
		isExactAmountModeActive.value &&
		hasNonCashPayment.value &&
		isCashPaymentMethod(method)
	) {
		const maxAllowed = roundCurrency(props.grandTotal) - totalPaid.value
		if (maxAllowed <= 0) {
			showInfo(__("Invoice fully paid. No additional payment needed."))
			return
		}
		// For quick add (long press), use exact remaining to complete payment
		amt = maxAllowed
	}

	if (isEurMethod(method)) {
		if (!(eurRate.value > 0)) {
			showWarning(__("No EUR exchange rate available"))
			return
		}
		// Notes only: round the euros up, the overpayment comes back as CHF change
		const eur = roundUpToEurNotes(chfToEur(amt))
		_upsertPaymentEntry(method, eurToChf(eur), eur)
	} else {
		_upsertPaymentEntry(method, roundCurrency(amt))
	}
	log.debug("[PaymentDialog] Long press payment added:", method.mode_of_payment)

	// If this was a partial wallet payment, switch to another payment method
	if (isPartialWalletPayment) {
		nextTick(() => {
			switchToNextPaymentMethod(amt)
		})
	}
}

// Initialize long press composable with callbacks
const {
	onPointerDown: handlePointerDown,
	onPointerUp: handlePointerUp,
	onPointerCancel: handlePointerCancel,
} = useLongPress({
	duration: 500,
	onTap: selectPaymentMethod,
	onLongPress: quickAddPayment,
})

// Wrapper handlers to pass method to composable
function onPaymentMethodDown(method, event) {
	handlePointerDown(event, method)
}

function onPaymentMethodUp(method) {
	handlePointerUp(method)
}

function onPaymentMethodCancel() {
	handlePointerCancel()
}

// Add custom amount for a method. `amount` is in the method's currency
// (EUR for Bar EUR, otherwise company currency).
function addCustomPayment(method, amount) {
	log.debug("[PaymentDialog] Add custom payment:", {
		method: method.mode_of_payment,
		amount: amount,
		currentEntries: paymentEntries.value.length,
	})

	let amt = Number.parseFloat(amount)
	if (!amt || amt <= 0) return

	// EUR cash: convert the entered euros to CHF, keep the euros for display
	let foreignAmount = null
	if (isEurMethod(method)) {
		if (!(eurRate.value > 0)) {
			showWarning(__("No EUR exchange rate available"))
			return
		}
		if (!isWholeEurNotes(amt)) {
			showWarning(__("Euros are accepted in notes only"))
			return
		}
		foreignAmount = amt
		amt = eurToChf(amt)
	}

	let isPartialWalletPayment = false

	// Wallet payment validation: limit to available balance
	if (isWalletPaymentMethod(method.mode_of_payment)) {
		const walletAvailable = availableWalletBalance.value
		if (walletAvailable <= 0) {
			showWarning(__("No redeemable points available"))
			return
		}
		if (amt > walletAvailable) {
			// Limit payment to available redeemable points
			amt = walletAvailable
			isPartialWalletPayment = true
		}
	}

	// Exact amount validation for non-cash payments
	if (isExactAmountModeActive.value && !isCashPaymentMethod(method)) {
		// Calculate the remaining amount after ALL existing payments (cash + non-cash)
		// Non-cash payments in exact amount mode must equal the remaining balance exactly
		const maxAllowed = roundCurrency(props.grandTotal - totalPaid.value)

		if (maxAllowed <= 0) {
			showWarning(
				__("Cannot add more non-cash payments. Use cash for overpayment."),
			)
			return
		}

		// Warn and reject if amount doesn't match exact remaining (use rounded comparison to avoid floating-point issues)
		if (roundCurrency(amt) !== maxAllowed) {
			showWarning(
				__("Non-cash payment must equal {0} exactly", [
					formatCurrency(maxAllowed),
				]),
			)
			return
		}

		// Use the maxAllowed value to ensure exact match
		amt = maxAllowed
	}

	// For mixed payments in exact amount mode, validate total doesn't exceed grand total
	if (
		isExactAmountModeActive.value &&
		hasNonCashPayment.value &&
		isCashPaymentMethod(method)
	) {
		const newTotal = totalPaid.value + amt
		if (newTotal > roundCurrency(props.grandTotal)) {
			showWarning(
				__("Mixed payment cannot exceed invoice total. Limit: {0}", [
					formatCurrency(roundCurrency(props.grandTotal) - totalPaid.value),
				]),
			)
			return
		}
	}

	_upsertPaymentEntry(method, amt, foreignAmount)

	log.debug("[PaymentDialog] Payment added, new entries:", paymentEntries.value)
	customAmount.value = ""

	// If this was a partial wallet payment, switch to another payment method
	if (isPartialWalletPayment) {
		nextTick(() => {
			switchToNextPaymentMethod(amt)
		})
	}
}

// Apply existing customer credit to payment
function applyCustomerCredit() {
	log.debug("[PaymentDialog] Apply customer credit:", {
		totalCredit: totalAvailableCredit.value,
		remainingAmount: remainingAmount.value,
		currentEntries: paymentEntries.value.length,
	})

	if (remainingAmount.value === 0 || totalAvailableCredit.value === 0) return

	// Calculate how much credit to apply (min of remaining amount and available credit)
	const creditToApply = Math.min(
		remainingAmount.value,
		totalAvailableCredit.value,
	)

	// Add credit as a payment entry
	paymentEntries.value.push({
		mode_of_payment: "Customer Credit",
		amount: roundCurrency(creditToApply),
		type: "Credit",
		is_customer_credit: true,
		credit_details: customerCredit.value.map((credit) => ({
			...credit,
			credit_to_redeem: 0, // Will be calculated on backend
		})),
	})
	_logPayment("Customer Credit", creditToApply, true)

	log.debug(
		"[PaymentDialog] Existing credit applied, new entries:",
		paymentEntries.value,
	)
}

// Add "Pay on Account" - Credit Sale (invoice with outstanding amount)
function addCreditAccountPayment() {
	log.debug("[PaymentDialog] Add credit account payment (Pay Later):", {
		grandTotal: props.grandTotal,
		currentPaid: totalPaid.value,
		remainingAmount: remainingAmount.value,
	})

	// Close dialog and complete as credit sale (0 payment)
	// The backend will create an invoice with outstanding amount
	const paymentData = {
		payments: [], // No payments - full amount on credit
		change_amount: 0,
		is_partial_payment: false,
		is_credit_sale: true, // Mark as credit sale
		paid_amount: 0,
		outstanding_amount: props.grandTotal,
	}

	log.debug(
		"[PaymentDialog] Emitting credit sale payment-completed:",
		paymentData,
	)
	emit("payment-completed", paymentData)
	show.value = false
}

function clearAll() {
	paymentEntries.value = []
	paymentLog.value = []
	customAmount.value = ""
}

function completePayment() {
	log.debug("[PaymentDialog] Complete payment called:", {
		canComplete: canComplete.value,
		totalPaid: totalPaid.value,
		grandTotal: props.grandTotal,
		allowPartialPayment: props.allowPartialPayment,
		paymentEntries: paymentEntries.value,
		salesPersons: selectedSalesPersons.value,
		writeOff: {
			canWriteOff: canWriteOff.value,
			applyWriteOff: applyWriteOff.value,
			writeOffAmount: writeOffAmount.value,
		},
	})

	if (!canComplete.value) {
		log.warn("[PaymentDialog] Cannot complete - validation failed")
		return
	}

	// Calculate if this is a partial payment (considering write-off)
	const effectivePaid = totalPaid.value + writeOffAmount.value
	const isPartial = effectivePaid < props.grandTotal

	const paymentData = {
		payments: paymentEntries.value,
		change_amount: changeAmount.value,
		is_partial_payment: isPartial,
		paid_amount: totalPaid.value,
		outstanding_amount: isPartial
			? remainingAmount.value - writeOffAmount.value
			: 0,
		sales_team:
			selectedSalesPersons.value.length > 0 ? selectedSalesPersons.value : null,
		delivery_date: isSalesOrder.value ? deliveryDate.value : null,
		// Write-off data
		write_off_amount: writeOffAmount.value,
		is_write_off: writeOffAmount.value > 0,
	}

	log.debug("[PaymentDialog] Emitting payment-completed:", paymentData)

	emit("payment-completed", paymentData)

	show.value = false
}

function formatCurrency(amount) {
	return formatCurrencyUtil(Number.parseFloat(amount || 0), props.currency)
}

// Get total amount for a specific payment method
function getMethodTotal(methodName) {
	return paymentEntries.value
		.filter((entry) => entry.mode_of_payment === methodName)
		.reduce((sum, entry) => sum + (entry.amount || 0), 0)
}

// Additional discount handlers
function handleAdditionalDiscountChange() {
	let discountValue = localAdditionalDiscount.value
	let discountAmount = 0

	// If percentage mode, calculate amount
	if (additionalDiscountType.value === "percentage") {
		// Validate against max_discount_allowed if configured
		if (
			settingsStore.maxDiscountAllowed > 0 &&
			discountValue > settingsStore.maxDiscountAllowed
		) {
			localAdditionalDiscount.value = settingsStore.maxDiscountAllowed
			discountValue = settingsStore.maxDiscountAllowed
			// Show warning toast
			showWarning(
				__("Maximum allowed discount is {0}%", [
					settingsStore.maxDiscountAllowed,
				]),
			)
		}

		// Ensure percentage is between 0-100
		if (discountValue > 100) {
			localAdditionalDiscount.value = 100
			discountValue = 100
		}

		// Convert percentage to amount
		discountAmount = (props.subtotal * discountValue) / 100
	} else {
		// Amount mode
		discountAmount = discountValue

		// For amount mode, check if it exceeds percentage limit when converted
		if (settingsStore.maxDiscountAllowed > 0 && props.subtotal > 0) {
			const percentageEquivalent = (discountAmount / props.subtotal) * 100
			if (percentageEquivalent > settingsStore.maxDiscountAllowed) {
				const maxAmount =
					(props.subtotal * settingsStore.maxDiscountAllowed) / 100
				localAdditionalDiscount.value = maxAmount
				discountAmount = maxAmount
				// Show warning toast
				showWarning(
					__("Maximum allowed discount is {0}% ({1} {2})", [
						settingsStore.maxDiscountAllowed,
						props.currency,
						maxAmount.toFixed(2),
					]),
				)
			}
		}
	}

	// Ensure discount doesn't exceed subtotal
	if (discountAmount > props.subtotal) {
		if (additionalDiscountType.value === "amount") {
			localAdditionalDiscount.value = props.subtotal
		}
		discountAmount = props.subtotal
	}

	// Ensure non-negative
	if (discountAmount < 0) {
		localAdditionalDiscount.value = 0
		discountAmount = 0
	}

	emit("update-additional-discount", discountAmount)
}

function handleAdditionalDiscountTypeChange() {
	// Don't reset - preserve last value when toggling type
	// Just recalculate to ensure it's within limits
	handleAdditionalDiscountChange()
}

function incrementDiscount() {
	const step = additionalDiscountType.value === "percentage" ? 1 : 5
	localAdditionalDiscount.value = (localAdditionalDiscount.value || 0) + step
	handleAdditionalDiscountChange()
}

function decrementDiscount() {
	const step = additionalDiscountType.value === "percentage" ? 1 : 5
	const newValue = (localAdditionalDiscount.value || 0) - step
	localAdditionalDiscount.value = newValue < 0 ? 0 : newValue
	handleAdditionalDiscountChange()
}

// Watch for dialog open to sync additional discount from parent
watch(
	() => props.modelValue,
	(isOpen) => {
		if (isOpen) {
			// Only sync when dialog opens, not continuously
			localAdditionalDiscount.value = props.additionalDiscount || 0
		}
	},
)
</script>
