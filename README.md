# NHC Tridentate CSD Explorer

This folder is a self-contained local web application for `nhc_tridentate_csd_hits.csv`.

## Run locally

Double-click `Open_NHC_Explorer.cmd`. It starts the local server and opens the app in your default browser. Keep the small PowerShell window open while you use the app; close it when you are finished. If port 8000 is in use, it automatically selects the next available port.

If Windows blocks the starter, right-click `start_server.ps1` and choose **Run with PowerShell**, then visit `http://localhost:8000`.

Alternatively, start any static web server and open its local address in a browser. For example, if you have Python 3 installed:

```powershell
py -3 -m http.server 8000
```

Then visit `http://localhost:8000`.

The 2D ligand rendering uses RDKit, loaded by the browser from the internet. All search, filtering, row details, and CSD links work entirely from the local CSV file.
