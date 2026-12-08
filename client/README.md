# The Band Booth

A minimal, photography-led frontend with a full-screen rehearsal image, large editorial studio photographs, a wide room viewer, a keyboard-accessible bento gallery, five original room-tour videos, and a short soundcheck loading screen. Content from the original Home, PA Hire / Storage, About and Contact Us pages is included as in-page sections. Clean light surfaces and logo-derived colours keep the photography in focus; the fixed navbar is always solid, without a progress bar.

## Run

- `npm install`
- `npm run dev`
- `npm run build`

## Verify

- `npx tsc --noEmit`
- `npx playwright install --with-deps chromium`
- `npx playwright test`

The browser tests cover the loader and its timeout, keyboard-accessible room tabs and gallery, session pricing, date validation, equipment selection, draft persistence, downloads, mobile navigation, responsive overflow and automated WCAG accessibility checks.

## Frontend Scope

- The session planner is an estimate, not a reservation. It never invents live room availability or accepts payment.
- Booking and payment are completed on the studio's existing Skedda website. Skedda has not been integrated through an API; the user must select their planned details there again.
- A session plan is stored locally on the current device and can be downloaded as a text file. No personal information is collected by this frontend.
- Contact links use the studio's published email, telephone and Google Maps destination. The contact form opens the visitor's email app with the message pre-filled; it does not claim to send anything from the website.
- Room dimensions, session times, equipment hire and rates were sourced from `https://www.thebandbooth.com.au/home`. Opening hours and the new-premises update also come from that page. The booking provider remains the authority for current availability, prices and terms.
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
- `src/components/BookingDialog.tsx`: accessible session planner and Skedda handoff.
- `src/components/PhotoViewer.tsx`: full-screen photo viewer with keyboard and swipe controls.
- `tests/site.spec.ts`: interaction and accessibility checks.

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
