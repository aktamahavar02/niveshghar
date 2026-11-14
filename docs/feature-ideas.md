# Buyer features plan

Features for people looking for a property, in build order.

**Status:** Not started, In progress, Blocked, Done

| # | Build | What it does | Depends on | Status | Owner | Started | Finished | PR |
|---|---|---|---|---|---|---|---|---|
| 1 | Clean junk prices | Treat implausible prices, like ₹1, as missing | None | In progress | | 2026-11-06 | | |
| 2 | Budget, size and possession filters | Find matches such as "under ₹60L, 1,000+ sq ft, ready by 2027", on the home list and the map | 1 | In progress | | 2026-11-06 | | |
| 3 | Compare projects | Show up to 3 saved projects side by side: price, ₹/sq ft, possession, construction, booked, filings | None | In progress | | 2026-11-06 | | |
| 4 | Bulk detail fetch | Run `pnpm fetch:gujrera:detail` for active projects, after checking GujRERA's terms and rate limits | None | Not started | | | | |
| 5 | Builder track record | One page per promoter: all projects, how many ran late, extended or overdue on filings | 4 | Not started | | | | |
| 6 | Project health checks | Plain checks with source links: filings up to date, on schedule, deadline not extended, data fresh | 4 | In progress | | 2026-11-10 | | |
| 7 | Alerts on saved projects | Email on a new filing, an extended deadline or near sell-out | Repeat data fetches, email sending | Not started | | | | |
| 8 | Area price comparison | "₹5,200/sq ft, about 12% above nearby projects", labelled as an estimate | 1 | Not started | | | | |
| 9 | True cost and EMI calculator | Add stamp duty, registration, GST and loan EMI to the price on the project page; rates in `docs/gujarat-buying-costs.md` | Confirmed Gujarat rates | In progress | | 2026-11-14 | | |
| 10 | Sales speed | "40 units booked in the last 6 months" | Filing history built up over time | Not started | | | | |
| 11 | Nearby and commute | Turn the Nearby card back on, and add drive time to the buyer's office | Commute times need Google, at extra cost | In progress | | 2026-11-14 | | |
| 12 | Notes and visit checklist | Private notes on saved projects, and questions to ask the builder on a site visit | None | Not started | | | | |
| 13 | Metro and BRTS on the map | A "Metro & BRTS" toggle: Google's transit layer on the Google map, plus lines being built and BRTS from OpenStreetMap (`pnpm fetch:transit`) | None | In progress | | 2026-11-14 | | |
| 14 | Project names on the map | Names under pins from zoom 16, so buyers need not hover or click | None | In progress | | 2026-11-14 | | |
| 15 | What's near a project | Around a selected project, mark the nearest school, hospital, temple or Jain derasar, metro or BRTS stop and mall, with distances | 11 | In progress | | 2026-11-14 | | |
| 16 | Things to watch nearby | A map layer of industrial estates (GIDC), rubbish dumps (such as Pirana) and high-tension power lines | OpenStreetMap download | In progress | | 2026-11-14 | | |
| 17 | Reported waterlogging | Dated points from AMC, VMC and SMC statements and news, each with its source; Vadodara and Ahmedabad first | Manual collection and geocoding | Not started | | | | |
| 18 | Taluka and ward borders | Taluka borders and names as a map layer (`pnpm fetch:talukas`); AMC, SMC and VMC wards after the 2025 delimitation maps are digitised | None for talukas | In progress | | 2026-11-14 | | |
| 19 | TP scheme borders and status | Sanctioned or draft TP scheme around a project, from the state TP WebGIS | Written permission from TPVD | Blocked | | | | |
| 20 | Colour markers by risk | Colour map markers by health check, delay (built vs time used) or % booked, with a possession-year filter | 6 | Not started | | | | |

## Notes

- **Build 4 is the main blocker.** Only 385 of 17,723 projects had full details as of November 2026, and construction % on the project page depends on the same data.
- **What Gujarat buyers check in an area** (from builder and listing-site guides plus local knowledge, not a survey; November 2026): school, hospital, temple or derasar, metro/BRTS/AMTS, access to SG Highway or SP Ring Road, flood history, water supply (Narmada line or borewell), TP scheme status, and nuisances such as industry, dumps and power lines. Builds 13 to 19 cover these on the map.
- **Map data sources and licences** (checked November 2026):
  - Transit: OpenStreetMap (ODbL); keep the "© OpenStreetMap contributors" credit.
  - Talukas: geoBoundaries IND ADM3 (ODbL, 2018, misses newer talukas such as the 2020 split of Ahmedabad City); keep the "geoBoundaries" credit.
  - AMC wards: datameet (CC BY-SA, 2016, out of date after the 2025 delimitation).
  - TP schemes: state TP WebGIS at `tpvd.openprp.in`; reuse needs permission by email to `info-tpvd@gujarat.gov.in`. Meanwhile, AMC publishes TP sheets as vector PDFs that can be traced by hand.
  - Flood: no open flood map for Gujarat. Do not use Bhuvan or NRSC maps: their terms forbid redistribution. Sentinel-1 satellite images are free and could give flood extents later.
- **Out of scope for now:** broker contact forms and paid listings, because they would weaken trust in the site as neutral research.
