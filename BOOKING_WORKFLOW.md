# The Band Booth - Booking Workflow Specification

> Rebuild reference for the booking flow currently provided by **AllBooked by Skedda**.
>
> - **Captured:** 7 December 2026 (Australia/Melbourne)
> - **Production booking board:** <https://thebandbooth.allbooked.com/booking>
> - **Legacy URL:** <https://thebandbooth.skedda.com/booking> (301 redirect)
> - **Marketing site:** <https://www.thebandbooth.com.au>
> - **Scope:** public booking journey, operating rules, pricing, data model, and a practical rebuild blueprint.

---

## 1. Executive summary

The Wix marketing site does **not** contain the booking engine. Every booking call-to-action hands the visitor to AllBooked (the current Skedda product name). The real workflow is:

1. Visitor opens the AllBooked booking board.
2. Visitor chooses a date and clicks a free room/time cell.
3. The whole 6.5-hour session is selected and a sticky summary bar appears.
4. Visitor clicks **Book**, enters an email address, and is logged in or registered.
5. Visitor completes the booking form, including backline-hire checkboxes and optional stage lighting.
6. Visitor pays the full amount upfront through Stripe.
7. Booking is confirmed on screen and by email.
8. Booking becomes locked 48 hours before the start time; after that the holder must contact the venue.

Key operating facts:

| Item | Value |
|---|---|
| Rooms | 5 (Purple, Aqua, Pink, Blue, Green) |
| Sessions | 10:00-16:30 and 17:00-23:30, every day |
| Session length | 390 minutes (6.5 hours) |
| Time granularity | 30 minutes |
| Weekday day session | AUD $70 for any room |
| Other sessions | $80 Aqua/Pink/Blue, $75 Purple, $85 Green |
| Booking window | Up to 28 days ahead, minimum 1 hour notice |
| Payment | Full amount upfront, Stripe Connect, AUD |
| Lock-in | 48 hours, strict |
| Online add-on | Stage Lighting, Green Room only, $15 |
| Backline hire | Selected on the booking form, paid separately to the venue |
| Approval | None observed; booking is instant after payment |

The rebuild needs six customer-facing stages (availability, identity, details/extras, payment, confirmation, manage booking) plus an admin calendar and a rules/pricing engine.

---

## 2. Source of truth and method

### 2.1 Sources used

| Source | What it established |
|---|---|
| `https://www.thebandbooth.com.au` and its pages | Brand copy, room marketing, published prices, published cancellation policy, contact details, the four-step booking message |
| `https://thebandbooth.skedda.com/booking` | Legacy URL and 301 redirect behaviour |
| `https://thebandbooth.allbooked.com/booking` | Live booking UI, views, room descriptions, slot selection, "New booking" modal |
| `https://thebandbooth.allbooked.com/webs` | Full venue configuration: spaces, hours, pricing rules, booking window, lock-in, custom fields, add-ons, payment mode, feature flags |
| `https://thebandbooth.allbooked.com/bookingslists?start=...&end=...` | Public booking/availability data shape and occupancy pattern |
| AllBooked's own "How to book" guide | Standard screens after slot selection: details, extras, payment if required, "Confirm your booking", confirmation screen and email |
| Headless Chrome captures | Actual rendered day view, selection bar, email modal, room-info modals, Stripe assets |

### 2.2 Evidence labels

- **Observed** - seen directly in the live UI or returned by the live API.
- **Configured** - taken from the venue configuration payload; behaviour follows AllBooked's rule engine.
- **Inferred** - standard AllBooked behaviour or a logical consequence of the configuration, but not executed end-to-end.
- **Proposed** - recommended for the rebuild; not a claim about the current system.

### 2.3 Deliberate limitation

No account was registered and no payment was submitted. The flow was stopped at the **New booking -> Email -> Next** modal. Screens after that point are documented from the platform's standard flow and the venue configuration, and are marked **Inferred**. This avoided creating production data or charging a card.

---

## 3. System architecture and URLs

### 3.1 Redirect chain

```text
https://www.thebandbooth.com.au
        |
        |  "Book now" / "Book a session" links
        v
https://thebandbooth.skedda.com/booking
        |
        |  HTTP 301
        v
https://thebandbooth.allbooked.com/booking
        |
        +--> GET /webs                  (venue configuration)
        +--> GET /bookingslists?...     (public availability data)
        +--> Stripe Connect / Payment Element
        +--> Confirmation email
```

### 3.2 Hosts and responsibilities

| Host | Role |
|---|---|
| `www.thebandbooth.com.au` | Wix marketing site. No booking data. |
| `thebandbooth.skedda.com` | Legacy booking hostname. Permanent redirect only. |
| `thebandbooth.allbooked.com` | Live booking SPA and JSON endpoints. |
| `cdn.allbooked.com` | Application assets. |
| `staticcontent.skedda.com` | Room images. |
| `js.stripe.com`, `connect-js.stripe.com` | Payment UI and Stripe Connect. |

### 3.3 Tenant and locale

| Setting | Value |
|---|---|
| AllBooked venue ID | `102132` |
| Subdomain | `thebandbooth` |
| Time zone | `Australia/Melbourne` (UTC+10 / UTC+11 with DST) |
| Culture | `en-AU` |
| Currency | `AUD` |
| Country | `AU` |
| First day of week | Monday (`1`) |
| Brand colour | `#2A9AEE` |
| PWA name | The Band Booth |

---

## 4. Actors, accounts, and visibility

### 4.1 Actors

| Actor | Capabilities |
|---|---|
| **Visitor** | Sees a limited booking board. Can inspect availability and room info, select a free slot, and start a booking. Cannot see private booking details. |
| **Registered user / booking holder** | Creates and manages their own bookings. Identified by email. Contact number is mandatory. |
| **Venue admin / owner** | Manages bookings, users, spaces, pricing, hours, custom fields, add-ons, rules, and settings. Can see admin-only notes. |
| **System** | Calculates availability and price, creates holds, processes payment, sends notifications, and enforces lock-in. |

### 4.2 Account model

- The booking starts with **email first**, not a login form.
- Existing email: the user authenticates and continues.
- New email: the user registers while completing the booking.
- `userContactNumberRequired: true` - a contact number is mandatory for the holder.
- `bookingTitleRequired: false` - booking title is optional.
- `organisationRequired: false` - organisation is optional.
- The standalone **Register** button does not open a normal sign-up form. It opens a help modal explaining that registration happens by creating a booking from the availability board. **Observed.**

### 4.3 Visitor visibility

The footer shows **Visitor mode (limited visibility)**. Visitors can see that a space is busy or free, but not the holder, title, notes, or payment information. The public `/bookingslists` payload confirms this: bookings are returned with `title: null`, `price: 0`, `paymentStatus: 0`, `venueuser: null`, and empty `customFields`. **Observed.**

---

## 5. Booking views and navigation

### 5.1 Header and footer

Header:

- **Bookings** (brand/home)
- **Log in**
- **Register**
- **Info**

Footer/legal:

- Visitor mode (limited visibility)
- Contact
- Terms
- Privacy policy

The live venue has no `termsUrl` configured; the footer links to platform-level terms and privacy.

### 5.2 Views

| View | Purpose |
|---|---|
| **Day** | Default. Time-of-day grid, one column per selected space. |
| **Month** | Month calendar of availability. |
| **Grid** | Compact space-by-time matrix. |
| **List** | Chronological list of availability/bookings. |

There is **no map view** and no interactive floor plan (`mapsStructure.maps: []`, `interactiveFloorPlansMax: 0`). **Observed.**

### 5.3 Day view anatomy

```text
+----------------------------------------------------------------------------------+
| Bookings                         Log in   Register   Info                        |
+----------------------------------------------------------------------------------+
| Day   Month   Grid   List                          TUESDAY, 8 DECEMBER 2026      |
| Filters                                                                          |
| Spaces: [Purple] [Aqua] [Pink] [Blue] [Green]                                    |
+----------------------------------------------------------------------------------+
| 10:00 AM | Purple | Aqua | Pink | Blue | Green                                   |
| 10:30 AM |        |      |      |      |                                         |
| 11:00 AM |        |      |      |      |                                         |
|   ...                                                                             |
| 11:30 PM |        |      |      |      |                                         |
+----------------------------------------------------------------------------------+
| [Selected] Tue, 8 Dec | 10:00 am-4:30 pm | Pink Room | $70.00      [Book] [Cancel] |
+----------------------------------------------------------------------------------+
```

- The grid starts at **10:00 AM** and ends at **11:30 PM** in the rendered board.
- The selectable windows are 10:00-16:30 and 17:00-23:30.
- The gap 16:30-17:00 is displayed but is not a bookable session.
- Each space is a column; each row is a 30-minute increment.
- A free cell is clickable. A booked/blocked cell is not.
- Room names are clickable and open a room-info modal.

