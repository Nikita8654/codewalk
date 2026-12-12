"use client";

type Props = { text: string };

export function NarrativeBox({ text }: Props) {
  return (
    <div className="narrative" key={text}>
      <p>{text || "Ready."}</p>
    </div>
  );
}
