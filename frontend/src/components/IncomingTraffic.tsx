import { For, Show, createMemo } from 'solid-js';
import { WINDOW_SIZE, byteCount, captureDate, captureTime, endpoint, protocolName, type Flow } from '../replay';
import { MonitorPanel, MonitorPanelFooter } from './MonitorPanel';
import { MonitorTable } from './MonitorTable';

type IncomingTrafficProps = {
  replayMode: boolean;
  flows: { id: number; flow: Flow }[];
  received: number;
  inWindow: number;
};

const windowSteps = Array.from({ length: WINDOW_SIZE }, (_, index) => index);

const columns = [
  { label: 'Time', widthClass: 'w-[18.8%]' },
  { label: 'Source', widthClass: 'w-[22.8%]' },
  { label: 'Destination', widthClass: 'w-[25.5%]' },
  { label: 'Protocol', widthClass: 'w-[17%]' },
  { label: 'Bytes' },
];

export default function IncomingTraffic(props: IncomingTrafficProps) {
  const latestDate = createMemo(() => props.replayMode ? captureDate(props.flows[0]?.flow.Timestamp ?? null) : '');
  const hasTraffic = createMemo(() => props.replayMode && props.flows.length > 0);

  return (
    <MonitorPanel
      title="Incoming traffic"
      titleId="traffic-title"
      class="flex min-h-[310px] flex-col"
      headingAside={<span class="text-xs font-semibold whitespace-nowrap text-[#5b6168]">{latestDate()}</span>}
    >
      <div class="flex-1 overflow-x-auto">
        <MonitorTable
          columns={columns}
          class="min-w-[460px] [&_:is(th,td):last-child]:text-right"
          hasRows={hasTraffic()}
          emptyMessage={props.replayMode ? 'Start a replay to see incoming traffic.' : 'No traffic source connected.'}
        >
          <For each={props.flows}>
            {({ flow }, index) => (
              <tr class={{ 'relative isolate [&_td:first-child]:font-semibold': index() === 0 }}>
                <td>
                  <Show when={index() === 0}>
                    <span
                      aria-hidden="true"
                      class="pointer-events-none absolute inset-x-[6px] inset-y-[2px] -z-10 rounded-[5px] border border-[#d1dbe4] bg-linear-to-b from-[#f5f8fb] to-[#e7edf3] shadow-[0_1px_2px_#4452621c]"
                    >
                      <span class="absolute inset-y-[6px] -left-px w-0.5 rounded-full bg-[#697d8f]" />
                    </span>
                  </Show>
                  {captureTime(flow.Timestamp)}
                </td>
                <td>{endpoint(flow, 'source') || '—'}</td>
                <td>{endpoint(flow, 'destination') || '—'}</td>
                <td class="text-[#535f6a]">{protocolName(flow.Protocol)}</td>
                <td>{byteCount(flow)}</td>
              </tr>
            )}
          </For>
        </MonitorTable>
      </div>
      <MonitorPanelFooter class="min-h-[31px]! justify-between gap-2.5 border-t border-[#edf0f2] py-[3px]! max-[760px]:flex-wrap max-[760px]:px-2.5">
        <span>{props.replayMode && props.received ? `Latest ${props.flows.length} of ${props.received} flows` : 'No flows received'}</span>
        <div
          class="flex min-h-[23px] w-[251px] max-w-full items-center justify-between gap-[9px] rounded-full border border-[#e0e5e8] bg-linear-to-b from-[#eceff2] to-[#f7f8fa] px-[10px] py-0.5 whitespace-nowrap text-[#26313a] tabular-nums"
          role="progressbar"
          aria-label="Current window"
          aria-valuemin={0}
          aria-valuemax={WINDOW_SIZE}
          aria-valuenow={props.replayMode ? props.inWindow : 0}
        >
          <strong>Current window</strong>
          <span class="flex gap-[2.2px]" aria-hidden="true">
            <For each={windowSteps}>
              {(step) => <i class={['h-1 w-1.5 rounded-[1.5px]', props.replayMode && step < props.inWindow
                ? 'bg-linear-to-b from-[#687582] to-[#394650]'
                : 'bg-[#dce3e9]']} />}
            </For>
          </span>
          <span>{props.replayMode ? props.inWindow : 0} / {WINDOW_SIZE}</span>
        </div>
      </MonitorPanelFooter>
    </MonitorPanel>
  );
}
