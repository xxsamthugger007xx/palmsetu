type Props = {
  id?: string;
  eyebrow: string;
  heading: string;
  body?: string;
  align?: 'left' | 'center';
};

export function SectionHeading({ id, eyebrow, heading, body, align = 'center' }: Props) {
  const alignCls = align === 'center' ? 'mx-auto text-center' : '';
  return (
    <div className={`max-w-2xl ${alignCls}`} data-reveal>
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="mt-3 font-display text-[28px] leading-[34px] sm:text-display">
        {heading}
      </h2>
      {body ? <p className="mt-4 text-body text-text-secondary">{body}</p> : null}
    </div>
  );
}
