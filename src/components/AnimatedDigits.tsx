import React, { useEffect, useState } from 'react';

interface AnimatedDigitsProps {
  value: string;
}

const DigitSlot = React.memo<{ char: string }>(({ char }) => {
  const [slot, setSlot] = useState<{ current: string; prev: string | null; tick: number }>({
    current: char,
    prev: null,
    tick: 0,
  });

  if (slot.current !== char) {
    setSlot({ current: char, prev: slot.current, tick: slot.tick + 1 });
  }

  useEffect(() => {
    if (slot.prev === null) return;
    const id = window.setTimeout(() => {
      setSlot((s) => (s.tick === slot.tick ? { ...s, prev: null } : s));
    }, 220);
    return () => window.clearTimeout(id);
  }, [slot.prev, slot.tick]);

  return (
    <span
      aria-hidden="true"
      className="relative inline-flex justify-center overflow-hidden py-[0.06em] -my-[0.06em]"
    >
      <span className="invisible select-none">{char}</span>
      {slot.prev !== null && (
        <span
          key={`out-${slot.tick}`}
          onAnimationEnd={() =>
            setSlot((s) => (s.tick === slot.tick ? { ...s, prev: null } : s))
          }
          className="absolute inset-0 flex items-center justify-center venergo-digit-exit pointer-events-none"
        >
          {slot.prev}
        </span>
      )}
      <span
        key={slot.tick === 0 ? 'init' : `in-${slot.tick}`}
        className={
          slot.tick === 0
            ? 'absolute inset-0 flex items-center justify-center'
            : 'absolute inset-0 flex items-center justify-center venergo-digit-enter'
        }
      >
        {slot.current}
      </span>
    </span>
  );
});

export const AnimatedDigits = React.memo<AnimatedDigitsProps>(({ value }) => {
  const chars = value.split('');

  return (
    <span className="inline-flex items-baseline tabular-nums" aria-label={value}>
      {chars.map((char, idx) =>
        char >= '0' && char <= '9' ? (
          <DigitSlot key={`pos-${idx}`} char={char} />
        ) : (
          <span key={`sep-${idx}`} aria-hidden="true" className="inline-block">
            {char}
          </span>
        )
      )}
    </span>
  );
});
