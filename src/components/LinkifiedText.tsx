import { splitLinks } from '../utils/linkify';

// Renders text as-is, with http(s) URLs turned into links that open in a new tab
export function LinkifiedText({ text }: { text: string }) {
  return <>
    {splitLinks(text).map((part, index) => part.type === 'link'
      ? <a key={index} href={part.href} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline break-all hover:text-blue-800">{part.value}</a>
      : <span key={index}>{part.value}</span>)}
  </>;
}
