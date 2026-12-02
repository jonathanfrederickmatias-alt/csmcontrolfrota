import { describe, expect, it } from 'vitest';
import { requiresMeterUpdate, toggledEquipmentStatus } from '@/lib/equipment-activity';

describe('equipment activity', () => {
  it('excludes deactivated equipment and vehicles from stale meter counts', () => {
    expect([{ status: 'inactive' }, { status: 'inactive' }, { status: 'active' }].filter(requiresMeterUpdate)).toEqual([{ status: 'active' }]);
  });
  it('deactivates without deleting the asset', () => {
    expect(toggledEquipmentStatus('active', false)).toBe('inactive');
    expect(toggledEquipmentStatus('maintenance', true)).toBe('inactive');
  });
  it('reactivates while retaining an urgent order release block', () => {
    expect(toggledEquipmentStatus('inactive', true)).toBe('maintenance');
    expect(toggledEquipmentStatus('inactive', false)).toBe('active');
  });
});