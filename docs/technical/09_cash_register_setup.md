# Cash register setup

Each cash register is a Windows PC with a touch screen, a receipt printer with a cash drawer, and optionally a second screen for the customer display. The POS runs in Microsoft Edge, to make new cash register setups as easy as possible. The browser windows run without address bar and in fullscreen, so cashiers only see the POS.

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 70, "rankSpacing": 90}}}%%
flowchart LR
    S[ERPNext server]
    subgraph R[Cash register]
        P[Browser: POS]
        D[Browser: Customer display]
        Q[QZ Tray]
        PR[Receipt printer]
        CD[Cash drawer]
    end
    S <-- "Shifts, items, invoices, when online" --> P
    P -- "Cart, inside the browser" --> D
    P -- "Signed print jobs" --> Q
    Q --> PR --> CD
    style R stroke:#2f80ed,stroke-width:3px,fill:#2f80ed1a
```

## Requirements

- Microsoft Edge
- [QZ Tray](https://qz.io/download/) for printing and the cash drawer
- The receipt printer installed in Windows, with 80 mm paper and the driver's paper size set to 80 mm

## Scripts

Both scripts are in `scripts/pos-launcher/` and run with a double click.

### InstallQzCertificate.cmd

Makes QZ Tray trust the server, so receipts print without asking. Setting this up by hand is easy to get wrong, the script does it in one step: run it and allow administrator rights. It downloads the server certificate, installs it and restarts QZ Tray.

The certificate is public, it only lets QZ Tray check signatures, so the download needs no login. The server address is set at the top of the script, like in `BrockiPOS.cmd`.

### BrockiPOS.cmd

Starts the POS. Put a shortcut in the Windows autostart folder, so the cash register is ready after switching it on.

- Opens the POS in its own Edge window, separate from normal browsing, with zooming and swipe navigation turned off.
- If there is a second screen, opens the customer display on it.
- Puts each window fullscreen on its screen.

The POS address is set at the top of the script, this should be set before sending out the scripts so no manual changes are needed on the cash registers itself after.

## First start on a cash register

1. Log in with the cash register's user.
2. POS settings: select the receipt printer. The settings should show the certificate as installed.
3. Open a shift.
