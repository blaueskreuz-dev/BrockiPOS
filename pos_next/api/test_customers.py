# Copyright (c) 2025, BrainWise and contributors
# For license information, please see license.txt

import unittest
from unittest.mock import Mock, patch

from pos_next.api.customers import get_customers


class TestCustomersAPI(unittest.TestCase):
    @patch("pos_next.api.customers.frappe.logger")
    @patch("pos_next.api.customers.frappe.get_all")
    @patch("pos_next.api.customers.frappe.db")
    def test_get_customers_applies_search_term_filters(self, mock_db, mock_get_all, mock_logger):
        mock_logger.return_value = Mock()
        mock_get_all.return_value = []

        get_customers(search_term="john", limit=10)

        mock_get_all.assert_called_once()
        kwargs = mock_get_all.call_args.kwargs
        self.assertEqual(kwargs["filters"], {"disabled": 0})
        self.assertEqual(
            kwargs["or_filters"],
            [
                ["Customer", "name", "like", "%john%"],
                ["Customer", "customer_name", "like", "%john%"],
                ["Customer", "mobile_no", "like", "%john%"],
                ["Customer", "email_id", "like", "%john%"],
            ],
        )
