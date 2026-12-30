// Renders assistant replies: paragraphs, "-"/"*"/"1." lists, **bold** and
// ## headings. Built from React elements only (never raw HTML), so reply text
// cannot inject markup.

function inline(text: string, key: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith('**') && p.endsWith('**') && p.length > 4 ? (
      <strong key={`${key}-${i}`} className="font-semibold text-text-primary">
        {p.slice(2, -2)}
      </strong>
    ) : (
      <span key={`${key}-${i}`}>{p}</span>
    ),
  );
}

export function RichText({ text }: { text: string }) {
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/);
  return (
    <div className="space-y-3 text-body text-text-secondary">
      {blocks.map((block, bi) => {
        const lines = block.split('\n').filter((l) => l.trim());
        if (!lines.length) return null;
        if (lines.every((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l))) {
          const ordered = /^\s*\d/.test(lines[0]);
          const items = lines.map((l, li) => (
            <li key={li}>{inline(l.replace(/^\s*([-*•]|\d+[.)])\s+/, ''), `${bi}-${li}`)}</li>
          ));
          return ordered ? (
            <ol key={bi} className="list-decimal space-y-1.5 pl-5 marker:text-text-muted">{items}</ol>
          ) : (
            <ul key={bi} className="list-disc space-y-1.5 pl-5 marker:text-brand-accent">{items}</ul>
          );
        }
        if (lines.length === 1 && /^#{1,4}\s+/.test(lines[0])) {
          return (
            <p key={bi} className="font-display text-[18px] text-text-primary">
              {lines[0].replace(/^#{1,4}\s+/, '')}
            </p>
          );
        }
        return (
          <p key={bi}>
            {lines.map((l, li) => (
              <span key={li}>
                {li > 0 ? <br /> : null}
                {inline(l.replace(/^#{1,4}\s+/, ''), `${bi}-${li}`)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
