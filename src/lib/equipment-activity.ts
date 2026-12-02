type EquipmentActivity = { status: string; track_hour_meter?: boolean };

export function isEquipmentAvailable(equipment: EquipmentActivity, hasUrgentOrder = false): boolean {
  return (equipment.status === 'active' || equipment.status === 'inactive') && !hasUrgentOrder;
}

export function requiresMeterUpdate(equipment: EquipmentActivity): boolean {
  return equipment.status === 'active' && equipment.track_hour_meter !== false;
}

export function toggledEquipmentStatus(status: string, hasUrgentOrder: boolean): 'inactive' | 'maintenance' | 'active' {
  if (status !== 'inactive') return 'inactive';
  return hasUrgentOrder ? 'maintenance' : 'active';
}