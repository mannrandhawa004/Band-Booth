# The Band Booth

A minimal, photography-led frontend with a full-screen rehearsal image, large editorial studio photographs, a wide room viewer, a keyboard-accessible bento gallery, five original room-tour videos, and a short soundcheck loading screen. Content from the original Home, PA Hire / Storage, About and Contact Us pages is included as in-page sections. Clean light surfaces and logo-derived colours keep the photography in focus; the fixed navbar is always solid, without a progress bar.

## Run

- `npm install`
- `npm run dev`
- `npm run build`

## Verify

- `npx tsc --noEmit`
- `npm run build`

The booking flow was also exercised in Chromium across availability, email, details, extras, declined and successful payment, confirmation, My Bookings, admin blocks and mobile layouts.

## Accounts

Start the separate Band Booth backend on port 5000, then run `npm run dev` in `client` with Node.js 24. Open **Sign in** in the navigation to reach `/account`.

- **Create account** sends an email verification code, verifies the code, and saves the new password. Use the new password on the **Sign in** tab.
- **Sign in** accepts customer and administrator accounts and redirects each account based on its role.
- Axios sends login and signup requests to the backend. Email sessions use the backend's JWT and survive reloads in the current tab until the token expires, you sign out, or you close the tab.

The default `VITE_API_URL=/api` uses Vite's proxy to reach `http://localhost:5000` in development and preview. Set `BAND_BOOTH_API_TARGET` if the backend listens on a different origin. For production, set `VITE_API_URL` to the hosted backend URL including `/api`, or route same-origin `/api/user/*` and `/api/admin/*` requests to the backend. Serve page URLs such as `/account` from `index.html`.

### Google sign-in

Google sign-in uses the frontend's separate same-origin OAuth service and session cookie. For local development, register `http://localhost:5173/api/auth/google/callback` with your Google OAuth web client. Copy the three `GOOGLE_` settings from `.env.example` into `.env.local`, enter your client ID and secret, and restart Vite.

For production, start the OAuth service with `npm run start:api`, set `NODE_ENV=production`, and route `/api/auth/*` to it. Register the public HTTPS callback with Google, set `GOOGLE_REDIRECT_URI` to that URL, and keep the OAuth service's SQLite file on a persistent volume. This service binds to `127.0.0.1:3000` by default and supports `AUTH_PORT` and `AUTH_DB_PATH`.

## Frontend Scope

- The native booking board at `/book` handles availability, email-first details, backline and stage-lighting extras, a simulated payment, confirmation and self-service changes. The old planner links into the same board.
- Booking data, availability, admin blocks and the demo holder profile are stored in this browser under `band-booth-booking-demo-v2`. The payment step is clearly labelled as a simulation until the venue API and Stripe Connect are connected.
- A session plan is stored locally on the current device and can be downloaded as a text file. Email accounts and passwords are managed by the separate Band Booth backend.
- Contact links use the studio's published email, telephone and Google Maps destination. The contact form opens the visitor's email app with the message pre-filled; it does not claim to send anything from the website.
- Room dimensions, session times, equipment hire and rates were sourced from `https://www.thebandbooth.com.au/home`. Opening hours and the new-premises update also come from that page. Dates, prices and availability shown in the demo are local sample data, not live bookings.
- The PA Hire / Storage, About and Contact Us sections reproduce content from `https://www.thebandbooth.com.au/services-4`, `/about-3` and `/contact-3`.
- Actual Aqua and Blue room photography is supplied by the original website. Other rooms use clearly labelled illustrative layouts instead of invented photographs.
- The five room-tour videos are linked directly from the original site's Rooms page and play muted, without sound, only while they are on screen.
- No requirements PDF was available in the supplied project.

## Main Files

- `src/App.tsx`: page composition and modal/loading state.
- `src/index.css`: responsive design system and reduced-motion support.
- `src/styles/overlays.css`: booking and loading overlay styles.
- `src/data.ts`: verified studio content and pricing helpers.
- `src/components/LoadingScreen.tsx`: bounded, asset-aware loading experience.
- `src/components/MorePages.tsx`: Home update, PA Hire / Storage, About and Contact Us sections from the original site.
- `src/components/RoomTours.tsx`: the room-tour page section with all five original videos.
- `src/components/AutoVideo.tsx`: shared muted looping video with viewport-aware playback.
- `src/components/BookingDialog.tsx`: accessible session planner that hands off to the native board.
- `src/components/PhotoViewer.tsx`: full-screen photo viewer with keyboard and swipe controls.
- `src/pages/BookingWorkspace.tsx`: availability board, checkout, My Bookings and admin dashboard.
- `src/pages/BookingWorkspace.css`: booking-specific layout and responsive styles.
- `src/utils/bookingDemo.ts`: local booking domain, pricing, availability, lock-in and demo store.
- `src/pages/Auth.tsx`: single-page sign-in / create-account experience at `/account`.
- `src/utils/auth.ts`: auth API client and the signed-in hook.

## Image Credits

- Logo: The Band Booth's original logo, from thebandbooth.com.au.
- Room tours: five videos from thebandbooth.com.au/general-6, mapped to Purple, Aqua, Pink, Blue and Green rooms.
- Hero: RDNE Stock project, Pexels photo 8197342, illustrative rehearsal photography.
- Closing photograph: Saso Vukadinovic, Pexels photo 33094348, illustrative rehearsal atmosphere.
- Band session: RDNE Stock project, Pexels photo 8198633, illustrative session photography.
- Drum session: RDNE Stock project, Pexels photo 8197273, illustrative session photography.
- Equipment and vocal session: cottonbro studio, Pexels photos 4088784 and 5650913, illustrative photography.
- Additional gallery: cottonbro studio (Pexels 7088373, 5650958, 5648360, 5650527), Big Bag Films (Pexels 8512613) and RDNE Stock project (Pexels 8198632), illustrative photography.
- Room photographs: The Band Booth's existing website, used for this redesign concept.
- PA hire banner and team photographs (Maurice and Bec): The Band Booth's existing website.
- Typefaces: Barlow Condensed and DM Sans, distributed under the SIL Open Font License. License files are included in `public/fonts`.
