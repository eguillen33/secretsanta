export interface Rule {
  type: 'must' | 'mustNot';
  targetParticipantId: string;
}

export interface Participant {
  id: string;
  name: string;
  hint?: string;
  // People sharing a group never draw each other
  groupId?: string;
  rules: Rule[];
}

export type Participants = Record<string, Participant>;

export interface Group {
  id: string;
  name: string;
}

export type Groups = Record<string, Group>;

// New type for encrypted data
export interface ReceiverData {
  name: string;
  hint?: string;
}
