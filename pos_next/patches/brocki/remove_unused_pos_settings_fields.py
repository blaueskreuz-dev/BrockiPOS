import frappe


def execute():
	columns = frappe.db.get_table_columns("POS Settings")
	for fieldname in (
		"allow_user_to_edit_additional_discount",
		"allow_user_to_edit_item_discount",
		"use_percentage_discount",
		"use_exact_amount",
		"enable_sales_persons",
		"default_card_view",
		"display_item_code",
		"hide_expected_amount",
		"display_discount_percentage",
		"display_discount_amount",
		"allow_sales_order",
		"allow_select_sales_order",
		"create_only_sales_order",
		"decimal_precision",
		"use_delivery_charges",
		"auto_set_delivery_charges",
		"use_limit_search",
		"search_limit",
		"allow_submissions_in_background_job",
		"allow_delete_offline_invoice",
		"allow_change_posting_date",
		"input_qty",
		"enable_session_lock",
		"session_lock_timeout",
	):
		if fieldname in columns:
			frappe.db.sql_ddl(f"ALTER TABLE `tabPOS Settings` DROP COLUMN `{fieldname}`")
