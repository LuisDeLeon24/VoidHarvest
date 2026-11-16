import type { AppUser, Organization, Role } from "@/types";

export const organization: Organization = {
  id: "org-ipsa",
  name: "Ingenio del Pacífico SA",
  legalName: "Ingenio del Pacífico, Sociedad Anónima",
  taxId: "NIT 4829175-6",
  headquarters: "Santa Lucía Cotzumalguapa, Escuintla, Guatemala",
  reportingSeason: "2025/26",
  currency: "GTQ",
  mill: {
    name: "Planta Santa Lucía",
    nominalCrushingTcd: 18500,
    cogenerationMw: 62,
    foundedYear: 1978,
  },
};

export const roles: Role[] = [
  {
    id: "executive",
    label: "Executive",
    description:
      "Full read access to financial, compliance and mill performance modules. Approves new farm registrations.",
    access: [
      "/app/profitability",
      "/app/metrics",
      "/app/farms",
      "/app/compliance",
      "/app/traceability",
      "/app/irrigation",
      "/app/erosion",
      "/app/quality",
      "/app/catalogs",
    ],
  },
  {
    id: "agronomist",
    label: "Agronomist",
    description:
      "Manages farms, plant catalog, erosion monitoring, irrigation and field quality sampling.",
    access: [
      "/app/farms",
      "/app/plants",
      "/app/erosion",
      "/app/irrigation",
      "/app/quality",
      "/app/traceability",
      "/app/catalogs",
    ],
  },
  {
    id: "analyst",
    label: "Analyst",
    description:
      "Works with profitability, KPIs, compliance evidence and traceability exports. No write access to farm geometry.",
    access: [
      "/app/profitability",
      "/app/metrics",
      "/app/compliance",
      "/app/traceability",
      "/app/quality",
      "/app/catalogs",
    ],
  },
];

export const users: AppUser[] = [
  {
    id: "u-01",
    name: "Mariana Estrada Villatoro",
    title: "Chief Executive Officer",
    role: "executive",
    email: "m.estrada@ingeniopacifico.com.gt",
    lastActive: "Today, 08:12",
    department: "Executive Office",
  },
  {
    id: "u-02",
    name: "Rodrigo Aguilar Pineda",
    title: "Chief Financial Officer",
    role: "executive",
    email: "r.aguilar@ingeniopacifico.com.gt",
    lastActive: "Today, 07:45",
    department: "Finance",
  },
  {
    id: "u-03",
    name: "Luis Monterroso Cifuentes",
    title: "Head of Agronomy",
    role: "agronomist",
    email: "l.monterroso@ingeniopacifico.com.gt",
    lastActive: "Today, 06:58",
    department: "Field Operations",
  },
  {
    id: "u-04",
    name: "Carolina Ajú Tzoc",
    title: "Soil & Water Agronomist",
    role: "agronomist",
    email: "c.aju@ingeniopacifico.com.gt",
    lastActive: "Yesterday, 17:20",
    department: "Field Operations",
  },
  {
    id: "u-05",
    name: "Pablo Girón Méndez",
    title: "Financial Analyst",
    role: "analyst",
    email: "p.giron@ingeniopacifico.com.gt",
    lastActive: "Today, 08:03",
    department: "Finance",
  },
  {
    id: "u-06",
    name: "Sofía Barrios Recinos",
    title: "Quality & Compliance Analyst",
    role: "analyst",
    email: "s.barrios@ingeniopacifico.com.gt",
    lastActive: "Yesterday, 15:41",
    department: "Quality Assurance",
  },
];

export const recentActivity = [
  {
    id: "a1",
    time: "08:12",
    text: "Lot LT-2526-0141 placed on hold pending residue re-test",
    module: "Traceability",
    href: "/app/traceability",
  },
  {
    id: "a2",
    time: "07:30",
    text: "Finca Monte Verde flagged Severe erosion risk on Lot B (SMAP + GPM)",
    module: "Erosion",
    href: "/app/erosion",
  },
  {
    id: "a3",
    time: "Yesterday",
    text: "ISO 14001 clause 8.2 evidence uploaded by Quality",
    module: "Compliance",
    href: "/app/compliance/iso",
  },
  {
    id: "a4",
    time: "Yesterday",
    text: "Finca La Esperanza at 104% of licensed water allocation",
    module: "Irrigation",
    href: "/app/irrigation",
  },
  {
    id: "a5",
    time: "2 days ago",
    text: "Season 2026/27 budget draft shared with Finance",
    module: "Profitability",
    href: "/app/profitability",
  },
];
