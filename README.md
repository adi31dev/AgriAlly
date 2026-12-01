# 🌱 AgriAlly — Smart Farming Dashboard

**AgriAlly** is an interactive smart farming dashboard prototype developed for **INNOTECH'26** (Annual Technical Fest at KIET Group of Institutions).

AgriAlly helps smallholder farmers estimate irrigation needs, find nearby mapped water sources, and identify where to scout for crop stress. The interface supports Hindi and English, and the irrigation calculator accepts typed or spoken inputs.

For the **Amarnath Raja Humanitarian Technology Award 2026** nomination, see the [project summary for reviewers](docs/award-summary.md). It covers the humanitarian purpose, technical approach, United Nations Sustainable Development Goals, demonstrated results, and proposed field evaluation.

## 💡 Problem Statement
Small and mid-scale farmers often lack a unified, easy-to-read interface to monitor crop conditions, weather insights, and resource planning in one place.

## 🚀 Key Features (Prototype)
- **Centralized Farm Overview:** Clean visual dashboard designed for quick monitoring of field metrics and crop status.
- **Data-Driven Decision Support:** Structured layout for tracking soil, weather, and irrigation insights.
- **Responsive Web Interface:** Built as a lightweight, fast-loading frontend MVP (`index.html`).

## 🛠️ Tech Stack
- **Frontend:** HTML5, CSS3, JavaScript
- **Server:** Python standard library server for local hosting, the map proxy, and optional Bhashini speech.
- **Roadmap:** Field validation with smallholders and agricultural advisers, followed by evaluation of live weather and calibrated sensor inputs.


## Run locally

Run the included local server with Python 3. The server supports the map proxy and optional Bhashini audio:

```sh
python serve.py --port 8765
```

Then open `http://localhost:8765`. Use the same browser and address on subsequent visits to access your saved data. On Windows you can run `Start AgriAlly.cmd` to start the server on port 8765. If you already have records at port 8000, start with `python serve.py` and use the same address you used when creating those records.

## 60-second stage demo

| Time | What to show and say |
| --- | --- |
| 0–10 s | Open Overview and switch **App language** to **हिंदी**. “A farmer can use this dashboard in the language they read.” |
| 10–25 s | Open **Soil & Water** and tap **Speak field details**. Say “एक एकड़, दस मिलीमीटर, पचहत्तर प्रतिशत.” Point to **53,958 L**. If the microphone is unavailable, use the prefilled inputs and tap **Calculate water needed**. |
| 25–40 s | Tap **Find a water source**, then **Demo Location · Meerut**. “We can use device location, an approximate city from the internet connection, or a village search. This preset keeps the stage demo working offline.” Choose the sample borewell. |
| 40–52 s | Name the plan **Demo wheat field**, choose today, and save. Return to Overview. “The farm dashboard now shows how much water we need, the source, and when we plan to irrigate.” |
| 52–60 s | Tap **Listen to today’s plan**, then **Mark done**. The open and completed counts change. If a matching speech voice is unavailable, read the visible plan aloud. |

Use **Reset Demo Data** before rehearsal to restore the seeded entries. Calculations, saving, and both location presets work with Wi-Fi off. Live place/map lookup and IP location need internet. Hindi and regional playback need a matching device voice or Bhashini configuration. Browser microphone support varies.

## Marketplace

Open **Marketplace** and choose **Buy** or **Sell**. Enter a product, price and unit, then select **Save listing**. The listing appears under **Your saved listings** and stays there after a refresh. Listings are stored in the current browser. The example marketplace cards are sample data.

Select a listing to buy from a seller or sell to a buyer at the listed price. Use **Make offer** to propose a different unit price. Add a quantity and optional pickup or delivery terms, then check **Marketplace activity** for your local demo orders and offers.

## Crop Doctor

Choose a photo to automatically estimate its crop type. The image model downloads on first use and processes the photo in the browser. Supported crops are wheat, rice, tomato, maize, potato and mustard. Use **Listen to crop result** for the crop label. Use **Speak symptom** to fill the symptom selector on browsers with microphone speech recognition. Select Hindi in the header for Hindi symptom input. **Listen to guidance** reads a spoken summary in the selected playback language. If your browser blocks model downloads or microphone access for local files, use the local server described above.


### Regional speech with Bhashini

Select Hindi, Tamil, Telugu, or Bhojpuri in the header before using either Crop Doctor playback button. A matching browser or device voice can play the localized text when Bhashini is unavailable.

For Bhashini, obtain a ULCA user ID, API key, and pipeline ID for a pipeline with TTS. From this project directory, configure PowerShell and run the local server:

```powershell
$env:BHASHINI_USER_ID = 'your-user-id'
$env:BHASHINI_ULCA_API_KEY = 'your-api-key'
$env:BHASHINI_PIPELINE_ID = 'your-pipeline-id'
python serve.py
```

Open `http://127.0.0.1:8000`. Credentials stay on the local server. Only the text and language needed to synthesize speech are sent to Bhashini. Hindi, Tamil, and Telugu are routed to IIT Madras TTS. Bhojpuri uses IISc TTS. Switching from a file URL to localhost also changes the browser-storage origin.

[Bhashini API documentation](https://dibd-bhashini.gitbook.io/bhashini-apis)

## Interface language

Use **App language** in the header to switch the interface between English and Hindi. The selection is saved in the current browser. Use the adjacent playback language menu to choose a different voice language.

## Water Sources

Save a local water source with its type, locality, availability, contact and access notes. Filter by name, locality, type or availability, and use **Edit source** to update a saved record. The directory is stored in this browser.

Find mapped sources in **Water Sources → Find nearby water sources**. Choose a village/town result or use browser location. The public Photon and Overpass services require internet access and may limit requests. Search is on demand, and results are cached for the open page. Confirm access, quality and availability locally.

**Auto-detect location** tries the browser’s device location first. When the device cannot supply a position, the browser asks [IPWhois](https://ipwhois.io/documentation) for the approximate city. Distances for that result start at the city centre. The two demo presets use bundled sample sources. **Use in irrigation plan** carries a selected mapped or saved source into the calculator.

If the browser blocks direct map requests, run `python serve.py` and open `http://127.0.0.1:8000` for the local map proxy. Map search does not require Bhashini credentials. **Search in Google Maps** opens a separate map search using the typed place or Google Maps location.

## Drone Field Scan

Use **Crop Doctor → Aerial field photos** to check up to eight aerial photos on this device or try the built-in sample. Each photo is split into nine zones. Percentages estimate visible green pixels using an excess-green threshold. Amber cells are at least 15 percentage points below the median zone in the same photo. This is a scouting aid, and does not measure soil moisture, disease or field-wide coverage. Choose a playback language in the header and use **Listen to scan summary**. With no Bhashini connection, playback uses a matching device voice when available.

Crop Doctor suggests a visible symptom and guidance after photo upload. For supported tomato, potato and maize close-ups it can suggest a possible PlantVillage disease match when the two checks agree on the crop. Confirm in the field before treating. The first checks download model files.

For a drone export feed, open **Crop Doctor → Aerial field photos → Connect drone export folder** in a compatible desktop browser. Point it to the folder where the controller or its sync software deposits photos. While the tab is open, new exports trigger a scan of the latest eight photos. Alternatively, select exported photos manually.
