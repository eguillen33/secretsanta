import { Check, Copy } from "@phosphor-icons/react";
import { t } from "i18next";
import { useState } from "react";
import { copyText } from "../utils/clipboard";

interface CopyButtonProps {
  textToCopy: string | (() => Promise<string>);
  className?: string;
  children?: React.ReactNode;
}

export function CopyButton({ textToCopy, className = "", children }: CopyButtonProps) {
  const [isCopied, setIsCopied] = useState(false);
  // Shown when the browser blocks every clipboard API, so the link can still be copied by hand
  const [manualText, setManualText] = useState<string | null>(null);

  const handleCopy = async () => {
    const getText = typeof textToCopy === 'function'
      ? textToCopy
      : () => Promise.resolve(textToCopy);

    // Generate the text once: encrypted links differ on every call
    const text = getText();

    if (await copyText(() => text)) {
      setManualText(null);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } else {
      console.error('Failed to copy: the browser blocked clipboard access');
      setManualText(await text);
    }
  };

  return (
    <div className="space-y-1">
      <button
        onClick={handleCopy}
        className={`${className} relative w-full`}
      >
        <span className={`
          absolute inset-0 flex items-center justify-center gap-2
          transition-all duration-300 
          ${isCopied ? 'opacity-100 transform translate-y-0' : 'opacity-0 transform -translate-y-2'}
        `}>
          <Check size={20} weight="bold" />
          {t('links.linkCopied')}
        </span>
        
        <span className={`
          flex items-center justify-center gap-2
          transition-all duration-300
          ${isCopied ? 'opacity-0 transform translate-y-2' : 'opacity-100 transform translate-y-0'}
        `}>
          <Copy size={20} weight="bold" />
          {children}
        </span>
      </button>

      {manualText !== null && (
        <div className="space-y-1">
          <p className="text-xs text-red-700">{t('links.copyManually')}</p>
          <input
            type="text"
            readOnly
            value={manualText}
            aria-label={t('links.copyManually')}
            onFocus={e => e.currentTarget.select()}
            ref={input => input?.select()}
            className="w-full p-2 border rounded text-xs font-mono"
          />
        </div>
      )}
    </div>
  );
}
