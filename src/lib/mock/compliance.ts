import type { ChecklistItem, ComplianceStatus } from "@/types";

type Row = [
  id: string,
  clause: string,
  category: string,
  title: string,
  requirement: string,
  owner: string,
  status: ComplianceStatus,
  lastReview: string,
  dueDate: string,
  evidence: string,
  farms?: number,
];

function build(standard: string, rows: Row[]): ChecklistItem[] {
  return rows.map(([id, clause, category, title, requirement, owner, status, lastReview, dueDate, evidence, farms]) => ({
    id,
    standard,
    clause,
    category,
    title,
    requirement,
    owner,
    status,
    lastReview,
    dueDate,
    evidence,
    farmsCompliant: farms === undefined ? undefined : [farms, 10],
  }));
}

export const isoItems: ChecklistItem[] = [
  ...build("ISO 22000:2018", [
    ["iso-221", "4.1", "Context", "Understanding the organization and its context", "External and internal issues affecting food safety outcomes are identified and reviewed.", "Sofía Barrios", "Compliant", "2026-08-14", "2027-02-14", "Context register v6"],
    ["iso-222", "5.2", "Leadership", "Food safety policy", "Policy is documented, communicated and available to interested parties.", "Mariana Estrada", "Compliant", "2026-07-02", "2027-01-02", "Policy FS-POL-01 rev 4"],
    ["iso-223", "6.1", "Planning", "Risks and opportunities", "Risks to the FSMS are assessed with documented actions.", "Sofía Barrios", "In progress", "2026-09-20", "2026-12-15", "Risk workshop minutes (draft)"],
    ["iso-224", "7.1.3", "Support", "Infrastructure and maintenance", "Mill and warehouse infrastructure maintained to prevent contamination.", "Rodrigo Aguilar", "Compliant", "2026-06-11", "2026-12-11", "Maintenance plan MP-2026"],
    ["iso-225", "7.2", "Support", "Competence of food safety team", "Team competence demonstrated with training records.", "Sofía Barrios", "Minor gap", "2026-09-05", "2026-12-05", "3 of 41 training records overdue"],
    ["iso-226", "8.2", "Operation", "Prerequisite programmes (PRPs)", "PRPs established for cleaning, pest control, water and waste.", "Luis Monterroso", "Compliant", "2026-08-30", "2027-02-28", "PRP binder 2026"],
    ["iso-227", "8.3", "Operation", "Traceability system", "Lots can be traced from field to dispatch within 4 hours.", "Pablo Girón", "Compliant", "2026-10-02", "2027-04-02", "Recall exercise 2026-09 (2h 40m)"],
    ["iso-228", "8.4", "Operation", "Emergency preparedness and response", "Procedures for contamination, fire and chemical release are tested.", "Carolina Ajú", "In progress", "2026-07-22", "2026-12-20", "Drill scheduled 2026-12-03"],
    ["iso-229", "8.5", "Operation", "Hazard analysis (HACCP plan)", "Hazards, CCPs and critical limits validated per product line.", "Sofía Barrios", "Compliant", "2026-08-08", "2027-02-08", "HACCP plan raw sugar v9"],
    ["iso-230", "8.7", "Operation", "Control of monitoring and measuring", "Instruments calibrated against traceable standards.", "Rodrigo Aguilar", "Minor gap", "2026-09-12", "2026-11-30", "2 polarimeters pending calibration"],
    ["iso-231", "8.9", "Operation", "Control of non-conforming products", "Non-conforming lots are identified, segregated and dispositioned.", "Sofía Barrios", "Compliant", "2026-10-09", "2027-04-09", "NCR log 2026"],
    ["iso-232", "9.2", "Evaluation", "Internal audit", "Internal audits cover all FSMS clauses annually.", "Sofía Barrios", "In progress", "2026-06-18", "2026-12-18", "Audit program 2026 (7/10 done)"],
    ["iso-233", "9.3", "Evaluation", "Management review", "Top management reviews FSMS performance at planned intervals.", "Mariana Estrada", "Not started", "2025-12-10", "2026-12-10", "Pending agenda"],
    ["iso-234", "10.2", "Improvement", "Corrective action", "Root cause analysis for every nonconformity is documented and closed.", "Sofía Barrios", "Major gap", "2026-09-27", "2026-11-27", "4 corrective actions open > 60 days"],
  ]),
  ...build("ISO 14001:2015", [
    ["iso-141", "4.1", "Context", "Understanding the organization and its context", "Environmental conditions affecting the organization are determined.", "Carolina Ajú", "Compliant", "2026-07-30", "2027-01-30", "Context analysis EMS-01"],
    ["iso-142", "5.2", "Leadership", "Environmental policy", "Policy includes commitment to protect the environment and fulfil obligations.", "Mariana Estrada", "Compliant", "2026-07-02", "2027-01-02", "Policy EMS-POL-01 rev 3"],
    ["iso-143", "6.1.2", "Planning", "Environmental aspects and impacts", "Aspects of mill and field operations are identified with significance criteria.", "Carolina Ajú", "Compliant", "2026-08-19", "2027-02-19", "Aspects register 2026"],
    ["iso-144", "6.1.3", "Planning", "Compliance obligations", "Legal requirements (MARN, municipal, export) are determined and accessible.", "Sofía Barrios", "Minor gap", "2026-09-14", "2026-12-14", "Legal register missing 2 resolutions"],
    ["iso-145", "6.2", "Planning", "Environmental objectives", "Measurable objectives for water, soil and emissions with owners.", "Carolina Ajú", "In progress", "2026-08-25", "2026-12-31", "Objectives 2027 in draft"],
    ["iso-146", "7.2", "Support", "Competence", "Staff with significant impacts are trained and evaluated.", "Luis Monterroso", "Compliant", "2026-06-29", "2026-12-29", "Training matrix EMS"],
    ["iso-147", "8.1", "Operation", "Operational control — agrochemicals", "Storage, mixing and application of agrochemicals controlled; buffers respected.", "Luis Monterroso", "Minor gap", "2026-10-04", "2026-12-04", "Buffer zones unmarked at Finca Los Cerros"],
    ["iso-148", "8.1", "Operation", "Operational control — vinasse and boiler ash", "Beneficial reuse and disposal routes documented.", "Rodrigo Aguilar", "Compliant", "2026-08-03", "2027-02-03", "Waste manifests 2026"],
    ["iso-149", "8.2", "Operation", "Emergency preparedness — spills", "Spill response kits and drills at storage areas.", "Carolina Ajú", "In progress", "2026-07-22", "2026-12-20", "Drill scheduled 2026-12-03"],
    ["iso-150", "9.1.2", "Evaluation", "Evaluation of compliance", "Periodic evaluation of compliance with legal obligations.", "Sofía Barrios", "Major gap", "2026-05-18", "2026-11-18", "Last evaluation > 6 months ago"],
    ["iso-151", "9.2", "Evaluation", "Internal audit", "EMS internal audit program executed.", "Sofía Barrios", "In progress", "2026-06-18", "2026-12-18", "Audit program 2026 (7/10 done)"],
    ["iso-152", "10.2", "Improvement", "Nonconformity and corrective action", "Environmental incidents reviewed and corrected.", "Carolina Ajú", "Compliant", "2026-10-11", "2027-04-11", "Incident log 2026 closed 9/9"],
  ]),
];

