import { Fragment, type ReactNode } from 'react';

/** fmt() for sentences with links in them: rich('Text from the {tanzil}.', { tanzil: <a …/> }). */
export function rich(template: string, parts: Record<string, ReactNode>) {
  return template.split(/(\{\w+\})/).map((piece, i) => {
    const key = piece.match(/^\{(\w+)\}$/)?.[1];
    return <Fragment key={i}>{key && key in parts ? parts[key] : piece}</Fragment>;
  });
}