### 5.4 Room-info modal

Clicking a room name shows:

- Room name and dimensions
- Colour tag(s)
- Description/equipment
- Image
- **Close**

The five room descriptions are reproduced in section 7.2. **Observed.**

---

## 6. End-to-end booking flow

### 6.1 Flow overview

```text
[Marketing site]
      |
      v
[Booking board: Day view]
      |
      | click free room/time cell
      v
[Session selected + sticky summary bar]
      |
      | click Book
      v
[New booking: email address]
      |
      +--> existing email --> authenticate ----------------------+
      |                                                         |
      +--> new email ------> register + verify ------------------+
                                                                |
                                                                v
[Booking details: holder, contact, title, custom fields, add-ons]
      |
      | Confirm your booking
      v
[Payment: Stripe, full amount upfront]
      |
      | payment succeeds
      v
[Booking confirmed + email]
      |
      v
[Manage booking: self-service until 48h before start]
      |
      v
[Locked: contact venue for changes]
```

### 6.2 Step 1 - Check availability

**Observed.**

1. User arrives at `/booking`.
2. The board defaults to the Day view and a date.
3. User navigates by date and can switch to Month, Grid, or List.
4. User can filter which spaces are shown.
5. Availability is shown without exposing private booking details.
6. The user can open room info to check size and equipment.

Wix marketing describes this as **"1. Check Availability"**.

### 6.3 Step 2 - Choose your time

**Observed.**

1. User clicks a free time cell in a room column.
2. The system selects the **entire 6.5-hour session**, not just the clicked 30 minutes.
3. A sticky summary bar appears at the top:

   ```text
   Tue, 8 Dec | 10:00 am-4:30 pm | Pink Room (3) 7m ... | $70.00     [Book] [Cancel]
   ```

4. The price is calculated immediately and shown before identity is known.
5. **Cancel** clears the selection.
6. **Book** opens the identity modal.

Example observed: Tuesday 8 December 2026, Pink Room, 10:00-16:30, **$70.00**.

Wix marketing describes this as **"2. Choose Your Time"**.

### 6.4 Step 3 - Identity and registration

**Observed up to the email modal; the rest is inferred from the standard AllBooked flow.**

Clicking **Book** opens a modal titled **New booking** with the copy:

> To start, please enter your email address.
> You'll be the holder of this new booking.

Fields/actions:

- **Email** (required)
- **Next**

After **Next**:

- If the email belongs to an existing user, the user authenticates and continues to the booking form.
- If the email is new, the user creates an account. Expect name, password, and contact number, followed by email verification if required by the platform.
- The email address becomes the booking holder.

The **Register** button in the header opens a help modal, not a registration form. Registration is designed to happen inside the booking journey. **Observed.**

### 6.5 Step 4 - Booking details and extras

**Inferred from the venue configuration and AllBooked's standard flow.**

The booking form is prefilled with the selected space/date/time and email. It should contain:

| Field | Required | Notes |
|---|---|---|
| Email | Yes | Booking holder; prefilled from the identity step |
| Contact number | Yes | Venue-level requirement |
| First/last name | Expected | Held on the user account |
| Booking title | No | `bookingTitleRequired: false` |
| Organisation | No | `organisationRequired: false` |
| Backline-hire checkboxes | No | Five options; see section 7.6 |
| Notes | No | Admin-only field; customer may not see it |
| Stage lighting add-on | No | Green Room only; $15; maximum quantity 1 |
| Terms/acceptance | Expected | Platform terms |
| Price summary | Read-only | Room session + online add-ons |

Primary action: **Confirm your booking**.

There is **no approval step**. `bookingRequestRules.rules: []`, and `hasBookingApprovals: false`.

Wix marketing describes this as **"3. Add Your Extras"**.

### 6.6 Step 5 - Payment

**Configured; payment screen not executed.**

| Setting | Value |
|---|---|
| Payment approach | `1` = **Upfront** |
| Provider | Stripe Connect |
| Stripe account | `acct_1R4K6VQ4B0ijBC5O` |
| Mode | Live (`mode: 2`) |
| Currency | AUD |
| Methods | Card, Apple Pay, Google Pay (Stripe Payment Element / Payment Request) |
| Amount | Full booking amount, charged in the final booking step |
| Deposit | None |
| Pay later | Not enabled |
| Online charges | Room session + active add-ons |
| Offline charges | Backline hire (selected on the form, paid separately) |

The payment step creates a Stripe PaymentIntent. The booking is only confirmed after payment succeeds. A failed payment should leave the slot available or held temporarily, not confirmed.

Wix marketing describes this as **"4. Pay and Lock it in"**.

### 6.7 Step 6 - Confirmation

**Inferred from AllBooked's standard flow.**

After successful payment:

1. A confirmation screen shows the booking reference, room, date, time, holder, extras, and amount paid.
2. A confirmation email is sent to the holder.
3. The booking appears on the public board as unavailable.
4. The booking is immediately subject to the 48-hour lock-in rule.

`postBookingCustomInfo` and `bookingEndCustomInfo` are both `null`, so there is no extra venue-authored post-booking message.

### 6.8 Step 7 - Manage, change, or cancel

**Inferred from configuration and published policy.**

- The holder can open the booking from their account or the link in the confirmation email.
- Before the 48-hour lock-in cutoff, the holder can use self-service change/cancel according to the venue's policy.
- At 48 hours before the start, the booking locks (`lockInHours: 48`, `lockInType: 3` = Strict).
- After lock-in, the holder cannot self-service cancel or move the booking; they must contact the venue.
- Published policy (marketing site, not system config) adds refund rules and a courtesy move; see section 15.

---

## 7. Venue configuration

### 7.1 Venue profile

| Field | Value |
|---|---|
| Name | The Band Booth |
| Address | 36 Hutton Street, Dandenong VIC 3175 |
| Phone | 0489 289 109 (`+61489289109`) |
| Email | thebandboothcreative@gmail.com |
| Website | <https://www.thebandbooth.com.au> |
| Time zone | Australia/Melbourne |
| Currency | AUD |
| Booking URL | <https://thebandbooth.allbooked.com/booking> |
| Pre-booking message | Backline hire instructions and prices; see section 7.6 |
| Post-booking message | None |
| Booking end message | None |

### 7.2 Rooms

All IDs are AllBooked space IDs.

| # | Room | ID | Size | Standard rate (non-weekday-day) | Notes |
|---|---|---|---|---|---|
| 1 | Purple Room | `309188` | 5.5 m x 6 m | $75 | 12-channel mixing desk; backline available for hire |
| 2 | Aqua Room | `309186` | 7 m x 5.5 m | $80 | Standard equipment |
| 3 | Pink Room | `309184` | 7 m x 6.5 m | $80 | Standard equipment |
| 4 | Blue Room | `309185` | 7 m x 6.5 m | $80 | Standard equipment |
| 5 | Green Room | `309187` | 8 m x 5.5 m including stage | $85 | Only room eligible for the $15 stage-lighting add-on |

**Common equipment (all rooms):**

- Mixing desk (Purple: 12-channel)
- PA speakers
- 5 microphones
- 5 microphone stands
- 5 XLR/mic leads
- 2 music stands
- 3 instrument cables

**Room descriptions (verbatim from the configuration):**

- **Purple Room:** "Room size 5.5m x 6m. Room equipped with 12 Channel Mixing Desk, PA Speakers, 5 x Microphones, 5x Mic stands and 5x Mic leads, 2 x Music Stand. Room will also have 3 instrument cables. If you require extras please let us know. Drum Kit, Guitar and Bass Amps, Electric Keyboard available for Hire. Room booking is 6.5 hour blocks. AM and PM sessions available."
- **Aqua Room:** "Room size 7m x 5.5m. Room equipped with Mixing Desk, PA Speakers, 5 Microphones, 5 Mic stands and 5 Mic leads, 2 Music Stands. Room will also have 3 instrument cables. If you require extras please let us know. Room booking is 6.5 hour blocks. AM and PM sessions available."
- **Pink Room:** "Room size 7m x 6.5m. Room equipped with Mixing Desk, PA Speakers, 5 Microphones, 5 Mic stands and 5 Mic leads, 2 Music Stands. Room will also have 3 instrument cables. If you require extras please let us know. Room booking is 6.5 hour blocks. AM and PM sessions available."
- **Blue Room:** "Room size 7m x 6.5m. Room equipped with Mixing Desk, PA Speakers, 5 Microphones, 5 Mic stands and 5 Mic leads, 2 Music Stands. Room will also have 3 instrument cables. If you require extras please let us know. Room booking is 6.5 hour blocks. AM and PM sessions available."
- **Green Room:** "Room is 8m x 5.5m including Stage. Room equipped with Mixing Desk, PA Speakers, 5 Microphones, 5 Mic stands and 5 Mic leads, 2 Music Stands. Room will also have 3 instrument cables. Stage Lighting available at extra cost - Please use the Add On section to add lights to your booking. Room booking is 6.5 hour blocks. AM and PM sessions available."

