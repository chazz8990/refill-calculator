# 35-Day Refill Calculator

A tiny, offline-friendly web app for an iPhone Home Screen. It has two sections:

- **Refills** — calculates a refill date exactly **35 calendar days** after each date dispensed.
- **Med Card & Doctor** — tracks online med card renewals (date and price) and doctor appointments (date, optional time, and price).

Live app: https://chazz8990.github.io/refill-calculator/

## Use it

**Refills**

1. New visitors start with an empty list. Tap **Add date**, optionally enter a note or product name, pick the date dispensed, and set how many you bought. Dates already saved on a phone are left as they are.
2. The refill date is shown as Date Dispensed + 35 days, with days remaining. Quantity does not change the date.
3. The next upcoming refill is highlighted at the top.
4. Edit or remove individual dates, or **Clear all**.

**Med Card & Doctor**

1. Switch to the **Med Card & Doctor** tab.
2. Add a med card **renewal** with the due date and price. Last renewal and next renewal are shown at the top. A renewal within 30 days is marked Soon; a missed date is Overdue.
3. Add a **doctor appointment** with the date, optional time, and visit cost. Last visit and next visit are shown at the top. Past appointments move into History.
4. Each section shows this year’s total and an all-time total.

Use **Backup** to copy everything, and **Import** to restore it later. Older refill-only backups still import, and they leave med card and doctor records alone.

Data is stored only in your browser (`localStorage`). This repository does not contain personal medication data.

## Tip

On iPhone, open the site in Safari, tap **Share**, then **Add to Home Screen**.
