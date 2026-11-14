# What a home in Gujarat really costs

Research notes behind the "Cost and EMI" card on project pages (`apps/web/src/components/properties/cost-card.tsx`, maths in `packages/api/src/rera/cost.ts`). Written to be reused for blog posts. Checked November 2026; check again before publishing, because rates change in state budgets.

## The short version

On top of the price, a buyer in Gujarat pays:

| Charge | Rate | Who pays less |
|---|---|---|
| Stamp duty | 4.9% residential (3.5% basic + 40% surcharge of 1.4%); 5% commercial | Nobody: same for women and men |
| Registration fee | 1% | Waived when every buyer on the deed is a woman |
| GST, under construction | 5%, or 1% for an affordable home | None on a ready home with its occupancy certificate |
| GST, commercial | 12% | |

Worked example (from housing.com): a ₹86.75 lakh flat.

- Stamp duty: 86,75,000 × 4.9% = ₹4,25,075
- Registration: 86,75,000 × 1% = ₹86,750 (₹0 if the buyers are only women)
- Total with a man on the deed: ₹91,86,825. Women only: ₹91,00,075.

## Stamp duty

- 3.5% basic duty plus a 40% surcharge on it (1.4%), so 4.9% on a residential sale deed.
- Charged on the agreement value or the jantri value (the government's ready reckoner rate), **whichever is higher**. A low agreement price does not lower the duty below jantri. Jantri rates were roughly doubled in April 2023, and a further revision has been proposed, so the duty on cheaper areas can be higher than 4.9% of the agreed price.
- No concession for women. Some listing sites claim 3.9% for women; the state guide and garvi.gujarat.gov.in do not support that.
- Pay by e-stamping (Stock Holding Corporation of India), franking at a bank or franking centre, or stamp paper. The state calculator is on https://garvi.gujarat.gov.in/.
- Late or unpaid duty: a penalty of 2% a month, up to 200% of the shortfall.
- Refunds of spoiled stamps: apply within six months of buying the stamp (Gujarat Stamp (Amendment) Act, 2025), minimum deduction ₹300.

Other deeds people ask about:

| Deed | Stamp duty |
|---|---|
| Mortgage deed | 0.25%, capped at ₹5,000 (cut from ₹25,000) |
| Residential lease under a year | ₹500 |
| Property inherited by a daughter | ₹200 (cut from 4.9%) |
| Affidavit | ₹50 |
| Transfers through housing-society allotment letters and share certificates done on or before 20 June 2025 | 80% of the unpaid duty waived (notification of 30 June 2025) |

## Registration fee

- 1% of the property value.
- Waived for a woman buying alone, and for two or more women buying together. Any man on the deed means the full 1%.
- Small extras: folio fee (about ₹10 a page), index fee (about ₹50 a copy) and the advocate's fee.
- Registration takes about a week: documents verified on days 2–3, receipt on days 4–5, the registered deed returned on days 6–7.
- Documents: title deed, buyer and seller identity and address proofs, power of attorney where used.
- Complaints: https://garvi.gujarat.gov.in/FrmFeedBack_New.aspx

## GST

- Under-construction home: 5% with no input tax credit.
- Affordable home: 1%. Affordable means a price up to ₹45 lakh **and** a carpet area up to 90 m² outside the six metros (Delhi NCR, Mumbai, Chennai, Kolkata, Hyderabad, Bengaluru). Ahmedabad, Surat, Vadodara and Rajkot count as non-metro, so the 90 m² limit applies there.
- Ready home with an occupancy certificate (OC) before the sale: no GST. Ask the builder for the OC; "ready" without one still attracts GST.
- Commercial units: 12%.
- The calculator applies 1% on price alone because GujRERA does not give a carpet area per price. A buyer above 90 m² pays 5% even under ₹45 lakh.

## Home loan

- Loan-to-value cap set by the RBI: up to 90% of the price for homes up to ₹30 lakh, 80% from ₹30 to ₹75 lakh, 75% above ₹75 lakh. So the down payment is at least 10%, 20% or 25%.
- Banks usually do not lend for stamp duty and registration, so those come out of the buyer's own savings with the down payment.
- EMI on a reducing balance: EMI = P × r × (1 + r)^n / ((1 + r)^n − 1), where P is the loan, r the monthly rate (annual % ÷ 1200) and n the number of months. Example: ₹13.6 lakh at 8.5% for 20 years is ₹11,802 a month, with ₹14.7 lakh paid as interest over the loan's life.
- Processing fee: banks charge about 0.5–1.5% of the loan, paid from the buyer's cash. The calculator defaults to 1%.
- Planning from the cash you have: own cash first pays stamp duty, registration, GST and the processing fee (no bank lends for these), and the rest goes towards the price. The amount to borrow is (price + charges − cash) ÷ (1 − fee rate). The home loan covers at most the RBI share of the agreement value; anything above that is a separate top-up or personal loan, usually 1–4% dearer and shorter (personal loans run up to about 7 years).
- A real case (November 2026): ₹35.51 lakh quoted, ₹25 lakh in the agreement and ₹10.51 lakh in cash. The buyer had ₹5 lakh, took a ₹22.5 lakh home loan (90% of ₹25 lakh) and an ₹8.3 lakh second loan, ₹30.8 lakh in all. The second loan was taken "for furniture" and used for the cash part. That breaks the loan's end-use terms as well as the cash rules, so the calculator shows the gap and its cost but never suggests a loan purpose to cover it.
- Over 20 years the interest can almost equal the price. That split (price, interest, government charges) is what the card's bar shows.

## Cash outside the agreement ("on-money")

Some builders ask for part of the price, commonly 20–50%, in cash that does not appear in the agreement or sale deed. The calculator has a "Part asked in cash" slider so buyers see the real money needed; it does not make the practice legal.

How it changes the numbers:

- Stamp duty, registration and GST are worked out on the agreement value only (but stamp duty never goes below the jantri value).
- The bank lends only against the agreement value, so the loan shrinks and the whole cash part comes from savings, on top of the down payment.
- Example: ₹17 lakh total with 30% in cash means ₹5.1 lakh cash, an ₹11.9 lakh agreement, stamp duty of ₹58,310 instead of ₹83,300, and a loan of ₹9.52 lakh instead of ₹13.6 lakh.

The risks, all on the buyer:

- The cash is not in the sale deed, so RERA or a court cannot order it refunded if the project stalls or is cancelled.
- Income Tax Act section 269SS bars taking ₹20,000 or more in cash as an advance for a property; section 271D fines the receiver an amount equal to the cash. The buyer may have to explain the source of the cash (section 69 treats unexplained investment as income).
- Section 56(2)(x): if the stamp duty (jantri) value is more than 10% above the agreement value, the difference is taxed as the buyer's income.
- On resale, the lower recorded cost means a larger capital gain and more tax.

Blog angle: "The cash part: what it saves you on stamp duty, and what it can cost you."

## Not in the calculator, but buyers pay

- Parking, club membership and preferential location charges, often quoted outside the "basic" price.
- Maintenance deposit (commonly one to two years in advance) and society formation charges.
- Legal and advocate fees, loan processing fees (often 0.25–1% of the loan), and insurance.
- Utility connection charges (electricity meter, water, gas).

## Blog ideas from this

- "₹50 lakh flat in Ahmedabad: the real cost on day one" (down payment + 4.9% + 1% + GST).
- "Register in your wife's or mother's name and save 1%: how the Gujarat waiver works."
- "Jantri vs agreement value: why your stamp duty can be more than 4.9%."
- "Under construction or ready to move: the 5% GST difference."
- "Your EMI over 20 years: how much is interest?"

## Sources

- housing.com, "Gujarat stamp duty and registration charges" (2025 guide, read November 2026): https://housing.com/news/gujarat-stamp-duty-and-registration-charges
- Gujarat Stamps and Registration Department, GARVI portal: https://garvi.gujarat.gov.in/
- E-stamping vendors: https://stampsregistration.gujarat.gov.in/e-stamping
- RBI loan-to-value limits for housing loans (master circular on housing finance).
- GST rates on residential property: CBIC notification 03/2019 – Central Tax (Rate), in force since 1 April 2019.
