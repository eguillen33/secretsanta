import { describe, it, expect } from 'vitest';
import { Groups, Participant } from '../types';
import { countGroupMembers, createGroup, deleteGroup, findGroupByName, renameGroup, validateGroupName } from './groups';

describe('groups', () => {
  const groups: Groups = {
    g1: { id: 'g1', name: 'Smith family' },
    g2: { id: 'g2', name: 'Jones' },
  };

  it('should find groups case-insensitively, ignoring surrounding spaces', () => {
    expect(findGroupByName(groups, '  SMITH family ')?.id).toBe('g1');
    expect(findGroupByName(groups, 'Smiths')).toBeUndefined();
  });

  it('should validate group names', () => {
    expect(validateGroupName(groups, '   ')).toBe('errors.groupNameEmpty');
    expect(validateGroupName(groups, 'jones')).toBe('errors.groupNameDuplicate');
    expect(validateGroupName(groups, 'Jones', 'g2')).toBeNull();
    expect(validateGroupName(groups, 'A#B')).toBe('errors.groupNameInvalid');
    expect(validateGroupName(groups, 'A!B')).toBe('errors.groupNameInvalid');
    expect(validateGroupName(groups, 'Work (2024)')).toBeNull();
  });

  it('should create and rename groups with trimmed names', () => {
    const { groups: created, group } = createGroup(groups, '  Work ');
    expect(created[group.id]).toEqual({ id: group.id, name: 'Work' });
    expect(Object.keys(created)).toHaveLength(3);

    expect(renameGroup(groups, 'g2', ' Jones clan ').g2).toEqual({ id: 'g2', name: 'Jones clan' });
  });

  it('should clear a deleted group from its members', () => {
    const participants: Record<string, Participant> = {
      a: { id: 'a', name: 'A', groupId: 'g1', rules: [] },
      b: { id: 'b', name: 'B', groupId: 'g2', rules: [] },
      c: { id: 'c', name: 'C', groupId: 'g1', rules: [] },
    };

    expect(countGroupMembers(participants, 'g1')).toBe(2);

    const result = deleteGroup(participants, groups, 'g1');
    expect(Object.keys(result.groups)).toEqual(['g2']);
    expect(result.participants.a).toEqual({ id: 'a', name: 'A', rules: [] });
    expect(result.participants.b.groupId).toBe('g2');
    expect(result.participants.c).not.toHaveProperty('groupId');
  });
});