Room tags are presentation-only: Purple, Aqua, Pink, Blue, Green, plus **Pre** (applied to Purple, Aqua, Pink, and Blue). They can be used as filters.

### 7.3 Hours and sessions

| Item | Value |
|---|---|
| Displayed day | 10:00-24:00 (`600`-`1440` minutes) |
| Bookable window 1 | 10:00-16:30 (`600`-`990`), all days |
| Bookable window 2 | 17:00-23:30 (`1020`-`1410`), all days |
| Gap | 16:30-17:00 is not bookable |
| Days | All seven (`daysBitmask: 127`) |
| Granularity | 30 minutes |
| Maximum booking duration | 390 minutes |
| Session blocks | AM 10:00-16:30; PM 17:00-23:30 |

The live UI presents these as two fixed daily blocks. The underlying engine supports 30-minute start/end selection within the bookable windows, but the board defaults to the full session when a cell is clicked. **Observed + configured.**

### 7.4 Pricing

Prices are stored in minor units (cents): `7000` = $70.00.

| Scenario | Time | Purple | Aqua | Pink | Blue | Green |
|---|---|---|---|---|---|---|
| Monday-Friday day | 10:00-16:30 | $70 | $70 | $70 | $70 | $70 |
| Weekday night | 17:00-23:30 | $75 | $80 | $80 | $80 | $85 |
| Weekend day | 10:00-16:30 | $75 | $80 | $80 | $80 | $85 |
| Weekend night | 17:00-23:30 | $75 | $80 | $80 | $80 | $85 |

Important: pricing is **flat per booking/session**, not per hour. The `pricingPeriodMinutes` value is `0`, so the rule is a fixed price, not a per-30-minute rate.

Configured rules, in order:

| # | Days | Time | Spaces | Price | Conditions |
|---|---|---|---|---|---|
| 1 | Mon-Fri (`62`) | 10:00-16:30 | All | $70 | Booking duration 60-390 minutes |
| 2 | All (`127`) | 00:00-24:00 | Aqua, Pink, Blue | $80 | Booking duration 60-390 minutes |
| 3 | All (`127`) | 00:00-24:00 | Purple | $75 | Booking duration 60-390 minutes |
| 4 | All (`127`) | 00:00-24:00 | Green | $85 | Booking duration 60-390 minutes |
| 5 | All (`127`) | 00:00-24:00 | Stage Lighting add-on | $15 | Add-on duration condition |

Because rule 1 is weekday daytime only, weekend daytime falls through to rules 2-4. This matches the matrix above and the existing marketing copy ("Weekday day sessions are $70").

### 7.5 Add-ons

| Add-on | ID | Price | Max quantity | Eligible space | Status |
|---|---|---|---|---|---|
| Stage Lighting - Green Room | `1607576` | $15 | 1 per booking | Green Room `309187` | Active |
| Drum Kit (shells, stands) | `1565455` | - | 1 | - | Archived (`isArchived: true`) |

Rules:

- Only one add-on type is active; the plan limit is `addOnsMax: 1`.
- Stage lighting is linked only to Green Room via `addOnSpaceLinkRules`.
- Stage lighting is charged online with the booking.
- The archived drum-kit add-on is not bookable and must not appear in the rebuild.

### 7.6 Backline hire (custom fields, paid separately)

Backline is **not** an AllBooked add-on and is **not** charged by Stripe. It is captured with optional checkboxes on the booking form, and the venue collects payment separately.

Pre-booking message shown to customers:

> Please tick the box if you need Drum kit, Cymbal or Amp hire.
> $40 - Full Kit
> $25 - Drums (no cymbals) or Amps or Electric Piano
> $15 - Cymbals
> Payment will be seperate to rehearsal bookings.

Active custom fields:

| Field ID | Type | Label | Required | Charged online? |
|---|---|---|---|---|
| `cfFullDrumKit` | Checkbox (`6`) | Full Drum Kit ($40) - Includes all hardware and cymbals | No | No |
| `cfAddDrumKitHire` | Checkbox (`6`) | Drums Only ($25) - Includes shells and hardware incl Hi-hat stand, kick drum pedal and drum throne | No | No |
| `cfGuitarAmp` | Checkbox (`6`) | Guitar Amp ($25) | No | No |
| `cfBassAmp` | Checkbox (`6`) | Bass Amp ($25) | No | No |
| `cfElectricPiano` | Checkbox (`6`) | Electric Piano ($25) | No | No |
| `notes` | Text (`2`) | Notes | No | No; **admin-only** |

Configuration details:

- All five backline fields and `notes` apply to all five rooms.
- `cfAddCymbalHire` is listed in `deletedFieldIds`, but the pre-booking text still advertises **$15 cymbals**. This is a content inconsistency to resolve in the rebuild.
- `notes` has placeholder "Any further information (visible only to booking administrators)".
- Full kit and drums-only are mutually exclusive in practice; the existing frontend already enforces that. The live system does not express mutual exclusion in config, so the rebuild should enforce it.
- Backline totals are quoted separately from the online total: full kit $40, drums only $25, guitar amp $25, bass amp $25, electric piano $25.

### 7.7 Booking rules

| Rule | Configured value | Meaning |
|---|---|---|
| Booking window, maximum | `value: 28`, `predicate: 1` | Cannot book more than 28 days ahead |
| Booking window, minimum | `value: 1`, `predicate: 2` | Must book at least 1 hour before start |
| Days | `127` | Applies every day |
| Time granularity | 30 minutes | Start/end on :00 or :30 |
| Maximum duration | 390 minutes | Deny rules reject longer than 6.5 hours |
| Bookable windows | 10:00-16:30 and 17:00-23:30 | No 16:30-17:00 slot |
| Lock-in | 48 hours, type 3 | Strict lock-in |
| Approvals | None | Instant booking |
| Recurrence | No venue rule | Single bookings only in the observed UI |
| Buffers | None | No cleaning/setup buffer |
| Quotas | None | No per-user booking cap |
| Booking requests | None | No request/approve workflow |

`lockInType: 3` is the strict variant: at 48 hours before the start, the booking can no longer be changed or cancelled by the holder from the booking board. The venue retains admin control.

### 7.8 Payment configuration

| Setting | Value |
|---|---|
| `paymentApproach` | `1` = Upfront |
| `defaultPaymentStatus` | `1` |
| Stripe Connect account | `acct_1R4K6VQ4B0ijBC5O` |
| Live mode | `mode: 2` |
| Stripe publishable key | `pk_live_51Q4mXVLBG6Pm31IvbF9oyry7jCnO46POgSNnyyNnNPZrNWlYd9JXSkDx8SJdmSS31lrNpTEnKCOJLbYUQGMpGmPl005YCAOy7W` |
| Payment methods | Card, Apple Pay, Google Pay |
| Online payment enabled | Yes (`onlinePayments: true`) |
| Discounts | None active |
| Credit packages | None |
| Memberships | None |
| Services | None |
| Invoicing | Available at platform level but not part of the public flow |

The `paymentApproach` enum was verified against the platform's payment model: `0` = book now/pay later, `1` = upfront, `2` = auto book now/pay later. The Band Booth uses `1`.

### 7.9 Other enabled/disabled features

| Feature | Status |
|---|---|
| Add-ons | Enabled, max 1 |
| Custom fields | Enabled, max 6 |
| Pricing rules | Enabled |
| Booking windows | Enabled |
| Online payments | Enabled |
| White-label branding | Enabled |
| Space images | Enabled |
| Booking approvals | Disabled |
| Booking requests | Disabled |
| Check-in | Disabled |
| Visitor management | Disabled |
| Memberships | Disabled |
| Discount codes | None active |
| Credit packages | Disabled |
| Services | Disabled |
| Quotas | Disabled |
| Buffers | Disabled |
| Notification rules | None configured |
| Webhooks | None |
| Public API key | None |
| Maps / floor plans | Disabled |
| Recurring bookings | Not exposed in the observed UI |
| Attendance/occupancy tracking | Disabled |
| Seam integration | Available but not connected |

The venue has a 120-day booking-data retention setting and a 30-day occupancy-retention setting, but neither changes the customer workflow.

### 7.10 Published change and cancellation policy

This is the policy published on the marketing site at capture time. It is **not** encoded in the booking-engine configuration, so it must be implemented deliberately in the rebuild.

- Changes made **48 hours or more** before the booking can be rebooked or refunded in full, less a **$2 administration fee**.
- **No refund** is available inside **24 hours** of the booking.
- **One courtesy move** is allowed inside 24 hours, subject to availability.
- Held bookings expire after **3 months**.

