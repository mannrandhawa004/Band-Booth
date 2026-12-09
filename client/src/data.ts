import { asset } from "./utils/asset";

// Legacy external booking URL kept for reference; native booking flow lives at /book.
export const BOOKING_URL = "/book";
export const HERO_IMAGE = asset("/images/rehearsal-hero.jpg");
export const CONTACT_EMAIL = "thebandboothcreative@gmail.com";

export const SOCIALS = {
  facebook: "https://www.facebook.com/TheBandBooth/",
  instagram: "https://www.instagram.com/thebandbooth/",
  google: "https://maps.google.com/?cid=15114674549683490092",
};

export interface Room {
  id: string;
  number: string;
  name: string;
  color: string;
  width: number;
  depth: number;
  nightRate: number;
  image: string | null;
  description: string;
  character: string;
}

// Dimensions and session prices come from the original site's published Prices page.
export const ROOMS: Room[] = [
  {
    id: "aqua",
    number: "02",
    name: "Aqua Room",
    color: "#568f8b",
    width: 5.5,
    depth: 7,
    nightRate: 80,
    image: asset("/images/general-6-cd1f32cb.jpeg"),
    description: "A generous, comfortable space to get the whole band in sync.",
    character: "Find your flow.",
  },
  {
    id: "blue",
    number: "04",
    name: "Blue Room",
    color: "#587da6",
    width: 6,
    depth: 7,
    nightRate: 80,
    image: asset("/images/general-6-c086cafd.jpeg"),
    description: "More room to move. More space for your next big idea.",
    character: "Make room for more.",
  },
  {
    id: "purple",
    number: "01",
    name: "Purple Room",
    color: "#8a739e",
    width: 5.5,
    depth: 6,
    nightRate: 75,
    // The file named aqua-room.jpg holds the Purple Room photo from the original site.
    image: asset("/images/aqua-room.jpg"),
    description:
      "An intimate room for working through the details and finding your sound.",
    character: "Get into the details.",
  },
  {
    id: "pink",
    number: "03",
    name: "Pink Room",
    color: "#bf7e8f",
    width: 6,
    depth: 7,
    nightRate: 80,
    image: asset("/images/general-6-40f917a7.jpeg"),
    description: "Settle in and give that new song the time it deserves.",
    character: "Stay a little longer.",
  },
  {
    id: "green",
    number: "05",
    name: "Green Room",
    color: "#6b8363",
    width: 5.5,
    depth: 8.4,
    nightRate: 85,
    image: asset("/images/general-6-green-room.jpeg"),
    description:
      "Our biggest room, with optional stage lighting for your next run-through.",
    character: "Think a little bigger.",
  },
];

export const ROOM_VIDEOS = [
  {
    id: "purple",
    number: "01",
    name: "Purple Room",
    size: "5.5m × 6m",
    src: "https://video.wixstatic.com/video/590563_4f97d9c265444a969f08acfea81a62eb/1080p/mp4/file.mp4",
  },
  {
    id: "aqua",
    number: "02",
    name: "Aqua Room",
    size: "5.5m × 7m",
    src: "https://video.wixstatic.com/video/590563_18e4955a71f8478d8b1a7b72a5b5df6d/1080p/mp4/file.mp4",
  },
  {
    id: "pink",
    number: "03",
    name: "Pink Room",
    size: "6m × 7m",
    src: "https://video.wixstatic.com/video/590563_fff8d70e04d24161afc4c0cc92dc2f18/1080p/mp4/file.mp4",
  },
  {
    id: "blue",
    number: "04",
    name: "Blue Room",
    size: "6m × 7m",
    src: "https://video.wixstatic.com/video/590563_5cbe9df7ca0d4d2ab40131bdae3190bc/1080p/mp4/file.mp4",
  },
  {
    id: "green",
    number: "05",
    name: "Green Room",
    size: "8m × 5.5m",
    src: "https://video.wixstatic.com/video/590563_33fd72ffe8d74b97ad89869590b975d5/1080p/mp4/file.mp4",
  },
];

export const DAY_RATE = 70;

