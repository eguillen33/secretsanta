import { Participant, Rule } from "../types";

export interface ValidationError {
  key: string;
  values?: Record<string, string>;
}

export function checkRules(rules: Rule[]): string | null {
  const mustRules = rules.filter(r => r.type === 'must');
  if (mustRules.length > 1) {
    return 'errors.multipleMustRules';
  } else if (mustRules.length === 1) {
    if (rules.some(r => r.type === 'mustNot' && r.targetParticipantId === mustRules[0].targetParticipantId)) {
      return 'errors.conflictingRules';
    }
  }

  return null;
}

// Groups match case-insensitively and ignore surrounding spaces
export function normalizeGroup(group?: string): string | undefined {
  const key = group?.trim().toLowerCase();
  return key ? key : undefined;
}

export function isSameGroup(a: Participant, b: Participant): boolean {
  const groupA = normalizeGroup(a.group);
  return groupA !== undefined && groupA === normalizeGroup(b.group);
}

export function generateGenerationHash(participants: Record<string, Participant>): string {
  // `group` is omitted from the JSON when unset, so hashes of group-less lists don't change
  return JSON.stringify(Object.values(participants).map(p => ({rules: p.rules, hint: p.hint, group: normalizeGroup(p.group)})));
}

export type GeneratedPairs = {
  hash: string;
  pairings: {
    giver: {id: string; name: string};
    receiver: {id: string; name: string};
  }[];
};

function buildCandidateReceivers(participants: Record<string, Participant>): Map<string, Set<string>> {
  const participantIds = Object.keys(participants);
  const candidateReceivers = new Map<string, Set<string>>();

  for (const giverId of participantIds) {
    const giver = participants[giverId];

    // Start with all participants except self and same-group members as potential receivers
    const candidates = new Set(participantIds.filter(id => id !== giverId && !isSameGroup(giver, participants[id])));

    // Handle MUST rules
    const mustRule = giver.rules.find(r => r.type === 'must');
    if (mustRule) {
      // If there's a MUST rule, this is the only possible receiver
      candidates.clear();
      candidates.add(mustRule.targetParticipantId);
    } else {
      // Remove MUST NOT targets from candidates
      giver.rules
        .filter(r => r.type === 'mustNot')
        .forEach(r => candidates.delete(r.targetParticipantId));
    }

    candidateReceivers.set(giverId, candidates);
  }

  return candidateReceivers;
}

// Detects configurations that can never produce valid pairings
export function validateParticipants(participants: Record<string, Participant>): ValidationError | null {
  const list = Object.values(participants);

  for (const participant of list) {
    const ruleError = checkRules(participant.rules);
    if (ruleError) {
      return { key: ruleError, values: { name: participant.name } };
    }

    if (participant.name.includes('#')) {
      return { key: 'errors.hashInName', values: { name: participant.name } };
    }
  }

  // Each group member needs a receiver outside the group, so a group can hold at most half the participants
  const groups = new Map<string, Participant[]>();
  for (const participant of list) {
    const key = normalizeGroup(participant.group);
    if (key) {
      groups.set(key, [...(groups.get(key) ?? []), participant]);
    }
  }

  for (const members of groups.values()) {
    if (members.length * 2 > list.length) {
      return {
        key: 'errors.groupTooLarge',
        values: { group: members[0].group!.trim(), count: String(members.length), total: String(list.length) },
      };
    }
  }

  for (const participant of list) {
    const mustRule = participant.rules.find(r => r.type === 'must');
    const target = mustRule && participants[mustRule.targetParticipantId];
    if (target && isSameGroup(participant, target)) {
      return { key: 'errors.mustRuleInGroup', values: { name: participant.name, target: target.name } };
    }
  }

  for (const [giverId, candidates] of buildCandidateReceivers(participants)) {
    if (candidates.size === 0) {
      return { key: 'errors.noValidReceivers', values: { name: participants[giverId].name } };
    }
  }

  return null;
}

export function generatePairs(participants: Record<string, Participant>): GeneratedPairs | null {
  const participantIds = Object.keys(participants);

  if (participantIds.length < 2) {
    return null;
  }

  if (validateParticipants(participants)) {
    return null;
  }

  // Initialize candidate receivers for each giver
  const initialCandidateReceivers = buildCandidateReceivers(participants);

  // Find next giver with fewest options
  const findNextGiver = (candidateReceivers: Map<string, Set<string>>): string | null => {
    let minOptions = Infinity;
    let result: string | null = null;

    for (const [giverId, candidates] of candidateReceivers) {
      if (candidates.size < minOptions) {
        minOptions = candidates.size;
        result = giverId;
      }
    }

    return result;
  };

  pairingGenerations:
  for (let t = 0; t < 10; t++) {
    // Generate pairings
    const finalPairs = new Map<string, string>();
    const candidateReceivers = structuredClone(initialCandidateReceivers);

    while (candidateReceivers.size > 0) {
      const giverId = findNextGiver(candidateReceivers);
      if (!giverId) break;

      const candidates = candidateReceivers.get(giverId)!;
      if (candidates.size === 0) {
        continue pairingGenerations; // No valid receivers left for this giver
      }

      // Randomly select a receiver from candidates
      const receiverId = Array.from(candidates)[Math.floor(Math.random() * candidates.size)];
      finalPairs.set(giverId, receiverId);

      // Remove this receiver as an option for all remaining givers
      candidateReceivers.delete(giverId);
      for (const candidates of candidateReceivers.values()) {
        candidates.delete(receiverId);
      }
    }

    if (finalPairs.size !== participantIds.length) {
      continue pairingGenerations; // Not everyone got paired
    }

    const pairings = Array.from(finalPairs).map(([giverId, receiverId]) => ({
      giver: {
        id: giverId,
        name: participants[giverId].name
      },
      receiver: {
        id: receiverId,
        name: participants[receiverId].name
      }
    }));

    return {
      hash: generateGenerationHash(participants),
      pairings
    };
  }

  return null;
}
