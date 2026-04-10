# CivicGram: Feature Testing Guide

This guide outlines the steps to verify the newly implemented features: **Distance Sorting**, **Status Notifications**, and **Offline Reporting**.

---

### 1. Community Feed: Distance-Based Sorting
**Goal**: Verify that reports are sorted by proximity to your current location.

1.  **Open the App**: go to `http://localhost:5173`.
2.  **Allow Location**: Ensure the browser has permission to access your location.
3.  **Check Feed**: View the "Community Feed". You should see distance labels (e.g., `• 1.2km away`) on each report card.
4.  **Verify Order**:
    - Open Chrome DevTools (`F12`).
    - Go to the **Sensors** tab (under the three dots → More tools → Sensors).
    - Change your **Location** to a different city (e.g., Mumbai, London, or a custom Lat/Long).
    - Refresh or interact with the feed. The list should automatically re-order to show the nearest issues first.

---

### 2. Real-Time Status Notifications
**Goal**: Verify that users receive notifications when their report status changes.

1.  **Submit a Report**: As a logged-in user, create a new report in the "Create" tab.
2.  **Open Admin Dashboard**: 
    - Open a new tab or window.
    - Login as an Admin (ensure your email is approved/super admin).
    - Go to the Admin Dashboard.
3.  **Update Status**:
    - Find the report you just submitted.
    - Change the status from `REPORTED` to `IN_PROGRESS` or `RESOLVED`.
4.  **Verify Notification**: Switch back to the User tab. You should see a **Toast Notification** (top-right) stating that your report status has been updated.

---

### 3. Offline Reporting & Sync
**Goal**: Verify that reports can be submitted offline and synced later.

1.  **Enter Offline Mode**:
    - Go to the "Create" tab.
    - Open Chrome DevTools → **Network** tab.
    - Set the "Throttling" dropdown to **Offline**.
    - Notice the **Red Offline Banner** at the top of the app.
2.  **Submit Report**: Fill in the report details and click "Submit".
3.  **Check Feedback**: You should see a warning toast: *"Report saved locally. It will upload automatically when you are back online."*
4.  **Restore Connection**:
    - Set the Network throttling back to **No Throttling**.
5.  **Verify Sync**: After a few seconds, you should see a success toast: *"Offline report... has been uploaded successfully."* The report will now appear in your Feed.

---
*Created by the CivicGram Core Team.*