export const GALLERY = [
  {
    src: asset("/images/band-session.jpg"),
    title: "In the moment.",
    tag: "SESSION",
    alt: "Guitarist singing into a studio microphone, with a drummer behind them",
    credit:
      "Session imagery by RDNE Stock project / Pexels. Illustrative photography.",
  },
  {
    src: asset("/images/booth-detail.jpg"),
    title: "A little room for creativity.",
    tag: "THE SPACE",
    alt: "A Band Booth rehearsal space with rich red walls, gold picture frames and acoustic treatment",
    credit: "Studio photography / The Band Booth.",
  },
  {
    src: asset("/images/aqua-room.jpg"),
    title: "The Purple Room.",
    tag: "PURPLE ROOM",
    alt: "The Purple Room at The Band Booth, showing its acoustic treatment and rehearsal setup",
    credit: "Studio photography / The Band Booth.",
  },
  {
    src: asset("/images/general-6-cd1f32cb.jpeg"),
    title: "The Aqua Room.",
    tag: "AQUA ROOM",
    alt: "The Aqua Room at The Band Booth, showing its acoustic treatment and rehearsal setup",
    credit: "Studio photography / The Band Booth.",
  },
  {
    src: asset("/images/general-6-40f917a7.jpeg"),
    title: "The Pink Room.",
    tag: "PINK ROOM",
    alt: "The Pink Room at The Band Booth, showing its acoustic treatment and rehearsal setup",
    credit: "Studio photography / The Band Booth.",
  },
  {
    src: asset("/images/general-6-c086cafd.jpeg"),
    title: "The Blue Room.",
    tag: "BLUE ROOM",
    alt: "The Blue Room at The Band Booth, showing its acoustic treatment and rehearsal setup",
    credit: "Studio photography / The Band Booth.",
  },
  {
    src: asset("/images/general-6-green-room.jpeg"),
    title: "The Green Room.",
    tag: "GREEN ROOM",
    alt: "The Green Room at The Band Booth, showing its acoustic treatment and rehearsal setup",
    credit: "Studio photography / The Band Booth.",
  },
  {
    src: asset("/images/amp-warm.jpg"),
    title: "It's in the details.",
    tag: "BACKLINE",
    alt: "An orange amplifier, coiled instrument cable and a microphone in a sunlit music space",
    credit:
      "Equipment imagery by cottonbro studio / Pexels. Illustrative photography.",
  },
  {
    src: asset("/images/drum-session.jpg"),
    title: "Find your own rhythm.",
    tag: "SESSION",
    alt: "A drummer and guitarist rehearsing together in a warmly lit studio",
    credit:
      "Session imagery by RDNE Stock project / Pexels. Illustrative photography.",
  },
  {
    src: asset("/images/vocal-session.jpg"),
    title: "Every voice belongs.",
    tag: "SESSION",
    alt: "A vocalist holding a microphone during a band rehearsal",
    credit:
      "Session imagery by cottonbro studio / Pexels. Illustrative photography.",
  },
  {
    src: asset("/images/full-band.jpg"),
    title: "The whole band, in sync.",
    tag: "SESSION",
    alt: "A full band rehearsing together with drums, guitar, keyboard and violin",
    credit:
      "Session imagery by cottonbro studio / Pexels. Illustrative photography.",
  },
  {
    src: asset("/images/sax-session.jpg"),
    title: "Horns welcome.",
    tag: "SESSION",
    alt: "Musicians rehearsing with drums, guitar and saxophone in a sound studio",
    credit:
      "Session imagery by cottonbro studio / Pexels. Illustrative photography.",
  },
  {
    src: asset("/images/vocal-energy.jpg"),
    title: "Leave it all on the floor.",
    tag: "SESSION",
    alt: "A vocalist performing with energy during a rehearsal",
    credit:
      "Session imagery by cottonbro studio / Pexels. Illustrative photography.",
  },
  {
    src: asset("/images/neon-session.jpg"),
    title: "A little colour never hurt.",
    tag: "AFTER HOURS",
    alt: "A band performing in a neon-lit rehearsal room",
    credit:
      "Session imagery by Big Bag Films / Pexels. Illustrative photography.",
  },
  {
    src: asset("/images/keyboard-session.jpg"),
    title: "Keys, strings and everything between.",
    tag: "SESSION",
    alt: "A band practising with drums, guitar, keyboard and violin in a studio",
    credit:
      "Session imagery by RDNE Stock project / Pexels. Illustrative photography.",
  },
  {
    src: asset("/images/amp-detail.jpg"),
    title: "Ready when you are.",
    tag: "BACKLINE",
    alt: "An amplifier and microphone in a music studio",
    credit:
      "Equipment imagery by cottonbro studio / Pexels. Illustrative photography.",
  },
];

export const SESSION_OPTIONS = [
  { id: "day", name: "Day session", time: "10:00am - 4:30pm" },
  { id: "night", name: "Night session", time: "5:00pm - 11:30pm" },
] as const;

export type Session = (typeof SESSION_OPTIONS)[number]["id"];

export const EXTRAS = [
  {
    id: "full-kit",
    name: "Full drum kit",
    detail: "Including cymbals",
    price: 40,
  },
  {
    id: "shells",
    name: "Drum shells & hardware",
    detail: "No cymbals",
    price: 25,
  },
  { id: "guitar", name: "Guitar amp", detail: "One amplifier", price: 25 },
  { id: "bass", name: "Bass amp", detail: "One amplifier", price: 25 },
  {
    id: "piano",
    name: "Electric piano",
    detail: "For your session",
    price: 25,
  },
  {
    id: "lighting",
    name: "Stage lighting",
    detail: "Green Room only",
    price: 15,
  },
];

export const FAQS = [
  {
    q: "What is included in a room booking?",
    a: "Every room is air-conditioned and equipped with a high-end PA system. Bring your instruments and preferred setup, or add drum kits, guitar and bass amps, or an electric piano through backline hire.",
  },
  {
    q: "How do I book a rehearsal?",
    a: "Choose your room, date and session on the booking page, add any extras you need, then pay to confirm. Availability, pricing and confirmation are handled right here on the site.",
  },
  {
    q: "How long is a session?",
    a: "Sessions run from 10:00am to 4:30pm (day) and 5:00pm to 11:30pm (night). Weekday day sessions are $70 for any room. Night and weekend prices vary by room. Check the booking board for live availability on your chosen date.",
  },
  {
    q: "Is the space suitable for beginners?",
    a: "Absolutely. The Band Booth welcomes musicians and creatives of every level, from your first jam together to a well-rehearsed set. You don't need to be a professional band to make yourself at home.",
  },
  {
    q: "Can I change or cancel a booking?",
    a: "You can change or cancel your booking up to 48 hours before the session from your account. Changes made 48 hours or more before the booking can be rebooked or refunded in full, less a $2 administration fee. Inside 48 hours, please call the team on 0489 289 109 with your booking details.",
  },
];

export function getSessionRate(room: Room, date: string, session: Session) {
  const day = date ? new Date(`${date}T12:00:00`).getDay() : 1;
  return session === "night" || day === 0 || day === 6
    ? room.nightRate
    : DAY_RATE;
}

export function getMelbourneDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Melbourne",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (name: string) =>
    parts.find((item) => item.type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
