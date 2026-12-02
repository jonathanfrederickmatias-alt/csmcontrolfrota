import { describe, expect, it } from 'vitest';
import { maintenanceSubmissionScope } from '@/lib/maintenance-submission';

describe('maintenance submission scope', () => {
  it('binds public maintenance submission to its equipment', () => {
    expect(maintenanceSubmissionScope('maintenance_requests', { equipment_id: 'asset-one' })).toEqual({ equipmentId: 'asset-one' });
  });
  it('does not change fuel or checklist submission authorization', () => {
    expect(maintenanceSubmissionScope('fuel_records', { equipment_id: 'asset-one' })).toBeNull();
    expect(maintenanceSubmissionScope('checklists', { equipment_id: 'asset-one' })).toBeNull();
  });
  it('does not manufacture a capability for a missing asset', () => {
    expect(maintenanceSubmissionScope('maintenance_requests', {})).toBeNull();
  });
});