The live system separately enforces a **strict 48-hour lock-in**. The rebuild should present one clear rule set that combines both:

| Time before start | Customer action | Refund/change outcome |
|---|---|---|
| 48 hours or more | Self-service change or cancel | Rebook, or refund less the $2 admin fee |
| 24-48 hours | No self-service change; contact venue | Venue discretion; strict lock-in applies |
| Under 24 hours | No self-service change; contact venue | No refund; one courtesy move may be offered |
| No-show / expired hold | Admin follow-up | Per venue policy |

If the venue wants to keep the strict lock-in, the safest customer-facing wording is: "Changes and cancellations are available until 48 hours before your session. Inside 48 hours, please call us." Refund handling can then follow the published policy.

---

## 8. Price calculation and examples

### 8.1 Formula

```text
online_total =
    session_price(room, day_of_week, start_time)
  + sum(active_add_on_price * quantity)

offline_backline_total =
    sum(selected_custom_field_price)

grand_total_cost_to_customer =
    online_total + offline_backline_total
```

The booking board and Stripe only show `online_total`. The backline amount is communicated in the pre-booking message and collected separately.

### 8.2 Examples

| Scenario | Room | Session | Online room | Online add-on | Online total | Backline (offline) |
|---|---|---|---|---|---|---|
| Tuesday day | Pink | 10:00-16:30 | $70 | - | **$70** | - |
| Tuesday day | Green | 10:00-16:30 | $70 | Lighting $15 | **$85** | - |
| Tuesday night | Pink | 17:00-23:30 | $80 | - | **$80** | - |
| Tuesday night | Purple | 17:00-23:30 | $75 | - | **$75** | - |
| Saturday day | Aqua | 10:00-16:30 | $80 | - | **$80** | - |
| Sunday day | Purple | 10:00-16:30 | $75 | - | **$75** | - |
| Saturday night | Green | 17:00-23:30 | $85 | Lighting $15 | **$100** | - |
| Tuesday day | Blue | 10:00-16:30 | $70 | - | **$70** | Full kit $40 -> $110 total |
| Tuesday day | Blue | 10:00-16:30 | $70 | - | **$70** | Guitar amp $25 -> $95 total |

### 8.3 Display rules

- Show `AUD` and `$` consistently.
- Show the room price immediately after slot selection, before login.
- Show add-ons and the online total on the details step.
- On the payment step, show the exact Stripe charge.
- On the confirmation, show amount paid and any backline hire selected, clearly marked as "payable separately".
- Never silently add backline to the card charge.

---

## 9. Availability and conflict logic

### 9.1 Slot generation

For a requested date in Australia/Melbourne:

1. Start with the venue's bookable windows:
   - 10:00-16:30
   - 17:00-23:30
2. Generate 30-minute cells.
3. Remove cells outside the booking window:
   - earlier than now + 1 hour
   - later than now + 28 days
4. Remove cells occupied by confirmed bookings, active holds, or admin blocks.
5. If a cell belongs to a fixed session, select the full session block on click.
6. A session is available only if every cell in the full block is free.

### 9.2 Overlap rules

- Two confirmed bookings cannot overlap in the same space.
- A hold must also reserve the space for its lifetime.
- The 16:30-17:00 gap is not a bookable bridge.
- Bookings cannot cross midnight; the latest bookable end is 23:30.
- A booking cannot span the 16:30-17:00 gap.
- Admin blocks and private events must make a slot unavailable without revealing private details.

### 9.3 Concurrency

The rebuild must prevent two users paying for the same slot:

1. Create a short-lived hold when the user selects a slot (for example 10 minutes).
2. Use a database transaction or per-space advisory lock when confirming.
3. Re-check overlap immediately before creating the PaymentIntent and again in the Stripe webhook.
4. If the slot has gone, release the payment and show a clear "that time was just taken" message.

### 9.4 Admin exceptions

The live data contains one 30-minute booking (Blue Room, 2027-01-09 16:30-17:00) that falls in the configured gap. Treat this as an **admin override**, not customer-facing behaviour. The rebuild should keep admin overrides possible but hide them from the normal booking grid rules.

---

## 10. Data model

### 10.1 Core entities

```text
Venue 1---* Space
Venue 1---* AddOn
Venue 1---* CustomField
Venue 1---* PricingRule
Venue 1---* AvailabilityRule
Venue 1---* BookingWindow
Space *---* AddOn            (eligibility)
Space *---* SpaceTag
User 1---* Booking
Booking *---* Space          (usually one)
Booking *---* AddOn
Booking 1---* BookingCustomValue
Booking 1---1 Payment
Booking 1---* Hold           (while pending)
```

### 10.2 Booking fields

| Field | Type | Notes |
|---|---|---|
| `id` | UUID / bigint | Public booking reference |
| `venue_id` | FK | `102132` equivalent |
| `holder_user_id` | FK | Email identifies the holder |
| `space_id` | FK | Room |
| `start_at` | timestamptz | Store UTC; display Melbourne |
| `end_at` | timestamptz | Store UTC; display Melbourne |
| `status` | enum | `held`, `pending_payment`, `confirmed`, `cancelled`, `completed`, `expired`, `refunded` |
| `title` | text null | Optional |
| `organisation` | text null | Optional |
| `contact_number` | text | Required |
| `price_cents` | integer | Online total |
| `currency` | char(3) | `AUD` |
| `payment_status` | enum | `unpaid`, `requires_payment`, `paid`, `refunded`, `failed` |
| `stripe_payment_intent_id` | text null | |
| `locked_at` | timestamptz | Computed as `start_at - 48h` |
| `created_at` | timestamptz | |
| `cancelled_at` | timestamptz null | |
| `notes` | text null | Admin-only |
| `source` | enum | `web`, `admin`, `import` |

