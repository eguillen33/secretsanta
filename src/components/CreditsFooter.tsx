import { Trans } from 'react-i18next';

// Attribution to the original project, shown at the bottom of every page
export function CreditsFooter({ className = 'text-gray-500' }: { className?: string }) {
  return (
    <footer className={`px-4 pb-3 pt-1 text-center text-xs ${className}`}>
      <Trans
        i18nKey="footer.credits"
        components={{
          repoLink: <a className="underline hover:opacity-80" href="https://github.com/arcanis/secretsanta" target="_blank" rel="noopener noreferrer"/>,
        }}
      />
    </footer>
  );
}
