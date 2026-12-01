# AgriAlly for the Amarnath Raja Humanitarian Technology Award 2026

AgriAlly is a working web prototype developed for INNOTECH'26 at KIET Group of Institutions. It helps smallholder farmers plan irrigation and scout crop problems in Hindi or English. Farmers can estimate how much water they need, explore nearby water sources, and save the next irrigation task from the same dashboard.

## How the technology works

| Feature | Inputs and method | Farmer-facing output |
| --- | --- | --- |
| Irrigation calculator | Enter or speak field area, planned water depth, and application efficiency. The calculator converts area to square metres, multiplies by depth in millimetres, and divides by efficiency. | An estimated volume in litres and a plan that can be dated, saved, and marked complete. |
| Water-source discovery | Browser location tries first, with an approximate IP-based city as a fallback. Farmers can also search by village. Photon resolves place names, and Overpass queries OpenStreetMap features within 5 km. | A list of mapped sources sorted by distance. Farmers can attach a source to a plan and verify access and availability locally. |
| Crop Doctor | Browser image models suggest crop or symptom information from photographs. Supported tomato, potato, and maize close-ups can also return possible disease matches. | A scouting prompt and practical checks to discuss with an agricultural adviser. |
| Aerial scouting | An aerial photo is split into nine zones. An excess-green calculation highlights zones where visible green cover is at least 15 percentage points below the photo's median zone. | An interactive grid showing areas to inspect on foot. |
| Farm dashboard | The dashboard reads saved plans, checklists, crop observations, and farm records from browser storage. | A view of upcoming irrigation, saved water sources, completed plans, and recent observations. |

## What reviewers can reproduce

1. Run `python serve.py --port 8765` and open `http://localhost:8765`. On Windows, the repository also includes a launcher.
2. In **Soil & Water**, use **1 acre**, **10 mm**, and **75% efficiency**. The calculator estimates **53,958 L** for one irrigation.
3. Open **Water Sources**, choose **Demo Location · Meerut**, and attach the sample borewell. Save a plan and confirm that Overview shows its volume, source, and date. The Meerut and Muradnagar presets work without an internet connection and display sample locations.
4. In **Crop Doctor → Aerial field photos**, select **Try sample scan**. The bundled image displays a nine-zone grid with one flagged zone. Select a zone to see its visible green cover.

The figures above are prototype checks. Farm-level water savings, yield changes, and disease-detection accuracy have yet to be measured. Aerial results describe visible green cover, which can vary with lighting, shadows, weeds, and bare soil.

## Humanitarian goals and impact evaluation

- **SDG 2, Zero Hunger, target 2.4.** Irrigation planning and earlier field scouting support more resilient production practices. [United Nations Goal 2](https://sdgs.un.org/goals/goal2)
- **SDG 6, Clean Water and Sanitation, target 6.4.** The calculator makes planned water demand explicit and provides a starting point for comparing water use across irrigation events. [United Nations Goal 6](https://sdgs.un.org/goals/goal6)

For a pilot, follow comparable plots for one crop cycle. Record water applied per hectare, water per kilogram harvested, time to complete an irrigation plan, and the share of farmers who can finish without help. Account for crop, soil, plot size, and rainfall. Have an agricultural adviser review a sample of Crop Doctor results and report agreement, sample size, and variation.

## Scalability and costs

The core workflow runs on an existing phone or computer and uses browser storage. Client-side calculations and image processing reduce the amount of server work per user. A broader rollout would require local checks on map coverage, language and speech availability, and field guidance. Hosting, maintenance, support, and provider usage would determine the actual cost per farmer. Regional speech through Bhashini requires service configuration. The core irrigation calculation and seeded demo do not require service credentials.
