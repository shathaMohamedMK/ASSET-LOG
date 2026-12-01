# AssetLog

**A demo for tracking IT devices, employee assignments, and maintenance history.**

## Overview

I built AssetLog to help companies keep track of the IT equipment they own, who it is assigned to, and what maintenance it has received. Keeping those records together gives IT teams a clearer view of which devices are in use, which are available to reassign, and which are under maintenance.

When an employee reports a problem with a laptop, a technician can look up its serial number, review previous repairs, and log the latest work in the same record. The next technician can pick up where the last one left off without piecing together the history from spreadsheets, emails, or messages.

The browser demo illustrates this workflow with sample records.


## Screenshots

### 1. Dashboard

![AssetLog Dashboard](assetLog%20screenshots/dashboard.png)

The Dashboard provides an overview of the IT asset inventory, including device statistics, recent maintenance activities, and devices requiring repeated service.

### 2. Device Management

![AssetLog Device](assetLog%20screenshots/device.png)

The Device Management page allows users to register new IT devices, view existing equipment details, update device information, and manage device records.

### 3. Employee Management

![AssetLog Employees](assetLog%20screenshots/employees.png)

The Employee Management page allows users to register employees, view employee information, and manage the devices assigned to each employee.

### 4. Device Lookup

![AssetLog Lookup](assetLog%20screenshots/lookup.png)

The Lookup feature allows technicians to search for a device using its serial number and review its details, current assignment, status, and maintenance history.


[Try the demo](https://shathamohamedmk.github.io/ASSET-LOG/) · [Explore the features](#features)

## Quick Start

Clone the repository, or download it using **Code → Download ZIP** on GitHub and extract it.

```bash
git clone https://github.com/shathaMohamedMK/ASSET-LOG.git
cd ASSET-LOG
```

1. Open `index.html` in your browser and sign in with the demo credentials shown on the sign-in screen.
2. Select **Data source → Load demo data**.
3. Open **Lookup** and select the example serial number `SN-2024-0031` to view the device and its service history.
4. Select **Log maintenance** to add a service entry, then open **Dashboard** to see it under **Recent maintenance**.

Demo changes persist in your browser. **Data source → Reset demo data** restores the original sample records. Email notifications are simulated in this mode.

## Features

| Area | What you can do |
| --- | --- |
| Device lookup | Find a device by serial number and see its asset ID, specifications, status, current assignee, and service history. |
| Inventory and assignments | Register devices and employees, view their assignments, and reassign or unassign devices. |
| Maintenance | Record the issue, action taken, technician, date, and service status. Device lookup flags records with three or more service entries. |
| Dashboard | Review device counts, recent maintenance, and devices that have needed service more than once. |
| Employee notifications | Look up an employee by ID and enter a custom message to simulate an email update. |

## Repository Structure

The browser interface is built with HTML, CSS, and JavaScript.

| File | Purpose |
| --- | --- |
| [`index.html`](./index.html) | App entry point and interface markup. |
| [`styles.css`](./styles.css) | Layout and visual styles. |
| [`app.js`](./app.js) | Device lookup, forms, dashboard, and data-source integration. |
| [`mock-data.js`](./mock-data.js) | Sample records and browser storage for the demo. |
| [`Code.gs`](./Code.gs) | Apps Script handlers for spreadsheet operations and email notifications. |
| [`AssetLog-Data.xlsx`](./AssetLog-Data.xlsx) | Workbook with the tab structure and headers for Google Sheets. |
