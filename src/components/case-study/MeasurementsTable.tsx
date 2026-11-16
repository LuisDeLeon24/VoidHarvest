import { StateNotice } from "@/components/decision/StateNotice";
import { Badge } from "@/components/ui/Badge";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import type { CaseMeasurement, SamplingDesign } from "@/types/case-study";

function Pending() {
  return (
    <Badge tone="muted" className="border-dashed">
      Pending
    </Badge>
  );
}

/**
 * Shows recorded measurements when they exist. Until then it shows the planned
 * structure with every cell marked Pending. No numbers are invented.
 */
export function MeasurementsTable({
  design,
  measurements,
}: {
  design: SamplingDesign;
  measurements: CaseMeasurement[];
}) {
  const zones = Array.from({ length: design.zones }, (_, i) => i + 1);

  if (measurements.length > 0) {
    return (
      <TableWrap>
        <Table className="min-w-[640px]">
          <THead>
            <tr>
              <Th>Zone</Th>
              <Th>Point</Th>
              <Th>Depth</Th>
              <Th>Variable</Th>
              <Th numeric>Value</Th>
              <Th>Recorded</Th>
            </tr>
          </THead>
          <tbody>
            {measurements.map((m) => (
              <Tr key={m.id}>
                <Td>{m.zoneId}</Td>
                <Td>{m.pointId}</Td>
                <Td>{m.depthLabel ?? (m.depth === "30cm" ? "30 cm" : "Surface")}</Td>
                <Td>{m.variable}</Td>
                <Td numeric>{m.value === null ? "—" : `${m.value} ${m.unit}`}</Td>
                <Td>{m.recordedAt ?? "—"}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
    );
  }

  return (
    <div className="space-y-4">
      <StateNotice variant="empty" title="No measurements recorded yet">
        The visit is planned. When readings are taken, each of the {design.plannedReadings} cells below will be
        filled in with the value, time and any notes.
      </StateNotice>
      <TableWrap>
        <Table className="min-w-[560px]">
          <caption className="sr-only">Planned soil moisture measurements by zone and depth. All pending.</caption>
          <THead>
            <tr>
              <Th>Zone</Th>
              <Th numeric>Points planned</Th>
              <Th>Surface moisture</Th>
              <Th>30 cm moisture</Th>
            </tr>
          </THead>
          <tbody>
            {zones.map((z) => (
              <Tr key={z}>
                <Td className="font-medium text-ink">Zone {z}</Td>
                <Td numeric>{design.pointsPerZone}</Td>
                <Td>
                  <Pending />
                </Td>
                <Td>
                  <Pending />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
    </div>
  );
}