### 10.3 Suggested SQL schema

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE venues (
  id                bigint PRIMARY KEY,
  name              text NOT NULL,
  timezone          text NOT NULL DEFAULT 'Australia/Melbourne',
  currency          char(3) NOT NULL DEFAULT 'AUD',
  contact_email     text NOT NULL,
  contact_phone     text NOT NULL,
  address           text NOT NULL,
  lock_in_hours     integer NOT NULL DEFAULT 48,
  max_advance_days  integer NOT NULL DEFAULT 28,
  min_notice_hours  integer NOT NULL DEFAULT 1,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE spaces (
  id          bigint PRIMARY KEY,
  venue_id    bigint NOT NULL REFERENCES venues(id),
  name        text NOT NULL,
  description text,
  width_m     numeric(5,2),
  depth_m     numeric(5,2),
  color       text,
  sort_order  integer NOT NULL DEFAULT 0,
  active      boolean NOT NULL DEFAULT true
);

CREATE TABLE space_tags (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venue_id bigint NOT NULL REFERENCES venues(id),
  name     text NOT NULL
);

CREATE TABLE space_tag_links (
  space_id bigint REFERENCES spaces(id) ON DELETE CASCADE,
  tag_id   bigint REFERENCES space_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (space_id, tag_id)
);

CREATE TABLE pricing_rules (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venue_id            bigint NOT NULL REFERENCES venues(id),
  space_id            bigint REFERENCES spaces(id),
  days_bitmask        integer NOT NULL DEFAULT 127,
  start_minute        integer NOT NULL,
  end_minute          integer NOT NULL,
  price_cents         integer NOT NULL,
  min_duration_min    integer,
  max_duration_min    integer,
  priority            integer NOT NULL DEFAULT 0,
  active              boolean NOT NULL DEFAULT true
);

CREATE TABLE add_ons (
  id            bigint PRIMARY KEY,
  venue_id      bigint NOT NULL REFERENCES venues(id),
  name          text NOT NULL,
  price_cents   integer NOT NULL,
  max_quantity  integer NOT NULL DEFAULT 1,
  archived      boolean NOT NULL DEFAULT false
);

CREATE TABLE add_on_space_links (
  add_on_id bigint REFERENCES add_ons(id) ON DELETE CASCADE,
  space_id  bigint REFERENCES spaces(id) ON DELETE CASCADE,
  PRIMARY KEY (add_on_id, space_id)
);

CREATE TABLE custom_fields (
  id          text PRIMARY KEY,
  venue_id    bigint NOT NULL REFERENCES venues(id),
  type        smallint NOT NULL,
  label       text NOT NULL,
  help        text,
  admin_only  boolean NOT NULL DEFAULT false,
  deleted     boolean NOT NULL DEFAULT false,
  sort_order  integer NOT NULL DEFAULT 0
);

CREATE TABLE users (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venue_id       bigint NOT NULL REFERENCES venues(id),
  email          citext NOT NULL UNIQUE,
  password_hash  text,
  name           text,
  contact_number text NOT NULL,
  email_verified boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE bookings (
  id                       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venue_id                 bigint NOT NULL REFERENCES venues(id),
  space_id                 bigint NOT NULL REFERENCES spaces(id),
  holder_user_id           bigint NOT NULL REFERENCES users(id),
  start_at                 timestamptz NOT NULL,
  end_at                   timestamptz NOT NULL,
  status                   text NOT NULL DEFAULT 'pending_payment',
  title                    text,
  organisation             text,
  contact_number           text NOT NULL,
  price_cents              integer NOT NULL,
  currency                 char(3) NOT NULL DEFAULT 'AUD',
  payment_status           text NOT NULL DEFAULT 'unpaid',
  stripe_payment_intent_id text,
  notes                    text,
  locked_at                timestamptz GENERATED ALWAYS AS (start_at - interval '48 hours') STORED,
  created_at               timestamptz NOT NULL DEFAULT now(),
  cancelled_at             timestamptz,
  CHECK (end_at > start_at),
  CONSTRAINT no_space_overlap EXCLUDE USING gist (
    space_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
  ) WHERE (status IN ('confirmed', 'pending_payment'))
);

CREATE TABLE booking_add_ons (
  booking_id bigint REFERENCES bookings(id) ON DELETE CASCADE,
  add_on_id  bigint REFERENCES add_ons(id),
  quantity   integer NOT NULL DEFAULT 1,
  price_cents integer NOT NULL,
  PRIMARY KEY (booking_id, add_on_id)
);

CREATE TABLE booking_custom_values (
  booking_id bigint REFERENCES bookings(id) ON DELETE CASCADE,
  field_id   text REFERENCES custom_fields(id),
  value      text,
  PRIMARY KEY (booking_id, field_id)
);

CREATE TABLE payments (
  id                       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id               bigint NOT NULL REFERENCES bookings(id),
  stripe_payment_intent_id text UNIQUE,
  amount_cents             integer NOT NULL,
  currency                 char(3) NOT NULL DEFAULT 'AUD',
  status                   text NOT NULL,
  raw_event                jsonb,
  created_at               timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE holds (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id   bigint NOT NULL REFERENCES spaces(id),
  start_at   timestamptz NOT NULL,
  end_at     timestamptz NOT NULL,
  session_id text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
```

For a production system, exclude expired holds from the conflict check and run a scheduled cleanup, or model holds in the same exclusion-constrained table with a `status` value.

### 10.4 Pricing rule precedence

Use one of these explicit strategies and test it:

- **Most specific wins:** weekday/day rule beats the all-week/space rule.
- **First match wins:** rules ordered by priority, highest first.
- **Cheapest wins:** customer-friendly, but not necessarily the venue's intent.

The observed $70 weekday result is consistent with "most specific wins" or "first match wins" with the weekday rule first. Document the chosen strategy in code and admin UI.

---

## 11. API surface

### 11.1 Observed public endpoints

These are AllBooked platform endpoints, not proposed rebuild endpoints.

#### `GET /webs`

Returns the entire public venue configuration:

- `venue[]`: profile, time zone, currency, payment approach, lock-in, custom fields, pricing rules, hours, booking window, feature limits.
- `assets[]`: spaces, descriptions, images, add-on configuration.
- `venueusertags[]`: admin/user tags.
- `web`: host, CDN, Stripe keys, integration IDs.

Notes:

- The response is large.
- Direct external requests may require the browser's security cookie/session context. It was captured successfully through a browser page.
- It includes public/publishable Stripe keys, not secret keys.

#### `GET /bookingslists?start=YYYY-MM-DDTHH%3Amm%3Ass&end=YYYY-MM-DDTHH%3Amm%3Ass`

Example:

```http
GET https://thebandbooth.allbooked.com/bookingslists?end=2027-02-14T23%3A59%3A59.999&start=2026-12-08T00%3A00%3A00
```

Response shape:

```json
{
  "bookings": [
    {
      "id": "125427920",
      "start": "2026-12-08T17:00:00",
      "end": "2026-12-08T23:30:00",
      "title": null,
      "price": 0,
      "paymentStatus": 0,
      "spaces": ["309185"],
      "addOns": [],
      "customFields": [],
      "venueuser": null,
      "type": 1,
      "createdDate": "2026-11-25T20:15:26Z"
    }
  ],
  "venueusers": null,
  "visits": [],
  "bookingslist": {
    "bookings": ["125427920"],
    "start": "2026-12-08T00:00:00",
    "end": "2027-02-14T23:59:59.999",
    "idx": {
      "2026-12-08": [125427920]
    }
  }
}
```

Visitor-mode redaction is visible in the payload: `title: null`, `price: 0`, `paymentStatus: 0`, `venueuser: null`, `customFields: []`. Do not treat `price: 0` as the real booking price.

#### `GET /progressivewebapp/manifest?v=...`

Returns the PWA manifest: name, theme colour `#2A9AEE`, start URL `/booking`, icons.

### 11.2 Proposed rebuild API

Use a conventional REST or tRPC API. All times are ISO 8601 with offset or UTC; all prices are integer cents.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/venue` | Public venue profile, policies, payment mode |
| `GET` | `/api/spaces` | Rooms, descriptions, tags, equipment |
| `GET` | `/api/availability?from=&to=` | Free/busy blocks per space |
| `POST` | `/api/holds` | Reserve a selected session for 10 minutes |
| `DELETE` | `/api/holds/:id` | Release a hold |
| `POST` | `/api/auth/email` | Start email-first identity |
| `POST` | `/api/auth/login` | Existing user login |
| `POST` | `/api/auth/register` | New user registration |
| `POST` | `/api/auth/verify` | Email verification |
| `POST` | `/api/bookings` | Create a pending booking from a hold |
| `POST` | `/api/bookings/:id/checkout` | Create Stripe PaymentIntent |
| `POST` | `/api/webhooks/stripe` | Confirm payment and finalise booking |
| `GET` | `/api/bookings/:id` | Booking detail for holder/admin |
| `PATCH` | `/api/bookings/:id` | Change details before lock-in |
| `POST` | `/api/bookings/:id/cancel` | Cancel before lock-in |
| `GET` | `/api/me/bookings` | Holder's bookings |
| `GET` | `/api/admin/bookings` | Admin calendar/list |
| `POST` | `/api/admin/blocks` | Admin block/override |

Example availability response:

```json
{
  "date": "2026-12-08",
  "timezone": "Australia/Melbourne",
  "spaces": [
    {
      "id": "309184",
      "name": "Pink Room (3) 7m x 6.5m",
      "sessions": [
        {
          "start": "2026-12-08T10:00:00+11:00",
          "end": "2026-12-08T16:30:00+11:00",
          "available": true,
          "priceCents": 7000
        },
        {
          "start": "2026-12-08T17:00:00+11:00",
          "end": "2026-12-08T23:30:00+11:00",
          "available": false,
          "priceCents": 8000
        }
      ]
    }
  ]
}
```

Example create-booking request:

```json
{
  "holdId": "b4c1c0de-3f6f-4e1a-9e0e-3b2a1c5d7e90",
  "spaceId": "309184",
  "start": "2026-12-08T10:00:00+11:00",
  "end": "2026-12-08T16:30:00+11:00",
  "contactNumber": "0412 345 678",
  "title": null,
  "organisation": null,
  "addOns": [],
  "customFields": {
    "cfFullDrumKit": false,
    "cfAddDrumKitHire": false,
    "cfGuitarAmp": false,
    "cfBassAmp": false,
    "cfElectricPiano": false,
    "notes": ""
  }
}
```

### 11.3 Stripe flow

1. Client requests checkout for a pending booking.
2. Server re-checks slot availability and hold validity.
3. Server creates a PaymentIntent for `price_cents` in `aud`, with metadata `booking_id`.
4. Client mounts Stripe Payment Element / Express Checkout.
5. Stripe confirms payment.
6. Webhook `payment_intent.succeeded` verifies amount, currency, and metadata; marks booking `confirmed`, `paid`, and releases the hold.
7. Webhook `payment_intent.payment_failed` marks payment failed and keeps/releases the hold according to policy.
8. Webhook handling must be idempotent.

Use Stripe Connect with the venue as the connected account, matching the current platform model.

---

## 12. Rebuild blueprint - frontend

### 12.1 Screen map

| Route | Screen | Key elements |
|---|---|---|
| `/book` | Availability board | Date nav, Day/Month/Grid/List toggle, space filters, room columns, sticky selection bar |
| `/book/:spaceId?date=` | Deep link to a room/date | Preselects room and date |
| `/book/details` | Booking details | Holder summary, contact number, title, organisation, backline checkboxes, lighting add-on, notes, price |
| `/book/pay` | Payment | Order summary, Stripe Payment Element, pay button |
| `/book/confirmation/:id` | Confirmation | Reference, room, date/time, extras, amount paid, next steps |
| `/account/bookings` | My bookings | Upcoming/past, view, change/cancel before lock-in |
| `/account/bookings/:id` | Booking detail | Status, lock-in countdown, cancel/change, contact venue |
| `/admin/calendar` | Admin calendar | Day/week/month, create/block/edit, user lookup |
| `/admin/settings` | Admin settings | Rooms, hours, pricing, add-ons, custom fields, booking window, lock-in |

### 12.2 Availability board requirements

- Default to Day view.
- Show the date in Melbourne local time.
- Use a 30-minute row height.
- Show exactly two bookable windows per day, with the 16:30-17:00 gap visually distinct.
- Show room names, dimensions, colour tags, and an info button.
- Show a free/busy state without exposing private details.
- Clicking any free cell selects the full session.
- Sticky bar shows: date, time range, room, price, **Book**, **Cancel**.
- Price updates if the user changes room/date/session before booking.
- Disable past, less-than-1-hour, and more-than-28-day cells.
- Mobile: switch to a list/agenda layout rather than a wide grid.
- Accessibility: real buttons, focus management, `aria-live` for the selection bar, keyboard date navigation, visible focus rings.

### 12.3 Details step requirements

- Show the selected session and price at the top.
- Require contact number; validate Australian formats but accept international.
- Optional title and organisation.
- Backline checkboxes with clear "paid separately" messaging.
- Full kit and drums only mutually exclusive.
- Optional customer note only if the venue wants one. The current `notes` field is admin-only, so it may not appear on the customer form at all; if exposed, label it "visible only to venue staff".
- Stage lighting checkbox only when the room is Green; automatically unchecked and disabled otherwise.
- Show online total and a separate "backline hire payable separately" total.
- Explain the 48-hour lock-in and cancellation policy next to the submit button.
- Submit label: **Confirm your booking** (or **Continue to payment** if payment is a separate screen).
- Preserve entered values if the user goes back to availability.

### 12.4 Payment step requirements

- Show room, date/time, add-ons, and amount.
- State that the card is charged the full amount now.
- Show that backline hire is not included.
- Use Stripe Payment Element with Apple Pay/Google Pay when available.
- Handle 3-D Secure.
- Disable the pay button during processing.
- On failure, show a recoverable error and keep the hold alive for a short period.
- On success, redirect to the confirmation page; never rely only on the client redirect.

### 12.5 Confirmation requirements

- Show booking reference, room, date/time, holder email, online amount paid, and backline selected.
- State the lock-in date/time explicitly.
- Link to manage booking.
- State how to contact the venue: 0489 289 109, thebandboothcreative@gmail.com.
- Mention the confirmation email.
- Offer "Add to calendar" only if the rebuild implements an ICS endpoint.

### 12.6 Manage-booking requirements

- Look up by logged-in account or emailed secure link.
- Show status: confirmed, locked, cancelled, completed.
- Before lock-in: allow change/cancel subject to policy.
- At/after lock-in: hide self-service actions and show "Contact the venue".
- Show refund/credit status if applicable.
- Never allow a holder to move a booking into an occupied slot.

### 12.7 Design and copy

Preserve the existing brand voice:

- "Check Availability"
- "Choose Your Time"
- "Add Your Extras"
- "Pay and Lock it in"

But update the copy to match live behaviour:

- Day session starts at **10:00**, not 10:30.
- The board is powered by the venue's own system, not a separate Skedda board, after the rebuild.
- State upfront that payment is taken now.
- State that stage lighting is the only online add-on.
- State that backline hire is paid separately.

---

## 13. Rebuild blueprint - backend

### 13.1 Services

| Service | Responsibility |
|---|---|
| **Availability** | Generate sessions, apply booking windows, remove conflicts and blocks, enforce the 16:30-17:00 gap |
| **Pricing** | Evaluate pricing rules in priority order, apply add-ons, return integer cents |
| **Holds** | Create and expire temporary reservations |
| **Bookings** | Create, update, cancel, lock, complete; enforce ownership |
| **Payments** | Stripe Connect PaymentIntents, webhooks, refunds, receipts |
| **Identity** | Email-first login/registration, verification, sessions |
| **Notifications** | Confirmation, change, cancellation, reminder emails |
| **Admin** | Calendar, blocks, overrides, user lookup, settings |
| **Audit** | Record every price, hold, payment, and booking change |

### 13.2 Booking creation sequence

```text
1. Client selects session.
2. POST /api/holds
   - validate window, notice, duration, room, session
   - check conflicts with confirmed bookings and active holds
   - insert hold with expires_at = now + 10 min
   - return hold id + quoted price
3. Client enters email.
4. Authenticate or register.
5. Client submits details.
6. POST /api/bookings
   - validate hold is active and belongs to this user/session
   - recompute price server-side
   - validate add-on eligibility and quantities
   - validate custom fields
   - create booking status = pending_payment
7. POST /api/bookings/:id/checkout
   - re-check conflicts
   - create Stripe PaymentIntent
   - return client secret
8. Client confirms payment with Stripe.
9. Stripe webhook payment_intent.succeeded
   - verify signature, amount, currency, booking id
   - mark booking confirmed/paid
   - delete hold
   - send confirmation email
10. Booking appears as unavailable on the board.
```

### 13.3 Price calculation pseudocode

```ts
function quote({ space, start, end, addOns }) {
  const durationMin = differenceInMinutes(end, start);
  const dayBit = 1 << new Date(start).getDay(); // Sun=1, Mon=2, ...
  const startMin = minutesSinceMidnight(start);
  const endMin = minutesSinceMidnight(end);

  const candidates = pricingRules
    .filter(rule => rule.active)
    .filter(rule => !rule.spaceId || rule.spaceId === space.id)
    .filter(rule => (rule.daysBitmask & dayBit) !== 0)
    .filter(rule => rule.startMinute <= startMin && endMin <= rule.endMinute)
    .filter(rule => !rule.minDuration || durationMin >= rule.minDuration)
    .filter(rule => !rule.maxDuration || durationMin <= rule.maxDuration)
    .sort((a, b) => b.priority - a.priority);

  if (!candidates.length) throw new Error("NO_PRICE_RULE");
  const base = candidates[0].priceCents;

  const addOnTotal = addOns.reduce((sum, item) => {
    assert(item.addOn.spaceIds.includes(space.id));
    assert(item.quantity <= item.addOn.maxQuantity);
    return sum + item.addOn.priceCents * item.quantity;
  }, 0);

  return { base, addOnTotal, total: base + addOnTotal, currency: "AUD" };
}
```

### 13.4 Lock-in enforcement

```ts
function canSelfService(booking, now) {
  if (booking.status !== "confirmed") return false;
  return now < subHours(booking.startAt, 48);
}
```

- Server-side check on every PATCH/cancel.
- UI hides actions inside 48 hours.
- Admin can override with an audit reason.
- If a booking is made less than 48 hours ahead, it is effectively locked immediately. Show this on the payment/confirmation screen.

### 13.5 Notifications

At minimum:

- Booking confirmation (with reference, time, room, amount, lock-in date, contact details, backline reminder).
- Payment receipt (Stripe can send this).
- Change confirmation.
- Cancellation confirmation.
- Reminder 24 hours before start (optional but recommended).
- Admin notification for new booking.

The current venue has no custom notification rules configured, so the platform defaults apply.

### 13.6 Security and privacy

- Never expose holder details, notes, or payment data on the public board.
- Return only free/busy status to visitors.
- Authorise booking access by holder ID or signed link.
- Validate all prices server-side; never trust client totals.
- Verify Stripe webhook signatures.
- Rate-limit auth and booking endpoints.
- Store audit logs for admin overrides and refunds.
- Use HTTPS-only cookies and CSRF protection.

---

## 14. State machine and edge cases

### 14.1 Booking state machine

```text
                 +-----------+
                 |  expired  |<---- hold timeout
                 +-----------+
                       ^
                       |
[slot_selected] -> [held] -> [pending_payment] -> [confirmed] -> [completed]
                       |             |                  |
                       |             |                  +--> [cancelled] (before lock-in)
                       |             +--> [payment_failed] --> retry or expire
                       +--> [cancelled]
```

### 14.2 Edge cases to handle

| Case | Expected behaviour |
|---|---|
| Two users select the same slot | One hold wins; the other gets "just taken" before payment |
| Payment succeeds after hold expiry | Re-check availability; if gone, refund automatically and notify |
| Payment fails | Keep booking pending briefly, allow retry, then release |
| User closes browser during payment | Hold expires; booking remains pending until cleaned up; no confirmation |
| Booking exactly 28 days ahead | Allowed if within the date boundary in Melbourne time |
| Booking exactly 1 hour ahead | Allowed at the boundary; define inclusive/exclusive and test |
| DST transition | Store UTC, compute Melbourne local windows correctly |
| 16:30-17:00 | Not bookable; no cross-gap booking |
| Stage lighting on non-Green room | Reject server-side; hide in UI |
| More than one lighting add-on | Reject; max quantity 1 |
| Full kit + drums only | Reject or normalise to full kit |
| Backline selected | Do not add to Stripe amount; show offline total |
| Cymbal hire | Field is deleted; either restore it properly or remove the copy |
| Booking under 48 hours ahead | Confirm as locked immediately; no self-service changes |
| Holder wants to change after lock-in | Show contact venue; admin can override |
| Admin block overlaps a pending payment | Refund/reassign with clear communication |
| Public board shows a private booking | Return only busy/free, never details |
| Currency rounding | Integer cents only; no floating point |
| Time zone display | Always show "Melbourne local time" near the board and emails |
| Email already registered | Send to login, not duplicate account |
| Email unverified | Complete verification before confirming payment, or hold booking |
| Duplicate submit / double click | Idempotency key on booking and checkout |
| Refund requested | Apply published policy; record reason and amount |

---

## 15. Discrepancies between website copy and live system

These must be resolved before or during the rebuild. The live system is the source of truth for capacity, price, and rules; the marketing copy is the source of truth for brand voice and customer policy unless the venue says otherwise.

| # | Topic | Marketing/current site | Live system | Recommended rebuild |
|---|---|---|---|---|
| 1 | Day session start | Current planner says 10:30am-4:30pm | 10:00am-4:30pm | Use **10:00am-4:30pm** everywhere |
| 2 | Sunday/public holiday hours | Wix copy suggests 10am-10pm | Same two windows every day: 10:00-16:30 and 17:00-23:30; no holiday rule | Use the live daily windows unless the venue confirms holiday overrides |
| 3 | Register | Header button implies self-service sign-up | Opens a help modal; registration happens through a booking | Either keep email-first registration or add a real register route |
| 4 | Platform name | Site says "Skedda" | Redirects to **AllBooked by Skedda** | Call it "our booking system" or "AllBooked" if naming is needed |
| 5 | Cymbal hire | Pre-booking text says $15 cymbals | `cfAddCymbalHire` is deleted; no active cymbal field | Restore a $15 cymbal checkbox or remove the sentence |
| 6 | Backline charging | Copy implies extras are part of the booking | Backline is checkboxes only; payment is separate | Keep separate, and label it clearly |
| 7 | Stage lighting | Listed as an extra | Active $15 add-on, Green Room only, charged online | Keep as online add-on with room gating |
| 8 | Payment timing | "Pay and Lock it in" | Upfront payment in the final booking step | Say "Pay now to confirm" |
| 9 | Lock-in vs cancellation | Published policy talks about 48h changes and a 24h courtesy move | Strict 48h lock-in in the system | Publish one policy and make the booking form link to it |
| 10 | Refund admin fee | $2 admin fee mentioned in marketing policy | No fee configured in the booking engine | Implement the fee explicitly in refund logic or remove it from copy |
| 11 | Prices | Weekday day $70; weekend/night vary | Matches the matrix in section 7.4 | Use the live matrix |
| 12 | Booking link | "Book now" leaves the site | AllBooked board | Replace with the native rebuild flow |
| 13 | 16:30-17:00 | Not discussed | Not bookable, except one apparent admin booking | Keep non-bookable for customers; allow admin override |
| 14 | Public prices | Board shows a quoted price before login | Public API redacts actual booking prices | Fine: quote prices, hide other people's booking values |
| 15 | Room dimensions | Some marketing pages show width/depth in a different order | Config descriptions are authoritative | Normalise labels to "width x depth" and display consistently |

The current `client` implementation is a **planner**, not a booking engine. It collects room/date/session/extras, estimates a price, saves the plan locally, and sends the user to Skedda. The rebuild needs to replace that hand-off with the real availability, identity, payment, and confirmation flow.

---

## 16. Open questions / not verified

These should be confirmed with the venue or by testing in a staging environment:

1. Exact post-email screens, password rules, and email-verification requirements.
2. Whether an existing user can log in with a password or receives a magic link.
3. Exact layout and wording of the booking-details screen.
4. Whether the customer sees the admin-only `notes` field at all, or only admins see its value.
5. Exact payment screen, receipt, and 3-D Secure behaviour.
6. Exact confirmation email content and whether an ICS attachment is included.
7. Exact self-service change/cancel UI and refund flow.
8. Whether a booking made inside 48 hours is locked immediately (expected under strict lock-in).
9. Whether public holidays are treated as weekdays or weekends. The config has no holiday exception.
10. Whether the venue wants backline charged online in the rebuild or kept as a separate payment.
11. Whether the venue wants fixed day/night sessions only, or custom 30-minute start/end times within the windows.
12. Whether the 30-minute Blue Room booking at 16:30-17:00 on 2027-01-09 was an admin override or an imported block.
13. Whether prices should be flat for shorter bookings or pro-rated. The current rules are flat session prices with 60-390 minute conditions.
14. Whether the $2 refund admin fee is actually enforced.
15. Whether recurring bookings should be offered in the rebuild. The current board appears to be single-booking only.
16. Whether the venue needs SMS reminders in addition to email.

---

## 17. Acceptance tests

### 17.1 Customer flow

- [ ] Opening `/book` shows the Day view, current date, five rooms, and the two daily sessions.
- [ ] The 16:30-17:00 gap is visible and not selectable.
- [ ] Clicking a free cell selects the full 10:00-16:30 or 17:00-23:30 session.
- [ ] The sticky bar shows date, time, room, and the correct price.
- [ ] Clicking **Cancel** clears the selection.
- [ ] Clicking **Book** opens the email-first identity modal with the exact holder copy.
- [ ] A new email can register and continue the booking.
- [ ] An existing email can log in and continue.
- [ ] Contact number is required; title and organisation are optional.
- [ ] The five backline checkboxes and notes field are present.
- [ ] Full kit and drums only cannot both be selected.
- [ ] Stage lighting appears only for Green Room and costs $15.
- [ ] The online total excludes backline and includes lighting.
- [ ] The payment step charges the exact online total upfront.
- [ ] A successful payment creates a confirmed booking and sends an email.
- [ ] The confirmation shows the booking reference and lock-in time.
- [ ] The booking immediately blocks the slot on the public board.
- [ ] The holder can view the booking in their account.
- [ ] A booking more than 48 hours away can be changed/cancelled.
- [ ] A booking within 48 hours is locked and shows the contact-venue message.
- [ ] A failed payment does not confirm the booking and releases the slot after expiry.
- [ ] Two simultaneous buyers cannot both confirm the same slot.

### 17.2 Pricing

- [ ] Monday-Friday 10:00-16:30: all rooms $70.
- [ ] Monday-Friday 17:00-23:30: Purple $75; Aqua/Pink/Blue $80; Green $85.
- [ ] Saturday/Sunday 10:00-16:30 and 17:00-23:30: same non-weekday matrix.
- [ ] Green + lighting: $85 on a weekday day, $100 at other times.
- [ ] Backline is quoted separately and never added to the card charge.
- [ ] All amounts are integer cents and display as AUD.

### 17.3 Rules

- [ ] Cannot book more than 28 days ahead (Melbourne date).
- [ ] Cannot book less than 1 hour ahead.
- [ ] Cannot book longer than 390 minutes.
- [ ] Cannot book across the 16:30-17:00 gap.
- [ ] Cannot double-book a room.
- [ ] Admin can create an out-of-hours override with an audit record.
- [ ] DST dates produce the correct local session times.
- [ ] Public visitors never see holder names, notes, or payment values.

### 17.4 Security

- [ ] Prices are recomputed server-side.
- [ ] Add-on eligibility is enforced server-side.
- [ ] Stripe webhook signatures are verified.
- [ ] Booking access requires the holder or an admin.
- [ ] Payment and booking creation are idempotent.
- [ ] Admin overrides and refunds are audit-logged.

---

## Appendix A - IDs and reference values

### A.1 Rooms

| Room | ID |
|---|---|
| Pink Room (3) | `309184` |
| Blue Room (4) | `309185` |
| Aqua Room (2) | `309186` |
| Green Room (5) | `309187` |
| Purple Room (1) | `309188` |

### A.2 Add-ons

| Add-on | ID | Status |
|---|---|---|
| Stage Lighting - Green Room | `1607576` | Active |
| Drum Kit (shells, stands) | `1565455` | Archived |

### A.3 Custom fields

| Field | ID |
|---|---|
| Notes (admin only) | `notes` |
| Full Drum Kit ($40) | `cfFullDrumKit` |
| Drums Only ($25) | `cfAddDrumKitHire` |
| Guitar Amp ($25) | `cfGuitarAmp` |
| Bass Amp ($25) | `cfBassAmp` |
| Electric Piano ($25) | `cfElectricPiano` |
| Cymbal hire (deleted) | `cfAddCymbalHire` |

### A.4 Space tags

| Tag | Space(s) |
|---|---|
| Purple | Purple Room |
| Aqua | Aqua Room |
| Pink | Pink Room |
| Blue | Blue Room |
| Green | Green Room |
| Pre | Purple, Aqua, Pink, Blue |

### A.5 Venue tags

| Tag | Type |
|---|---|
| Booking Admin | Admin |
| Owner | Owner |
| System Admin | Admin |
| Regular | User |
| Owing | User |
| Unsubscribed | User |

---

## Appendix B - Bitmasks and time encoding

### B.1 Day bitmask

| Day | Bit | Value |
|---|---|---|
| Sunday | 0 | 1 |
| Monday | 1 | 2 |
| Tuesday | 2 | 4 |
| Wednesday | 3 | 8 |
| Thursday | 4 | 16 |
| Friday | 5 | 32 |
| Saturday | 6 | 64 |

Examples:

- `62` = Monday-Friday (2+4+8+16+32)
- `127` = every day (1+2+4+8+16+32+64)

### B.2 Minute encoding

Minutes are measured from midnight:

| Clock | Minutes |
|---|---|
| 10:00 | 600 |
| 16:30 | 990 |
| 17:00 | 1020 |
| 23:30 | 1410 |
| 24:00 | 1440 |

### B.3 Lock-in

- `lockInHours: 48`
- `lockInType: 3` = Strict
- Lock time = `start_at - 48 hours`
- Inside the lock window, self-service changes are disabled.

### B.4 Payment approach

| Value | Meaning |
|---|---|
| `0` | Book now, pay later |
| `1` | Upfront payment |
| `2` | Auto book now, pay later |

The Band Booth uses `1`.

---

## Appendix C - Key raw configuration excerpts

### C.1 Venue profile and payment

```json
{
  "name": "The Band Booth",
  "subdomain": "thebandbooth",
  "streetAddress": "36 Hutton Street",
  "city": "Dandenong",
  "postcode": "3175",
  "contactNumberDisplay": "0489 289 109",
  "contactNumberE164": "+61489289109",
  "contactEmail": "thebandboothcreative@gmail.com",
  "websiteUrl": "https://www.thebandbooth.com.au",
  "timeZoneId": "Australia/Melbourne",
  "currencyCodeIso4217": "AUD",
  "timeGranularityMinutes": 30,
  "paymentApproach": 1,
  "lockInConfig": { "lockInHours": 48, "lockInType": 3 },
  "userContactNumberRequired": true,
  "bookingTitleRequired": false,
  "organisationRequired": false
}
```

### C.2 Hours

```json
{
  "displayHours": { "start": 600, "end": 1440 },
  "rules": [
    { "spaceIds": null, "start": 600, "end": 990, "daysBitmask": 127 },
    { "spaceIds": null, "start": 1020, "end": 1410, "daysBitmask": 127 }
  ]
}
```

### C.3 Pricing rules

```json
{
  "rules": [
    {
      "startTotalMinutes": 600,
      "endTotalMinutes": 990,
      "daysBitmask": 62,
      "pricingPeriodMinutes": 0,
      "costPerPricingPeriodInMinorCurrencyUnits": 7000,
      "spaceIds": null,
      "isAddOn": false
    },
    {
      "startTotalMinutes": 0,
      "endTotalMinutes": 1440,
      "daysBitmask": 127,
      "pricingPeriodMinutes": 0,
      "costPerPricingPeriodInMinorCurrencyUnits": 8000,
      "spaceIds": [309186, 309184, 309185],
      "isAddOn": false
    },
    {
      "startTotalMinutes": 0,
      "endTotalMinutes": 1440,
      "daysBitmask": 127,
      "pricingPeriodMinutes": 0,
      "costPerPricingPeriodInMinorCurrencyUnits": 7500,
      "spaceIds": [309188],
      "isAddOn": false
    },
    {
      "startTotalMinutes": 0,
      "endTotalMinutes": 1440,
      "daysBitmask": 127,
      "pricingPeriodMinutes": 0,
      "costPerPricingPeriodInMinorCurrencyUnits": 8500,
      "spaceIds": [309187],
      "isAddOn": false
    },
    {
      "startTotalMinutes": 0,
      "endTotalMinutes": 1440,
      "daysBitmask": 127,
      "pricingPeriodMinutes": 0,
      "costPerPricingPeriodInMinorCurrencyUnits": 1500,
      "spaceIds": [1607576],
      "isAddOn": true
    }
  ]
}
```

### C.4 Deny rules (maximum duration)

```json
{
  "rules": [
    {
      "startTotalMinutes": 600,
      "endTotalMinutes": 990,
      "daysBitmask": 127,
      "spaceIds": null,
      "g": [{ "p": [{ "expression": 0, "relation": 5, "testValue": 390 }] }]
    },
    {
      "startTotalMinutes": 1020,
      "endTotalMinutes": 1410,
      "daysBitmask": 127,
      "spaceIds": null,
      "g": [{ "p": [{ "expression": 0, "relation": 5, "testValue": 390 }] }]
    }
  ]
}
```

`relation 5` with `testValue 390` is the greater-than condition that rejects bookings longer than 390 minutes.

### C.5 Booking window

```json
{
  "rules": [
    {
      "tagIds": null,
      "spaceIds": null,
      "value": 28,
      "predicate": 1,
      "mode": 1,
      "daysBitmask": 127,
      "endTotalMinutes": 1440
    },
    {
      "tagIds": null,
      "spaceIds": null,
      "value": 1,
      "predicate": 2,
      "mode": 1,
      "daysBitmask": 127,
      "endTotalMinutes": 1440
    }
  ]
}
```

### C.6 Pre-booking message

```text
Please tick the box if you need Drum kit, Cymbal or Amp hire.
$40 - Full Kit
$25 - Drums (no cymbals) or Amps or Electric Piano
$15 - Cymbals
Payment will be seperate to rehearsal bookings.
```

### C.7 Public booking sample

```json
{
  "id": "125427920",
  "start": "2026-12-08T17:00:00",
  "end": "2026-12-08T23:30:00",
  "title": null,
  "price": 0,
  "paymentStatus": 0,
  "spaces": ["309185"],
  "addOns": [],
  "customFields": [],
  "venueuser": null,
  "type": 1,
  "createdDate": "2026-11-25T20:15:26Z"
}
```

---

## Appendix D - Source artifacts

These were captured during the scrape and may still exist in the temporary workspace:

| Artifact | Path |
|---|---|
| Full venue config JSON | `%TEMP%\opencode\tbb-scrape\api\https_thebandbooth_allbooked_com_webs_2.json` |
| Public bookings JSON | `%TEMP%\opencode\tbb-scrape\api\https_thebandbooth_allbooked_com_bookingslists_...json` |
| Day view text | `%TEMP%\opencode\tbb-scrape\booking-day-view.txt` |
| Day view screenshot | `%TEMP%\opencode\tbb-scrape\booking-day-view.png` |
| Slot selected screenshot | `%TEMP%\opencode\tbb-scrape\step2-slot-selected.png` |
| New booking email modal screenshot | `%TEMP%\opencode\tbb-scrape\step3-book-form.png` |
| New booking modal HTML | `%TEMP%\opencode\tbb-scrape\step3-dialogs.html` |
| Room info modals | `%TEMP%\opencode\tbb-scrape\step4-screens.json` |
| Network trace | `%TEMP%\opencode\tbb-scrape\network.json` |

The venue config and bookings payloads are the most important sources because they define the actual rules rather than the marketing copy.

---

## Appendix E - One-page rebuild checklist

- [ ] Replace the current planner-to-Skedda hand-off with a native flow.
- [ ] Build the Day view with five room columns and 30-minute rows.
- [ ] Implement two daily sessions: 10:00-16:30 and 17:00-23:30.
- [ ] Implement the price matrix: weekday day $70; other times $75/$80/$85.
- [ ] Implement the 28-day maximum and 1-hour minimum booking window.
- [ ] Implement holds, conflict checks, and idempotent payment.
- [ ] Implement email-first identity and registration.
- [ ] Require contact number; keep title and organisation optional.
- [ ] Implement five backline checkboxes with offline pricing.
- [ ] Implement Green Room stage lighting at $15 online.
- [ ] Implement Stripe Connect upfront payment in AUD.
- [ ] Implement the confirmation screen and email.
- [ ] Implement self-service change/cancel before 48 hours.
- [ ] Implement strict lock-in at 48 hours and contact-venue messaging.
- [ ] Build an admin calendar with blocks, overrides, refunds, and audit logs.
- [ ] Resolve the copy discrepancies in section 15.
- [ ] Add tests for pricing, DST, concurrency, lock-in, and privacy.
