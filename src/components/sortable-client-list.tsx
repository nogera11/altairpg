import { type ReactNode } from "react";
import {
  DndContext, MouseSensor, TouchSensor, KeyboardSensor,
  closestCenter, useSensor, useSensors,
} from "@dnd-kit/core";
import {
  SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface ClientItem {
  id: string;
  clienteNombre: string;
}

function isControl(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest("button, a, input, textarea, select, [role=button], [data-no-card-drag]"));
}

function SortableClientCard({ item, children }: { item: ClientItem; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  return (
    <article
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="group"
      aria-label={item.clienteNombre}
      aria-roledescription="cliente movible"
      onMouseDown={(event) => { if (!isControl(event.target)) listeners?.["onMouseDown"]?.(event); }}
      onTouchStart={(event) => { if (!isControl(event.target)) listeners?.["onTouchStart"]?.(event); }}
      onKeyDown={(event) => { if (event.target === event.currentTarget) listeners?.["onKeyDown"]?.(event); }}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative touch-pan-y space-y-1.5 rounded-xl border border-border bg-card p-2 shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring ${isDragging ? "z-20 cursor-grabbing select-none shadow-lg ring-2 ring-primary" : "cursor-grab"}`}
    >
      {children}
    </article>
  );
}

export function SortableClientList<T extends ClientItem>({ items, onMove, children }: {
  items: readonly T[];
  onMove: (activeId: string, overId: string) => void;
  children: (item: T) => ReactNode;
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { delay: 350, tolerance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 350, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id) onMove(String(active.id), String(over.id));
      }}
      accessibility={{
        screenReaderInstructions: { draggable: "Presiona espacio para mover el cliente, usa las flechas y presiona espacio para soltarlo; Escape cancela." },
        announcements: {
          onDragStart: () => "Cliente seleccionado para mover.",
          onDragOver: ({ over }) => over ? `Posición ${items.findIndex((item) => item.id === over.id) + 1} de ${items.length}.` : undefined,
          onDragEnd: () => "Cliente soltado.",
          onDragCancel: () => "Movimiento cancelado.",
        },
      }}
    >
      <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {items.map((item) => <SortableClientCard key={item.id} item={item}>{children(item)}</SortableClientCard>)}
        </div>
      </SortableContext>
    </DndContext>
  );
}