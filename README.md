# BrockiPOS

A simplified Point of Sale interface built for Blaues Kreuz Brockis.

## Origin & Attribution

BrockiPOS was originally forked from [POSNext](https://github.com/BrainWise-DEV/POSNext) (based on release `v1.16.0`). Full credit goes to the POSNext maintainers for the core architecture and API that this project is built upon.

Because the interface and feature set have diverged significantly to fit the specific needs of Blaues Kreuz Brockis, this repository has been detached and is now maintained independently. All feature development, dependency updates, and security patches are handled directly in this repo rather than synced from upstream.

## Development Setup

Development runs against [erp-test.blaueskreuz.ch](https://erp-test.blaueskreuz.ch) instead of a local bench. Only the interface is customized, so the test server data is all that is needed. To use a different instance, change the proxy `target` under `server.proxy` in `POS/vite.config.js`.

```bash
git clone git@github.com:blaueskreuz-dev/BrockiPOS.git
cd BrockiPOS

# Install frontend dependencies and start the dev server
cd POS
yarn install
yarn dev
```

Open http://localhost:8080/pos and log in with your erp-test account.

#### Offline State Development

This app supports offline capabilities like invoice syncs and offline prints in case the internet goes out or the server crashes during a busy day. To test sudden issues with the server connection during development you can use:

| URL | Effect |
|---|---|
| http://localhost:8080/__offline/on | Server unreachable |
| http://localhost:8080/__offline/off | Server reachable again |
| http://localhost:8080/__offline | Shows the current state |

How it works: the dev server forwards all server requests (`/api`, `/app`, `/assets`, `/files`, `/printview`, `/socket.io`) to erp-test. While offline is on, it closes the connection of every such request instead of forwarding it. The app itself is still served by the dev server, so only the server is "gone".

The POS does not know about the mock. It checks the connection by calling `pos_next.api.ping` every 30 seconds and switches to offline after 2 failed pings, so it can take up to a minute until the POS shows offline. Switching back works the same way.

## Customer Display

A second screen that shows customers the current cart. Open it from the account menu ("Customer Display") or directly at `/pos/customer-display`, then move the window to the second monitor.

The POS screen sends the cart to the CustomerDisplay over a [BroadcastChannel](https://developer.mozilla.org/docs/Web/API/BroadcastChannel) named `posnext-customer-display`. Messages stay inside the browser, so both windows must run in the same browser profile on the same machine. No server or network is involved, and it works offline. The CustomerDisplay route skips login and startup data loading, and makes no API calls.

Code: `POS/src/composables/useCustomerDisplay.js` (sending and receiving) and `POS/src/pages/CustomerDisplay.vue` (screen).

### States

| `phase` | Shown | `data` |
|---|---|---|
| `idle` | "Welcome" | `null` |
| `cart` | Item list and totals | See below |

The CustomerDisplay starts in `idle` and only changes when a message arrives. It never asks the POS screen for the current state, so a CustomerDisplay opened mid-sale stays on `idle` until the next cart change.

### Messages

Messages go one way, from the POS screen to the CustomerDisplay. Currently the customerDisplay never requests a state from the POS screen, this leads to some smaller
issues like when a cart session is open and the customer display gets opened then
it will show the idle state until the next event from the POS Screen is sent.

Each message is the full state, not a change, with all values already formatted as text:

```js
{
  phase: "cart",
  data: {
    items: [
      { id: "<row_id>", name: "Haushalt", qty: "1", rate: "CHF 5.00", discount: "", total: "CHF 5.00" },
    ],
    totalQuantity: "1",
    discount: "",
    grandTotal: "CHF 5.00",
  },
}
```

### When messages are sent

| Event | Message |
|---|---|
| Cart changes (item added or removed, quantity, discount, cleared after payment) | Current state, every 500 ms |
| POS screen closed, reloaded or logged out | `{ phase: "idle", data: null }` |

Totals use the same calculation as the POS screen's totals panel (`POS/src/utils/cartTotals.js`), so both screens always show the same numbers.

## Taxes (MWST)

The POS only works with the customer-facing VAT rate and does not care about any internal rate.

### Where the rate is stored

- **Item Group**, custom Select field **Kunden-MWST-Satz** (`kundenmwstsatz`) with the options `8.1`, `2.6` and `0.0`.
- Item has a field with the same name and options, but it is not fetched from the group and is currently not used.
- An Item's rate comes from its Item Group. Parent groups are not considered, so every POS group needs its own value.
- The custom field exists only on the brocki bench and is not shipped as a fixture. So if this gets installed on a different bench, no migration will happen
- The Tax tab of Item and Item Group (Item Tax Templates) is not used.

### Where the rate is read

`pos_next/api/brocki_tax.py` is the only place that reads the field. Its endpoint `get_tax_rates(pos_profile)` returns `{item_group: rate}` for the groups the POS Profile can load (configured groups and their descendants, or all groups if none are configured). The frontend loads it once at startup.

A rate of `None` means the item group has no value set.

### Status

The POS is being switched over to this rate. Until that is done, the cart (`calculateTotalTaxRate()` in `POS/src/composables/useInvoice.js`) still uses the POS Profile's Sales Taxes and Charges Template and adds every "On Net Total" row to every item. Whether ERPNext's booking already applies the group rate on the brocki bench is still being checked.

## Paying in euros (Bar EUR)

- Everything is calculated in francs. Totals, payments, change and the invoice in ERPNext are all CHF. Euros are only for display: when Bar EUR is selected, the amounts are shown in euros and the keypad takes euros. Each euro payment is converted to CHF once, as soon as it is added.
- Change is always given in francs, even if the customer paid with euros.
- The payment method name must contain `EUR` as a separate word (e.g. `Bar EUR`). That is how the POS recognises it.
- One rate per POS shift. The rate is fetched once when a shift is open and used for the whole shift. The next shift gets a new rate. The rate is shown on the Bar EUR button.
- Source of the rate: ERPNext's `erpnext.setup.utils.get_exchange_rate`. If there is a manual Currency Exchange record in ERPNext, that one is used. Otherwise ERPNext gets the ECB reference rate from the free [Frankfurter](https://frankfurter.dev) API.
