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

## Documentation

Technical documentation per module is in [`docs/`](docs/):

- [Currency and rounding](docs/01_currency.md)
- [Printing](docs/02_print.md)
- [Taxes (MWST)](docs/03_taxes.md)
- [Cash drawer](docs/04_cash_drawer.md)
- [Shifts](docs/05_shifts.md)
- [Returns and cancellations](docs/06_returns_and_cancellations.md)
- [Items and cart](docs/07_items.md)
- [Customer display](docs/08_customer_display.md)
- [Cash register setup](docs/09_cash_register_setup.md)
- [Unused POSNext features](docs/BROCKI_UNUSED_FEATURES.md)
