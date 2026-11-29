import { Group, Groups, Participant } from '../types';

// Characters with a meaning in the text view, which group names can't contain
const RESERVED_CHARACTERS = /[!=#]/;

// Group names match case-insensitively and ignore surrounding spaces
export function normalizeGroupName(name: string): string {
  return name.trim().toLowerCase();
}

export function findGroupByName(groups: Groups, name: string): Group | undefined {
  const key = normalizeGroupName(name);
  return Object.values(groups).find(group => normalizeGroupName(group.name) === key);
}

export function validateGroupName(groups: Groups, name: string, exceptGroupId?: string): string | null {
  if (!name.trim()) {
    return 'errors.groupNameEmpty';
  }

  if (RESERVED_CHARACTERS.test(name)) {
    return 'errors.groupNameInvalid';
  }

  const existing = findGroupByName(groups, name);
  if (existing && existing.id !== exceptGroupId) {
    return 'errors.groupNameDuplicate';
  }

  return null;
}

export function createGroup(groups: Groups, name: string): { groups: Groups; group: Group } {
  const group = { id: crypto.randomUUID(), name: name.trim() };
  return { groups: { ...groups, [group.id]: group }, group };
}

export function renameGroup(groups: Groups, groupId: string, name: string): Groups {
  return { ...groups, [groupId]: { ...groups[groupId], name: name.trim() } };
}

// Deleting a group also clears it from its members
export function deleteGroup(
  participants: Record<string, Participant>,
  groups: Groups,
  groupId: string,
): { participants: Record<string, Participant>; groups: Groups } {
  const { [groupId]: _deleted, ...remainingGroups } = groups;

  const updatedParticipants = Object.fromEntries(
    Object.entries(participants).map(([id, participant]) => {
      if (participant.groupId !== groupId) {
        return [id, participant];
      }

      const { groupId: _cleared, ...rest } = participant;
      return [id, rest];
    }),
  );

  return { participants: updatedParticipants, groups: remainingGroups };
}

export function countGroupMembers(participants: Record<string, Participant>, groupId: string): number {
  return Object.values(participants).filter(p => p.groupId === groupId).length;
}
