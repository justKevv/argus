import { play } from 'cuelume';
import { For, createSignal } from 'solid-js';

export const trafficModes = [
  { id: 'replay', title: 'Replay', source: 'CSE-CIC-IDS2018' },
  { id: 'simulation', title: 'Simulation', source: 'Synthetic traffic' },
  { id: 'live', title: 'Live', source: 'Live traffic' },
] as const;

export type TrafficMode = (typeof trafficModes)[number];

type SourceSelectorProps = {
  value: TrafficMode;
  disabled: boolean;
  onChange: (mode: TrafficMode) => void;
};

const detentPositions = ['left-0', 'left-1/2', 'left-full'] as const;
const lastDetent = trafficModes.length - 1;
const snapRadiusPx = 8;
const dragResistancePx = 6;

export default function SourceSelector(props: SourceSelectorProps) {
  const [dragPosition, setDragPosition] = createSignal<number>();
  const [animateSelection, setAnimateSelection] = createSignal(false);
  let rail!: HTMLDivElement;
  let drag: { pointerId: number; originX: number; stepWidth: number } | undefined;

  const selectedPosition = () => trafficModes.indexOf(props.value) / lastDetent;
  const thumbPosition = () => (dragPosition() ?? selectedPosition()) * 100;

  function pickUp(event: PointerEvent) {
    if (props.disabled || event.button !== 0 || drag) return;
    const thumb = event.currentTarget as HTMLDivElement;
    const bounds = rail.getBoundingClientRect();
    if (!bounds.width) return;
    const thumbBounds = thumb.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      originX: bounds.left + event.clientX - (thumbBounds.left + thumbBounds.width / 2),
      stepWidth: bounds.width / lastDetent,
    };
    thumb.setPointerCapture(event.pointerId);
    setDragPosition(selectedPosition());
  }

  function moveThumb(event: PointerEvent) {
    if (drag?.pointerId !== event.pointerId) return;
    const position = Math.max(0, Math.min(lastDetent, (event.clientX - drag.originX) / drag.stepWidth));
    const nearestDetent = Math.round(position);
    const distance = position - nearestDetent;
    const distancePx = Math.abs(distance) * drag.stepWidth;

    // Pull toward each stop without a jump at the midpoint between stops.
    const resistance = Math.min(dragResistancePx / drag.stepWidth, 0.1);
    const resistedDistance = distance - Math.sin(2 * Math.PI * distance) * resistance;
    const movement = distancePx <= snapRadiusPx ? 0 : Math.min(1, distancePx / (2 * snapRadiusPx));
    setDragPosition((nearestDetent + resistedDistance * movement) / lastDetent);
    return nearestDetent;
  }

  function cancelDrag(event: PointerEvent) {
    if (drag?.pointerId !== event.pointerId) return;
    drag = undefined;
    setAnimateSelection(false);
    setDragPosition(undefined);
  }

  function chooseMode(mode: TrafficMode) {
    if (props.disabled || props.value.id === mode.id) return;
    const direction = trafficModes.indexOf(mode) > trafficModes.indexOf(props.value) ? 'forward' : 'back';
    props.onChange(mode);
    play('select', { emphasis: 'subtle', direction });
  }

  function dropThumb(event: PointerEvent) {
    const detent = moveThumb(event);
    if (detent === undefined) return;
    cancelDrag(event);
    chooseMode(trafficModes[detent]);
  }

  return (
    <fieldset class="flex min-w-0 items-center justify-center" disabled={props.disabled}>
      <legend class="sr-only">Traffic mode</legend>
      <div class="relative h-[70px] w-[229px] max-w-full">
        <div
          class="pointer-events-none absolute top-[18px] right-[7.42%] left-[7.86%] h-[18px] rounded-full border border-[#cbd2d9] bg-linear-to-b from-[#d8dde2] to-[#eff1f4]"
          aria-hidden="true"
        >
          <span class="absolute inset-x-[9px] top-[7px] h-px bg-[#a8b1ba]" />
        </div>

        <div ref={rail} class="absolute top-[26.5px] right-[13.76%] left-[12.88%]">
          <For each={trafficModes}>
            {(option, index) => (
              <>
                <label
                  class={`absolute top-0 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center ${detentPositions[index()]}`}
                >
                  <input
                    class="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
                    type="radio"
                    name="traffic-mode"
                    value={option.id}
                    aria-label={option.title}
                    checked={props.value.id === option.id}
                    onChange={() => {
                      setAnimateSelection(true);
                      chooseMode(option);
                    }}
                  />
                  <span
                    class="pointer-events-none size-[5px] rounded-full bg-[#8d98a2] peer-checked:bg-[#586774] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[15px] peer-focus-visible:outline-[#49728f]"
                    aria-hidden="true"
                  />
                </label>
                <span
                  class={[`pointer-events-none absolute top-[20px] -translate-x-1/2 text-center text-xs leading-5 whitespace-nowrap max-[460px]:text-[10px] ${detentPositions[index()]}`, props.value.id === option.id ? 'font-bold text-[#1a1c20]' : 'text-[#5b6168]']}
                  aria-hidden="true"
                >{option.title}</span>
              </>
            )}
          </For>

          <div
            aria-hidden="true"
            class={[
              'absolute z-10 flex h-[29px] w-[47px] -translate-x-1/2 touch-none items-center justify-center gap-[3px] rounded-lg border border-[#c7d0d8] bg-linear-to-b from-[#fcfdfe] to-[#e4e9ed] select-none before:pointer-events-none before:absolute before:inset-px before:rounded-[6px] before:border before:border-[#f5f7f9] before:content-[\'\'] max-[460px]:w-[36px]',
              props.disabled ? 'pointer-events-none' : dragPosition() === undefined ? 'cursor-grab' : 'cursor-grabbing',
              dragPosition() === undefined
                ? '-top-[16.5px] shadow-[0_3px_0_#a6b1bc,0_4px_3px_#28333d29]'
                : '-top-[19px] shadow-[0_3px_0_#a6b1bc,0_7px_8px_#28333d3b]',
              animateSelection() && dragPosition() === undefined && 'transition-[left] duration-100 ease-out motion-reduce:transition-none',
            ]}
            style={{ left: `${thumbPosition()}%` }}
            onPointerDown={pickUp}
            onPointerMove={moveThumb}
            onPointerUp={dropThumb}
            onPointerCancel={cancelDrag}
            onLostPointerCapture={cancelDrag}
          >
            <For each={[0, 1, 2]}>
              {() => <i class="pointer-events-none h-[11px] w-0.5 rounded-full bg-linear-to-r from-[#697786] to-[#a8b4bf]" />}
            </For>
          </div>
        </div>
      </div>
    </fieldset>
  );
}
