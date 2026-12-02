/** Public maintenance requests carry the same asset capability as QR reads. */
export function maintenanceSubmissionScope(table: string, payload: Record<string, unknown>): { equipmentId: string } | null {
  if (table !== 'maintenance_requests' || typeof payload.equipment_id !== 'string') return null;
  return { equipmentId: payload.equipment_id };
}