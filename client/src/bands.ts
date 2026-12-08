export interface BandProfile {
  path: string;
  name: string;
  heading: string;
  type: string;
  image: string;
  description: string[];
  photos: { src: string; alt: string }[];
  socials: { label: string; href: string }[];
}

export const BAND_PROFILES: BandProfile[] = [
  {
    path: "/bands/mao-bec-acoustic-duo",
    name: "Mao & Bec",
    heading: "Mao & Bec Acoustic Duo",
    type: "Acoustic duo",
    image: "/images/bands-mao-and-bec.jpg",
    description: [
      "Bec's vocals and Mao's guitar bring a relaxed acoustic sound to classic favourites and modern hits. The duo has performed together for over a decade and can take a set from easy listening to a room-wide singalong.",
      "They play across Victoria at pubs, clubs and restaurants, as well as weddings, private functions, festivals and corporate events. They adapt their set to suit the crowd and the occasion.",
    ],
    photos: [
      { src: "/images/bands-mao-and-bec-live.png", alt: "Black-and-white photo of Mao & Bec" },
      { src: "/images/bands-mao-and-bec-portrait.jpg", alt: "Portrait of Mao & Bec" },
    ],
    socials: [
      { label: "Instagram", href: "https://www.instagram.com/maoandbec" },
      { label: "Facebook", href: "https://www.facebook.com/maoandbec" },
    ],
  },
  {
    path: "/bands/the-cover-council",
    name: "The Cover Council",
    heading: "The Cover Council",
    type: "Party cover band",
    image: "/images/bands-the-cover-council.jpg",
    description: [
      "The Cover Council plays rock, pop and familiar hits from across the decades. The band can start with a set over dinner and turn up the energy when the dance floor opens.",
      "Their musicians have played pubs, clubs, parties and private functions across Victoria. They shape each performance around the venue, crowd and occasion.",
    ],
    photos: [
      { src: "/images/bands-cover-council-group.jpg", alt: "The Cover Council band photo" },
      { src: "/images/bands-cover-council-bec.jpg", alt: "Bec performing with The Cover Council" },
    ],
    socials: [
      { label: "Instagram", href: "https://www.instagram.com/thecovercouncil" },
      { label: "Facebook", href: "https://www.facebook.com/thecovercouncil/" },
      { label: "YouTube", href: "https://www.youtube.com/@thecovercouncilpartyband7532" },
    ],
  },
];
