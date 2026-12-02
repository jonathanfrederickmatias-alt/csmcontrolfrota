import { describe, expect, it } from 'vitest';
import { isEquipmentAvailable, requiresMeterUpdate, toggledEquipmentStatus } from '@/lib/equipment-activity';

describe('equipment activity', () => {
  it('counts unused deactivated assets as available so an unblocked fleet is 100% available', () => {
    const fleet = [{ status: 'active' }, { status: 'inactive' }, { status: 'inactive' }];
    const available = fleet.filter(equipment => isEquipmentAvailable(equipment));
    expect(available.length / fleet.length * 100).toBe(100);
    expect(fleet.filter(equipment => !isEquipmentAvailable(equipment))).toHaveLength(0);
  });
  it('does not count a deactivated asset with an urgent maintenance block as available', () => {
    expect(isEquipmentAvailable({ status: 'inactive' }, true)).toBe(false);
    expect(isEquipmentAvailable({ status: 'maintenance' })).toBe(false);
  });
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