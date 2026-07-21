import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field, TextInput, Btn, EmptyState } from "./ui";

export default function CarsTab({ cars, addCar, updateCar, deleteCar }) {
  const [showNew, setShowNew] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>Cars</h1>
        <Btn variant="primary" onClick={() => setShowNew((v) => !v)}><Plus size={16} /> Add Car</Btn>
      </div>

      <p className="text-xs text-[#565C66]">
        The colour you set here is what shows on the Car Prep page's split buttons — each car gets its
        own zone until its checklist item is done, then that zone turns green. Left-to-right zone order
        follows the order cars are added below.
      </p>

      {showNew && <NewCarForm onCancel={() => setShowNew(false)} onSave={async (c) => { await addCar(c); setShowNew(false); }} />}

      {cars.length === 0 && !showNew && <EmptyState text="No cars added yet." />}

      <div className="flex flex-col gap-2">
        {cars.map((c) => (
          <CarRow key={c.id} car={c} updateCar={updateCar} deleteCar={deleteCar} />
        ))}
      </div>
    </div>
  );
}

function NewCarForm({ onCancel, onSave, initial }) {
  const [name, setName] = useState(initial?.name || "");
  const [color, setColor] = useState(initial?.color || "#E10600");

  return (
    <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-4 flex flex-col gap-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Car name">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Car 1 / #22 / Blue Car" />
        </Field>
        <Field label="Colour">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-9 w-14 rounded-md border border-[#2A2F36] bg-[#0B0E11] cursor-pointer"
            />
            <span className="text-xs text-[#8B929C] font-mono">{color}</span>
          </div>
        </Field>
      </div>
      <div className="flex gap-2 justify-end">
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        <Btn variant="primary" onClick={() => { if (!name.trim()) return; onSave({ name: name.trim(), color }); }}>Save Car</Btn>
      </div>
    </div>
  );
}

function CarRow({ car, updateCar, deleteCar }) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <NewCarForm
        initial={car}
        onCancel={() => setEditing(false)}
        onSave={async (c) => { await updateCar(car.id, c); setEditing(false); }}
      />
    );
  }

  return (
    <div className="flex items-center justify-between bg-[#0B0E11] border border-[#2A2F36] rounded-md px-3 py-2.5">
      <div className="flex items-center gap-3">
        <span className="w-5 h-5 rounded-full border border-[#2A2F36]" style={{ backgroundColor: car.color }} />
        <span className="text-sm font-medium">{car.name}</span>
        <span className="text-[11px] text-[#565C66] font-mono">{car.color}</span>
      </div>
      <div className="flex items-center gap-1">
        <Btn variant="ghost" onClick={() => setEditing(true)}>Edit</Btn>
        <Btn variant="ghost" onClick={() => deleteCar(car.id)}><Trash2 size={14} className="text-[#E10600]" /></Btn>
      </div>
    </div>
  );
}
