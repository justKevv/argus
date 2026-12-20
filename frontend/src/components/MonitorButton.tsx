import type { JSX } from '@solidjs/web';
import { omit } from 'solid-js';

type MonitorButtonProps = Omit<JSX.IntrinsicElements['button'], 'type'> & {
  'data-cuelume-tap'?: string;
  'data-cuelume-toggle'?: string;
};

export function MonitorButton(props: MonitorButtonProps) {
  const attributes = omit(props, 'class', 'children');

  return (
    <button
      {...attributes}
      type="button"
      class={[
        'inline-flex items-center justify-center gap-[7px] whitespace-nowrap border font-semibold enabled:cursor-pointer enabled:active:translate-y-px enabled:active:shadow-none',
        props.class,
      ]}
    >
      {props.children}
    </button>
  );
}
