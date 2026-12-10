frappe.pages["brocki-revenue-overview"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({ parent: wrapper, title: __("Brocki Revenue Overview"), single_column: true });
	const COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];

	const day = (m) => m.format("YYYY-MM-DD");
	const money = (value) => format_currency(value, frappe.defaults.get_default("currency"));

	const card = (cls, title) => `<div class="frappe-card"><div class="text-muted">${title}</div><div class="${cls}"></div></div>`;
	const $body = $(`
		<div class="brocki-revenue">
			<div class="frappe-card brocki-filters">
				<div class="from-date"></div>
				<div class="to-date"></div>
			</div>
			<div class="brocki-kpis"></div>
			<div class="brocki-empty text-muted">${__("No sales in this period")}</div>
			<div class="brocki-content">
				${card("per-brocki", __("Revenue per Brocki"))}
				${card("trend", __("Revenue over time"))}
				${card("items", __("Revenue by item"))}
				<div class="frappe-card brocki-table"></div>
			</div>
		</div>
	`).appendTo(page.main);

	frappe.dom.set_style(`
		.brocki-revenue { padding: var(--padding-md) 0; }
		.brocki-revenue .frappe-card { margin-bottom: var(--margin-md); }
		.brocki-filters { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--margin-md); }
		.brocki-filters .frappe-control { min-width: 220px; }
		.brocki-filters .form-group { margin-bottom: 0; }
		.brocki-filters .help-box { display: none; }
		.brocki-filters input, .brocki-filters .btn { height: 36px; }
		.brocki-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: var(--margin-md); }
		.brocki-kpi-value { font-size: var(--text-2xl); font-weight: 600; }
		.brocki-empty { padding: var(--padding-xl); text-align: center; font-size: var(--text-lg); }
		.brocki-table th, .brocki-table td { white-space: nowrap; }
		.brocki-table th:not(:first-child), .brocki-table td:not(:first-child) { text-align: right; }
		.brocki-table tfoot td { font-weight: 600; }
	`);

	const load = frappe.utils.debounce(async () => {
		const args = { from_date: from.get_value(), to_date: to.get_value() };
		if (!args.from_date || !args.to_date) return;
		const { message } = await frappe.call({
			method: "pos_next.pos_next.page.brocki_revenue_overview.brocki_revenue_overview.get_data",
			args,
		});
		render(message);
	}, 200);

	const date_field = (cls, label, value) => {
		const control = frappe.ui.form.make_control({
			df: { fieldtype: "Date", fieldname: cls, label, change: load },
			parent: $body.find(`.${cls}`),
			render_input: true,
		});
		control.set_value(day(value));
		return control;
	};
	const from = date_field("from-date", __("From"), moment().startOf("month"));
	const to = date_field("to-date", __("To"), moment());

	const last_month = moment().subtract(1, "month");
	for (const [label, start, end] of [
		[__("This month"), moment().startOf("month"), moment()],
		[__("Last month"), last_month.clone().startOf("month"), last_month.clone().endOf("month")],
		[__("This year"), moment().startOf("year"), moment()],
	]) {
		$(`<button class="btn btn-default">${label}</button>`)
			.on("click", () => {
				from.set_value(day(start));
				to.set_value(day(end));
			})
			.appendTo($body.find(".brocki-filters"));
	}

	function chart(cls, type, colors, data) {
		new frappe.Chart($body.find(`.${cls}`).empty()[0], {
			type,
			colors,
			data,
			height: 300,
			axisOptions: { xIsSeries: type === "line", shortenYAxisNumbers: 1 },
			lineOptions: { hideDots: data.labels.length > 31, regionFill: 0 },
			barOptions: { spaceRatio: 0.4 },
			tooltipOptions: { formatTooltipY: money },
		});
	}

	function render({ brockis, trend, items }) {
		const total = { name: __("Total"), sales: 0, revenue: 0, sales_count: 0, returns: 0, expenses: 0 };
		for (const b of brockis) {
			b.name = frappe.utils.escape_html(b.pos_profile);
			for (const key in total) if (key !== "name") total[key] += b[key];
		}

		$body.find(".brocki-kpis").html(
			[
				[__("Revenue"), money(total.revenue)],
				[__("Sales"), total.sales_count],
				[__("Returns"), money(total.returns)],
				[__("Expense payouts"), money(total.expenses)],
			]
				.map(
					([label, value]) => `<div class="frappe-card">
						<div class="text-muted">${label}</div>
						<div class="brocki-kpi-value">${value}</div>
					</div>`
				)
				.join("")
		);

		const empty = !(total.sales_count || total.returns || total.expenses);
		$body.find(".brocki-empty").toggle(empty);
		$body.find(".brocki-content").toggle(!empty);
		if (empty) return;

		chart("per-brocki", "bar", COLORS, {
			labels: brockis.map((b) => b.pos_profile),
			datasets: [{ name: __("Revenue"), values: brockis.map((b) => b.revenue) }],
		});
		chart("trend", "line", COLORS, trend);
		chart("items", "bar", COLORS, {
			labels: items.map((i) => i.name),
			datasets: [{ name: __("Revenue"), values: items.map((i) => i.revenue) }],
		});

		const columns = [
			[__("Brocki"), (r) => r.name],
			[__("Revenue"), (r) => money(r.revenue)],
			[__("Share of revenue"), (r) => `${format_number((r.revenue / total.revenue) * 100 || 0, null, 1)} %`],
			[__("Sales"), (r) => r.sales_count],
			[__("Returns"), (r) => money(r.returns)],
			[__("Expense payouts"), (r) => money(r.expenses)],
		];
		const row = (r) => `<tr>${columns.map(([, cell]) => `<td>${cell(r)}</td>`).join("")}</tr>`;
		$body.find(".brocki-table").html(`
			<div class="table-responsive"><table class="table">
				<thead><tr>${columns.map(([title]) => `<th>${title}</th>`).join("")}</tr></thead>
				<tbody>${brockis.map(row).join("")}</tbody>
				<tfoot>${row(total)}</tfoot>
			</table></div>
		`);
	}
};
