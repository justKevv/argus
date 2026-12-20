import type { JSX } from '@solidjs/web';

export function MonitorGuide(props: { axis: 'horizontal' | 'vertical'; class: string }) {
  return (
    <div
      aria-hidden="true"
      class={[
        'pointer-events-none absolute -z-10 bg-[radial-gradient(circle_at_center,#b6bfc8_0.6px,transparent_0.8px)]',
        props.axis === 'horizontal'
          ? 'left-1/2 h-0.5 w-screen -translate-x-1/2 bg-size-[5px_2px]'
          : 'w-0.5 bg-size-[2px_5px]',
        props.class,
      ]}
    />
  );
}

export function GuidedMonitorSection(props: { class?: string; children: JSX.Element }) {
  return (
    <div class={['relative', props.class]}>
      <MonitorGuide axis="horizontal" class="-top-1" />
      <MonitorGuide axis="horizontal" class="-bottom-1" />
      {props.children}
    </div>
  );
}