export const gapItems: ChecklistItem[] = build("GAP", [
  ["gap-01", "1.1", "Site history & management", "Site history documented", "Previous land use and contamination risk recorded for every farm.", "Luis Monterroso", "Compliant", "2026-08-01", "2027-02-01", "Site dossiers", 10],
  ["gap-02", "1.2", "Site history & management", "Field mapping and risk assessment", "Each lot has a boundary map and documented risk assessment.", "Pablo Girón", "Compliant", "2026-09-15", "2027-03-15", "GIS layers v12", 9],
  ["gap-03", "1.3", "Site history & management", "Land tenure and rights", "Title or lease for every farm available on file.", "Rodrigo Aguilar", "In progress", "2026-07-12", "2026-12-12", "Lease renewals pending for 2 farms", 8],
  ["gap-04", "2.1", "Soil & substrate", "Soil analysis frequency", "Soil fertility sampled at least every 2 years per lot.", "Carolina Ajú", "Compliant", "2026-10-01", "2027-04-01", "Lab reports 2026", 9],
  ["gap-05", "2.2", "Soil & substrate", "Erosion management plan", "High-risk lots have a documented erosion control plan.", "Carolina Ajú", "Minor gap", "2026-10-20", "2026-12-20", "Plans missing for Monte Verde Lot B", 7],
  ["gap-06", "2.3", "Soil & substrate", "Organic matter management", "Trash blanket, compost or cover crops applied where required.", "Luis Monterroso", "Compliant", "2026-08-18", "2027-02-18", "Field records", 10],
  ["gap-07", "3.1", "Fertilizer use", "Fertilizer recommendation by qualified advisor", "Recommendations signed by a qualified agronomist.", "Luis Monterroso", "Compliant", "2026-09-02", "2027-03-02", "Signed recommendations", 10],
  ["gap-08", "3.2", "Fertilizer use", "Application records and calibration", "Spreader calibration and application logs maintained.", "Luis Monterroso", "Minor gap", "2026-09-26", "2026-12-26", "2 calibration certificates expired", 8],
  ["gap-09", "3.3", "Fertilizer use", "Storage of fertilizer", "Dedicated, ventilated, separated from agrochemicals and produce.", "Rodrigo Aguilar", "Compliant", "2026-07-30", "2027-01-30", "Warehouse audit", 10],
  ["gap-10", "4.1", "Irrigation & water", "Water source risk assessment", "Microbiological and chemical risk of irrigation water assessed yearly.", "Carolina Ajú", "In progress", "2026-08-05", "2026-12-05", "Q3 water samples pending", 7],
  ["gap-11", "4.2", "Irrigation & water", "Licensed abstraction volume", "Abstraction remains within licensed allocation.", "Carolina Ajú", "Major gap", "2026-10-28", "2026-11-30", "Finca La Esperanza at 104%", 6],
  ["gap-12", "4.3", "Irrigation & water", "Irrigation scheduling", "Scheduling based on crop demand and soil moisture.", "Luis Monterroso", "Compliant", "2026-09-11", "2027-03-11", "Scheduling dashboard", 8],
  ["gap-13", "5.1", "Crop protection (IPM)", "Integrated pest management plan", "Documented IPM plan with thresholds and monitoring.", "Luis Monterroso", "Compliant", "2026-08-22", "2027-02-22", "IPM plan 2026", 10],
  ["gap-14", "5.2", "Crop protection (IPM)", "Approved agrochemicals only", "Only registered products for the crop and market are used.", "Luis Monterroso", "Compliant", "2026-09-30", "2027-03-30", "Product register", 10],
  ["gap-15", "5.3", "Crop protection (IPM)", "Pre-harvest intervals respected", "PHI records verified before every harvest release.", "Sofía Barrios", "Minor gap", "2026-10-15", "2026-12-15", "1 lot released 2 days early", 9],
  ["gap-16", "5.4", "Crop protection (IPM)", "Pesticide container disposal", "Triple-rinse and certified collection program.", "Carolina Ajú", "In progress", "2026-09-08", "2026-12-08", "Collection contract renewal", 7],
  ["gap-17", "6.1", "Harvest & post-harvest", "Hygiene during harvest", "Hygiene rules, toilets and hand-washing facilities available.", "Luis Monterroso", "Compliant", "2026-08-12", "2027-02-12", "Field audit checklist", 9],
  ["gap-18", "6.2", "Harvest & post-harvest", "Transport vehicles clean and dedicated", "Vehicles cleaned and inspected before loading.", "Pablo Girón", "Compliant", "2026-09-19", "2027-03-19", "Vehicle inspection log", 10],
  ["gap-19", "6.3", "Harvest & post-harvest", "Burn-free harvest policy", "Green-cane harvest share meets internal target.", "Luis Monterroso", "In progress", "2026-04-30", "2026-12-30", "Green-cane share 71% (target 80%)", 6],
  ["gap-20", "7.1", "Worker health, safety & welfare", "Personal protective equipment", "PPE provided and replaced; usage audited.", "Luis Monterroso", "Compliant", "2026-09-04", "2027-03-04", "PPE issue log", 10],
  ["gap-21", "7.2", "Worker health, safety & welfare", "Training on safe handling", "Applicators and operators certified annually.", "Luis Monterroso", "Minor gap", "2026-10-07", "2026-12-07", "14 applicators due for renewal", 8],
  ["gap-22", "7.3", "Worker health, safety & welfare", "Fair contracts and social security", "All workers registered with IGSS and have written contracts.", "Rodrigo Aguilar", "Compliant", "2026-07-15", "2027-01-15", "IGSS payroll reports", 10],
  ["gap-23", "8.1", "Environment & biodiversity", "Riparian buffers", "Vegetated buffers along watercourses maintained.", "Carolina Ajú", "In progress", "2026-08-27", "2026-12-27", "Buffer survey 6/10 farms", 6],
  ["gap-24", "8.2", "Environment & biodiversity", "Waste management plan", "Segregation and disposal of farm waste.", "Carolina Ajú", "Compliant", "2026-09-22", "2027-03-22", "Waste manifests", 9],
  ["gap-25", "8.3", "Environment & biodiversity", "Energy and emissions monitoring", "Fuel and electricity use recorded per farm.", "Pablo Girón", "Not started", "2026-01-10", "2027-01-10", "Metering project in budget", 3],
  ["gap-26", "9.1", "Records & traceability", "Lot identification", "Every harvest lot has a unique ID linked to field and date.", "Pablo Girón", "Compliant", "2026-10-02", "2027-04-02", "Traceability module", 10],
  ["gap-27", "9.2", "Records & traceability", "Recall exercise", "Annual recall exercise completed within target time.", "Sofía Barrios", "Compliant", "2026-09-17", "2027-09-17", "Recall report 2026-09", 10],
  ["gap-28", "9.3", "Records & traceability", "Record retention (2 years minimum)", "Records are stored and retrievable.", "Sofía Barrios", "Compliant", "2026-08-09", "2027-02-09", "Document control audit", 10],
]);

export const statusOrder: ComplianceStatus[] = [
  "Compliant",
  "In progress",
  "Minor gap",
  "Major gap",
  "Not started",
];

export function statusCounts(items: ChecklistItem[]) {
  return statusOrder.map((status) => ({
    status,
    count: items.filter((i) => i.status === status).length,
  }));
}
