import type { JSX } from '@solidjs/web';
import { For, Show } from 'solid-js';

type MonitorTableProps = {
  columns: { label: string; widthClass?: string }[];
  class?: string;
  headingClass?: string;
  bodyClass?: string;
  hasRows: boolean;
  emptyMessage: string;
  children: JSX.Element;
};

export function MonitorTable(props: MonitorTableProps) {
  return (
    <table class={[
      'w-full table-fixed border-collapse text-left tabular-nums [&_td]:px-2 [&_th]:px-2 [&_:is(th,td):first-child]:pl-4 [&_:is(th,td):last-child]:pr-4',
      props.class,
    ]}>
      <colgroup>
        <For each={props.columns}>{(column) => <col class={column.widthClass} />}</For>
      </colgroup>
      <thead class={['border-b border-[#e2e6ea] bg-[#fbfcfd] text-[11px] font-semibold text-[#535f6a] [&_th]:h-[32px]', props.headingClass]}>
        <tr>
          <For each={props.columns}>{(column) => <th scope="col">{column.label}</th>}</For>
        </tr>
      </thead>
      <tbody class={['text-[13px] [&_td]:h-[39px] [&_td]:border-b [&_td]:border-[#edf0f2]', props.bodyClass]}>
        <Show when={props.hasRows} fallback={
          <tr><td class="h-[100px]! text-left! text-[#535f6a]" colspan={props.columns.length}>{props.emptyMessage}</td></tr>
        }>
          {props.children}
        </Show>
      </tbody>
    </table>
  );
}
