import { Groups, Participant } from '../types';
import { useRef, useState } from 'react';
import { parseParticipantsText, ParseError, formatParticipantText } from '../utils/parseParticipants';
import { ArrowsClockwise } from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';

interface ParticipantsTextViewProps {
  participants: Record<string, Participant>;
  groups: Groups;
  onChangeParticipantsAndGroups: (newParticipants: Record<string, Participant>, newGroups: Groups) => void;
  onGeneratePairs: () => void;
}

export function ParticipantsTextView({ participants, groups, onChangeParticipantsAndGroups, onGeneratePairs }: ParticipantsTextViewProps) {
  const { t } = useTranslation();

  const [text, setText] = useState(() => formatParticipantText(participants, groups));
  const [error, setError] = useState<ParseError | null>(null);

  // Groups created from "#Group" while typing. Each keystroke re-parses, so typing "#Smith"
  // would otherwise leave "S", "Sm"... behind; these are dropped once nobody uses them.
  const autoCreatedGroupIds = useRef(new Set<string>());

  const handleChange = (newText: string) => {
    setText(newText);
    
    const result = parseParticipantsText(newText, participants, groups);
    if (result.ok) {
      setError(null);

      result.createdGroupIds.forEach(id => autoCreatedGroupIds.current.add(id));
      const usedGroupIds = new Set(Object.values(result.participants).map(p => p.groupId));
      const keptGroups = Object.fromEntries(
        Object.entries(result.groups).filter(([id]) => usedGroupIds.has(id) || !autoCreatedGroupIds.current.has(id))
      );

      onChangeParticipantsAndGroups(result.participants, keptGroups);
    } else {
      setError(result);
    }
  };

  return (
    <div className="relative space-y-2">
      <textarea
        className={`block w-full h-48 p-2 font-mono text-sm border rounded text-nowrap ${
          error ? 'border-red-500' : ''
        }`}
        value={text}
        onChange={e => handleChange(e.target.value)}
      />

      {error && (
        <div className="bg-red-100 text-red-700 text-sm p-2 rounded">
          {t('errors.line', { number: error.line })}: {t(error.key as any, error.values)}
        </div>
      )}

      <button
        type="button"
        onClick={onGeneratePairs}
        className="w-full bg-green-500 text-white p-2 rounded hover:bg-blue-600 flex items-center justify-center gap-2"
      >
        <ArrowsClockwise size={20} weight="bold" />
        {t('participants.generatePairs')}
      </button>
    </div>
  );
} 