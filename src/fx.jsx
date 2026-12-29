// Link words that roll over under the cursor.
import React from 'react';

export function Roll({children}){
  return <span className="roll"><span className="unseen">{children}</span>
    <span aria-hidden="true">{[...children].map((c, i) => <span key={i} className="roll-char" style={{'--i': i}} data-char={c === ' ' ? ' ' : c}>{c === ' ' ? ' ' : c}</span>)}</span></span>;
}
