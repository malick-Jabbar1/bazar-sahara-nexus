import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import type { Shift } from "@/lib/shiftClose";

/** Stored under the store prefix, so Backup & Restore and store reset already cover it. */
export const SHIFTS_KEY = "bazar-sahara-shifts";
export const shiftStorage = {
  getAll(): Shift[] {
    const raw = storeDeviceStorage.getItem(SHIFTS_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error("Shift records could not be read. Restore a valid backup.");
    return data;
  },
  current(): Shift | undefined { return shiftStorage.getAll().find(s => !s.closedAt); },
  write(shifts: Shift[]) {
    try { storeDeviceStorage.setItem(SHIFTS_KEY, JSON.stringify(shifts)); }
    catch { throw new Error("Could not save the shift on this device. Nothing was changed."); }
  },
  open(shift: Shift) {
    const all = shiftStorage.getAll();
    if (all.some(s => !s.closedAt)) throw new Error("A shift is already open on this device. Close it first.");
    shiftStorage.write([...all, shift]);
  },
  /** Only the open shift can change; a closed report is never rewritten. */
  replaceOpen(next: Shift) {
    const all = shiftStorage.getAll();
    const index = all.findIndex(s => s.id === next.id);
    if (index < 0) throw new Error("This shift was not found on this device.");
    if (all[index].closedAt) throw new Error("This shift is already closed and cannot be changed.");
    const copy = [...all]; copy[index] = next;
    shiftStorage.write(copy);
  },
};
