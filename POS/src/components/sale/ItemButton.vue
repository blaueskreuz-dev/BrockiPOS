<template>
	<div
		:class="[
			item.brocki_pos_button_color ? '' : 'bg-gray-500',
			'flex items-center justify-center p-2 rounded-xl shadow-md text-white hover:brightness-90 active:brightness-75 touch-manipulation transition-[filter] duration-75 cursor-pointer select-none',
		]"
		:style="item.brocki_pos_button_color ? { backgroundColor: item.brocki_pos_button_color } : null"
	>
		<h3 class="text-sm sm:text-base font-semibold text-center leading-tight line-clamp-3 break-words">
			{{ item.item_name }}
		</h3>
	</div>
</template>

<script setup>
defineProps({
	item: {
		type: Object,
		required: true,
	},
})
</script>
