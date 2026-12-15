export interface Sample {
  id: string;
  title: string;
  blurb: string;
  category: string;
  src: string;
  width: number;
  height: number;
  device: "Desktop" | "Mobile";
}

export const SAMPLES: Sample[] = [
  {
    id: "aster-coffee",
    title: "Aster Coffee",
    blurb: "Editorial storefront with a warm serif hero, product art and a three-column roast menu.",
    category: "E-commerce · Landing page",
    src: "/samples/aster-coffee.svg",
    width: 1440,
    height: 1000,
    device: "Desktop",
  },
  {
    id: "ledgerly",
    title: "Ledgerly",
    blurb: "Analytics dashboard with a dark sidebar, KPI cards, chart, donut and transaction table.",
    category: "SaaS · Dashboard",
    src: "/samples/ledgerly.svg",
    width: 1440,
    height: 1000,
    device: "Desktop",
  },
  {
    id: "orbit",
    title: "Orbit",
    blurb: "Mobile banking home screen with a balance card, quick actions, spending chart and activity list.",
    category: "Fintech · Mobile app",
    src: "/samples/orbit.svg",
    width: 390,
    height: 844,
    device: "Mobile",
  },
  {
    id: "morrow",
    title: "Morrow Travel",
    blurb: "Travel landing page with a photographic hero, floating search bar and destination cards.",
    category: "Travel · Landing page",
    src: "/samples/morrow.svg",
    width: 1440,
    height: 1000,
    device: "Desktop",
  },
];

export function getSampleById(id: string | undefined): Sample | undefined {
  return SAMPLES.find((sample) => sample.id === id);
}
