# Demo scenarios

The demo assumes submissions arrive from the broker portal or by email, already extracted into a case, and that products and their rater come from Product Studio. No real data flows anywhere. Demo "today" is **Dec 8, 2026**. You act as **Elena Rostova** (Associate Underwriter, premium limit $100,000, TIV guardrail $5M).

The case data lives in [src/demoCases.ts](src/demoCases.ts). Each case is one scenario.

| # | Case | Insured | Source | Starts at | What it shows |
|---|---|---|---|---|---|
| S1 | UW-2849 | ABC Trucking LLC | Broker portal | Intake | Clean new business, intake to bind within authority |
| S2 | UW-2852 | Brightwater Dental Partners | Email | Intake | Incomplete email submission: no coverage requested |
| S3 | UW-2841 | Harbor Point Construction | Broker portal | Triage | Renewal with data conflicts (NAICS, undisclosed claim) |
| S4 | UW-2838 | Meridian Foods Group | Email | Triage | Producer licence expired (eligibility warning) |
| S5 | UW-2819 | Pine & Peak Hospitality | Broker portal | Triage | Sanctions partial match, compliance block, Admin review |
| S6 | UW-2766 | Summit Ridge Properties | Email | Workbench | TIV $14.8M above Elena's $5M guardrail, referral |
| S7 | UW-2833 | Ironwood Precision Manufacturing | Broker portal | Pricing | Premium $171,000 above Elena's limit, premium referral |
| S8 | UW-2826 | Northwind Logistics LLC | Broker portal | Quote | Negotiated quote, pre-bind condition, then bind |
| S9 | UW-2812 | Cedar Valley Medical Plaza | Email | Bound | End state: bound, post-bind condition still open |
| S10 | UW-2857 | Redline Freight Carriers Inc. | Broker portal | Intake | Web review estimates 4 claims: decline, broker email, or override |

The Decline Center also has three declined cases (UW-2804, UW-2798, UW-2791) for showing a referral to a partner carrier.

## Walkthroughs

**S1 · ABC Trucking: the happy path**
1. Open UW-2849. Intake shows *Ready to accept*: all fields read from the portal's ACORD XML at high confidence, 5 of 5 required documents, clearance clear, in appetite.
2. Click *Accept submission*. The web review runs on its own: 1 estimated claim, low risk (satisfactory FMCSA rating, 4.6 customer rating, one roadside brake violation). *Continue to market placement*.
3. Market placement. *Business Auto & Motor Truck Cargo* is recommended. Confirm it.
4. Triage: everything is mapped. Enter the **Binding authorization** answer now or before bind (it's the only open Pre-Bind requirement).
5. Workbench: clean loss history (1 claim, $9,400), CSA with no alerts, all rules pass.
6. Pricing: hit the rating engine ($34,866, within authority). Quote. Bind and show the B · P · A handoff.

**S2 · Brightwater Dental: incomplete intake**
1. Intake shows *Action needed* with four blockers: no coverage, 2 of 3 documents (ACORD 126 and loss runs missing), 3 low-confidence fields read from the email, and a clearance conflict.
2. *Clearance* tab: Marsh (Claire Bennett) submitted the same insured 17 days ago and it's still open, so this is a broker-of-record conflict.
3. *Request info from broker*: the message is pre-filled with every open item. Send it; a follow-up task is created and the status becomes *Awaiting broker*.
4. Simulate the broker's reply. On the *Documents* tab, *Mark received* for ACORD 126 (General liability $1M is extracted automatically) and for loss runs.
5. *Extracted data* tab, "Only fields to confirm": confirm or correct the effective date, locations and years in business.
6. *Clearance*: record the BOR letter. *Accept submission* is now enabled.

**S3 · Harbor Point: data conflicts**
1. The queue flags *2 data conflicts*. Due today.
2. Triage requirement mapping shows NAICS (236220 vs 236210) and prior losses (broker: 2 claims, $118,400; verified: 3 claims, $142,000) as *Conflicting*. Moving to Workbench is blocked.
3. Generate broker questions, or resolve each conflict with a source. Workbench then shows claim CLM-HP-2506 tagged *Not on broker loss run* (verified loss ratio 32% vs 27% stated).

**S4 · Meridian Foods: licence warning**
1. Triage eligibility shows the Aon producer licence expired Oct 31, 2026 (WARNING, not a block).
2. Open task TSK-103 asks for the renewed licence. Continue or hold, at the underwriter's discretion.

**S5 · Pine & Peak: compliance block**
1. Triage shows an 84% name match against "Peak Holdings Group". The case can't advance.
2. Switch to Admin, open *Blocked cases*, and review and unblock, or decline the case so it appears in the Decline Center.

**S6 · Summit Ridge: guardrail referral**
1. Workbench rules show TIV $14,800,000 against Elena's $5,000,000 guardrail.
2. Escalate to Marcus Vance and show the referral trail. Roof age 11 and the 2024 hail claim support the decision.

**S7 · Ironwood: premium referral**
1. Pricing: add a quote condition if you want, then hit the rating engine. Premium $171,000 exceeds Elena's $100,000 limit.
2. Use *Escalate Premium Authority*. Ownership moves to Marcus Vance ($250,000 limit).

**S8 · Northwind: negotiate and bind**
1. The quote thread shows v1 ($318,400), the broker's deductible request, and v2 ($303,773).
2. Bind is blocked until the Pre-Bind condition (telematics warranty) is verified. Complete task TSK-105 in Task Management.
3. Bind. The Post-Bind loss control survey stays scheduled.

**S9 · Cedar Valley: bound**
Show the bound state, the completed handoff, the guardrail referral from Elena to Marcus, and the open post-bind roof inspection (TSK-108).

## Resetting

All state is in memory. Refresh the page to restore every scenario.

**S10 · Redline Freight: web review declines**
1. Open UW-2857 and accept intake. The web review runs automatically against FMCSA, court records, news and shipper forums.
2. It estimates **4 claims, high risk**: conditional FMCSA rating, a rear-end collision on I-35W, a wrongful death suit in Tarrant County, and unpaid shipper cargo claims. *Continue* is disabled.
3. *Decline & notify broker* opens a drafted email to Grant Whitaker (Lone Star Risk Advisors) listing what drove the decision. Send it: the case moves to the Decline Center as "Web review · Declined - Claims Risk".
4. Alternative: *Override* needs a reason (for example, corrective-action plan received). The override is recorded on the case and *Continue* unlocks.
5. *Re-scan re-runs the review; an override is kept only if the estimate is unchanged.

**Web review in the new workspace (UW-2861 Red River, UW-2862 Gulf Coast)**
Accept the submission on Intake. The *Web review* step opens next and scans on its own. Red River: 1 estimated claim, low risk. Gulf Coast: 2 estimated claims, moderate risk. *Continue to markets* unlocks the later steps.
