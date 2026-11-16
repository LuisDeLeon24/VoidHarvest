"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Icon } from "@/components/ui/Icon";
import { priorityHints, priorityLabels, rankWeights } from "@/lib/demo/rankScenarios";
import { cn } from "@/lib/utils";
import type { PriorityKey, PriorityOrder } from "@/types/decision";

function isPriorityOrder(ids: string[]): ids is PriorityOrder {
  return ids.length === 3 && ids.every((id) => id === "water" || id === "income" || id === "soil");
}

function SortableRow({
  id,
  index,
  weight,
  onMove,
}: {
  id: PriorityKey;
  index: number;
  weight: number;
  onMove: (index: number, delta: -1 | 1) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-3 border-b border-sand-200/80 bg-surface-base py-3 last:border-b-0",
        isDragging && "relative z-10 bg-surface-raised shadow-soft-sm",
      )}
    >
      <button
        type="button"
        className="focus-ring -ml-1 flex h-10 w-10 shrink-0 cursor-grab items-center justify-center text-ink-soft active:cursor-grabbing touch-none"
        aria-label={`Drag to reorder ${priorityLabels[id]}`}
        {...attributes}
        {...listeners}
      >
        <Icon name="grip" className="h-5 w-5" />
      </button>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-ink text-[13px] font-medium tabular-nums text-white" aria-hidden>
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium text-ink">{priorityLabels[id]}</p>
        <p className="text-[12.5px] leading-snug text-ink-soft">{priorityHints[id]}</p>
      </div>
      <div className="flex shrink-0 flex-col">
        <button
          type="button"
          onClick={() => onMove(index, -1)}
          disabled={index === 0}
          aria-label={`Move ${priorityLabels[id]} up`}
          className="focus-ring rounded p-1 text-ink hover:bg-sand-100 disabled:opacity-30"
        >
          <Icon name="chevron-down" className="h-4 w-4 rotate-180" />
        </button>
        <button
          type="button"
          onClick={() => onMove(index, 1)}
          disabled={index === 2}
          aria-label={`Move ${priorityLabels[id]} down`}
          className="focus-ring rounded p-1 text-ink hover:bg-sand-100 disabled:opacity-30"
        >
          <Icon name="chevron-down" className="h-4 w-4" />
        </button>
      </div>
      <div className="w-14 shrink-0 text-right sm:w-16">
        <p className="text-[18px] font-light tabular-nums leading-none text-ink">{Math.round(weight * 100)}%</p>
        <p className="mt-0.5 text-[11px] text-ink-muted">weight</p>
      </div>
    </li>
  );
}

/** Shared priority drag list for Compare and the farm setup wizard. Demo weights only. */
export function PriorityOrderList({
  order,
  onChange,
  className,
}: {
  order: PriorityOrder;
  onChange: (order: PriorityOrder) => void;
  className?: string;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = order.indexOf(active.id as PriorityKey);
    const newIndex = order.indexOf(over.id as PriorityKey);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove([...order], oldIndex, newIndex);
    if (isPriorityOrder(next)) onChange(next);
  }

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target > 2) return;
    const next = arrayMove([...order], index, target);
    if (isPriorityOrder(next)) onChange(next);
  }

  return (
    <div className={className}>
      <p className="mb-3 text-[13px] leading-relaxed text-ink-soft">
        Drag to reorder. First place counts most ({Math.round(rankWeights[0] * 100)}% / {Math.round(rankWeights[1] * 100)}% /{" "}
        {Math.round(rankWeights[2] * 100)}%). Demonstration weights only.
      </p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <ol className="hairline-t" aria-label="Priority order, most important first">
            {order.map((key, i) => (
              <SortableRow key={key} id={key} index={i} weight={rankWeights[i]} onMove={move} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}
