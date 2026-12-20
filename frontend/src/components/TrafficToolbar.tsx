import SourceSelector, { type TrafficMode } from './SourceSelector';
import { MonitorButton } from './MonitorButton';

type TrafficToolbarProps = {
  mode: TrafficMode;
  statusText: string;
  enabledCount: number;
  running: boolean;
  actionDisabled: boolean;
  actionLabel: string;
  onModeChange: (mode: TrafficMode) => void;
  onReplay: () => void;
};

export default function TrafficToolbar(props: TrafficToolbarProps) {
  return (
    <section class="rounded-[15px] border border-[#d3d7dc] bg-[#e7e9ec] px-[5px] pt-[5px] pb-[7px]" aria-label="Traffic controls">
      <div class="grid min-h-[78px] grid-cols-[263px_minmax(0,1fr)_143px_149px] rounded-[10px] border border-[#ced2d8] bg-white shadow-[0_3px_5px_#1b1f2424] max-[960px]:grid-cols-[210px_minmax(0,1fr)_93px_auto] max-[760px]:grid-cols-2">
        <SourceSelector value={props.mode} onChange={props.onModeChange} disabled={props.running} />
        <div class="flex min-w-0 flex-col justify-center gap-0.5 border-l border-[#e3e7eb] px-[19px] py-2.5 max-[960px]:px-3">
          <strong class="text-base leading-6 max-[760px]:text-[13px]">{props.mode.source}</strong>
          <span class="flex items-center gap-[7px] text-xs text-[#535f6a] before:size-1.5 before:shrink-0 before:rounded-full before:bg-[#566a79] before:content-[''] max-[760px]:text-[11px]" role="status">
            {props.statusText}
          </span>
        </div>
        <div class="flex min-w-0 flex-col justify-center gap-0.5 border-l border-[#e3e7eb] px-[19px] py-2.5 max-[960px]:px-3 max-[760px]:min-h-[51px] max-[760px]:border-t max-[760px]:border-l-0">
          <strong class="text-[13px]">Models</strong>
          <span class="text-xs text-[#535f6a]">{props.enabledCount} enabled</span>
        </div>
        <div class="flex items-center justify-center border-l border-[#e3e7eb] px-[15px] max-[760px]:min-h-[51px] max-[760px]:border-t max-[760px]:px-1">
          <MonitorButton
            class="h-[34px] min-w-[114px] rounded-[7px] border-[#cdd1d6] bg-white px-2.5 text-[13px] shadow-[0_2px_0_#d0d4d9] disabled:opacity-55"
            disabled={props.actionDisabled}
            data-cuelume-tap=""
            onClick={() => props.onReplay()}
          >
            <span
              class={props.running
                ? 'size-2 rounded-[1px] bg-[#303a43]'
                : 'size-0 border-y-4 border-y-transparent border-l-[6px] border-l-[#303a43]'}
              aria-hidden="true"
            />
            {props.actionLabel}
          </MonitorButton>
        </div>
      </div>
    </section>
  );
}
