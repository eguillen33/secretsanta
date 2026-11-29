import { CaretRight } from '@phosphor-icons/react';
import { Trans, useTranslation } from 'react-i18next';

const STEPS = ['participants', 'groups', 'rules', 'generate', 'links'] as const;

// Native <details> keeps it collapsed by default and keyboard accessible
export function HowItWorks() {
  const { t } = useTranslation();

  return (
    <details className="group rounded-lg bg-gray-50 p-4 text-gray-600">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-red-700 [&::-webkit-details-marker]:hidden">
        <CaretRight className="h-4 w-4 transition-transform group-open:rotate-90" weight="bold"/>
        {t('home.howItWorks.title')}
      </summary>
      <ol className="mt-3 list-decimal space-y-2 pl-6">
        {STEPS.map(step => (
          <li key={step}>
            <Trans i18nKey={`home.howItWorks.${step}`} components={{ b: <strong/> }}/>
          </li>
        ))}
      </ol>
    </details>
  );
}
