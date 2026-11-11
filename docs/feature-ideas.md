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
| 9 | True cost and EMI calculator | Add stamp duty, registration and loan EMI to the price | Confirmed Gujarat rates | Not started | | | | |
| 10 | Sales speed | "40 units booked in the last 6 months" | Filing history built up over time | Not started | | | | |
| 11 | Nearby and commute | Turn the Nearby card back on, and add drive time to the buyer's office | Commute times need Google, at extra cost | Not started | | | | |
| 12 | Notes and visit checklist | Private notes on saved projects, and questions to ask the builder on a site visit | None | Not started | | | | |

## Notes

- **Build 4 is the main blocker.** Only 385 of 17,723 projects had full details as of November 2026, and construction % on the project page depends on the same data.
- **Out of scope for now:** broker contact forms and paid listings, because they would weaken trust in the site as neutral research.
