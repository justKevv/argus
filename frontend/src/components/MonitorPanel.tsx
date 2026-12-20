import type { JSX } from '@solidjs/web';

type MonitorPanelProps = {
  title: string;
  titleId: string;
  class?: string;
  headingAside?: JSX.Element;
  children: JSX.Element;
};

export function MonitorPanel(props: MonitorPanelProps) {
  return (
    <section
      class={['min-w-0 rounded-[10px] border border-[#d8dde2] bg-white shadow-[0_1px_3px_#48546012]', props.class]}
      aria-labelledby={props.titleId}
    >
      <header class="flex h-[49px] shrink-0 items-center justify-between gap-2 px-4">
        <h2 class="text-[19px] leading-[30px] font-bold tracking-[-0.35px]" id={props.titleId}>{props.title}</h2>
        {props.headingAside}
      </header>
      {props.children}
    </section>
  );
}

export function MonitorPanelFooter(props: { class?: string; children: JSX.Element }) {
  return (
    <footer class={['flex min-h-8 items-center px-4 py-1 text-[11px] text-[#535f6a]', props.class]}>
      {props.children}
    </footer>
  );
}
