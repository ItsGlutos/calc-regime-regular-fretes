'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText as GSAPSplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, GSAPSplitText, useGSAP);

export interface SplitTextProps {
  text: string;
  className?: string;
  delay?: number;
  duration?: number;
  ease?: string;
  splitType?: 'chars' | 'words' | 'lines' | 'words, chars';
  threshold?: number;
  rootMargin?: string;
  tag?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span';
  textAlign?: CSSProperties['textAlign'];
  staggerFrom?: 'start' | 'center' | 'end' | 'edges' | 'random';
  mask?: boolean;
  effect?: 'rise' | 'fade' | 'blur';
  trigger?: 'view' | 'load';
  onLetterAnimationComplete?: () => void;
}

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const fontsAreLoaded = (): boolean =>
  typeof document !== 'undefined' && (!document.fonts || document.fonts.status === 'loaded');

const SplitText = ({
  text,
  className = '',
  delay = 45,
  duration = 0.9,
  ease = 'power3.out',
  splitType = 'words',
  threshold = 0.1,
  rootMargin = '-60px',
  textAlign = 'left',
  tag = 'p',
  staggerFrom = 'start',
  mask = false,
  effect = 'rise',
  trigger = 'load',
  onLetterAnimationComplete
}: SplitTextProps) => {
  const ref = useRef<HTMLElement>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onLetterAnimationComplete);
  const [fontsLoaded, setFontsLoaded] = useState(fontsAreLoaded);
  const [ready, setReady] = useState(false);

  useIsoLayoutEffect(() => {
    onCompleteRef.current = onLetterAnimationComplete;
  });

  useEffect(() => {
    if (fontsLoaded) return undefined;
    let active = true;
    document.fonts.ready.then(() => {
      if (active) setFontsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [fontsLoaded]);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || !text || !fontsLoaded) return;
      if (!fontsAreLoaded()) {
        setFontsLoaded(false);
        return;
      }

      const finish = () => {
        if (completedRef.current) return;
        completedRef.current = true;
        onCompleteRef.current?.();
      };

      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        setReady(true);
        finish();
        return;
      }

      const unit: 'chars' | 'words' | 'lines' = splitType.includes('chars')
        ? 'chars'
        : splitType.includes('words')
          ? 'words'
          : 'lines';
      const startPct = (1 - threshold) * 100;
      const marginMatch = /^(-?\d+(?:\.\d+)?)(px|em|rem|%)?$/.exec(rootMargin);
      const marginValue = marginMatch ? parseFloat(marginMatch[1]) : 0;
      const marginUnit = marginMatch ? marginMatch[2] || 'px' : 'px';
      const sign =
        marginValue === 0 ? '' : marginValue < 0 ? `-=${Math.abs(marginValue)}${marginUnit}` : `+=${marginValue}${marginUnit}`;
      const start = `top ${startPct}%${sign}`;

      const look =
        effect === 'fade'
          ? { from: { opacity: 0 }, to: { opacity: 1 }, ease: 'power2.out' }
          : effect === 'blur'
            ? { from: { opacity: 0, filter: 'blur(10px)' }, to: { opacity: 1, filter: 'blur(0px)' }, ease: 'power2.out' }
            : { from: { opacity: 0, yPercent: 110 }, to: { opacity: 1, yPercent: 0 }, ease };

      let pieces: Element[] = [];
      new GSAPSplitText(el, {
        type: splitType,
        smartWrap: true,
        autoSplit: splitType === 'lines',
        mask: mask ? unit : undefined,
        linesClass: 'split-line',
        wordsClass: 'split-word',
        charsClass: 'split-char',
        reduceWhiteSpace: false,
        onSplit: self => {
          pieces = [self[unit], self.chars, self.words, self.lines].find(list => list.length) || [];
          const order = gsap.utils.distribute({ each: delay / 1000, from: staggerFrom });
          const tween = gsap.fromTo(
            pieces,
            { ...look.from, willChange: 'transform, opacity' },
            {
              ...look.to,
              duration,
              ease: look.ease,
              stagger: order,
              scrollTrigger:
                trigger === 'load'
                  ? undefined
                  : { trigger: el, start, once: true, fastScrollEnd: true, anticipatePin: 0.4 },
              onComplete: () => {
                gsap.set(pieces, { clearProps: 'transform,opacity,filter,willChange' });
                finish();
              }
            }
          );
          return tween;
        }
      });

      setReady(true);
    },
    {
      dependencies: [text, delay, duration, ease, splitType, threshold, rootMargin, staggerFrom, mask, effect, trigger, fontsLoaded],
      scope: ref as React.RefObject<HTMLElement>,
      revertOnUpdate: true
    }
  );

  const Tag = tag;

  return (
    <Tag
      ref={ref as React.Ref<never>}
      className={`split-parent ${className}`}
      style={{
        textAlign,
        display: 'block',
        whiteSpace: 'normal',
        wordWrap: 'break-word',
        visibility: ready ? undefined : 'hidden'
      }}
    >
      {text}
    </Tag>
  );
};

export default SplitText;
