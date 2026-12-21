import { For, Show, createMemo } from 'solid-js';
import { captureDate, captureTime, models, type Model, type ModelSettings, type Prediction } from '../replay';
import { MonitorPanel } from './MonitorPanel';

type PredictionsPanelProps = {
  replayMode: boolean;
  predictions: Prediction[];
  running: boolean;
  settings: ModelSettings;
};

type PredictionHistoryProps = {
  model: Model;
  enabled: boolean;
  predictions: Prediction[];
  captureDay: string;
  emptyMessage: string;
};

function PredictionHistory(props: PredictionHistoryProps) {
  const titleId = () => `predictions-${props.model.id}`;

  return (
    <section class="min-w-0" aria-labelledby={titleId()}>
      <header class="flex min-h-8 items-center justify-between gap-2 border-b border-[#e3e8ed] bg-[#f7f8fa] px-3.5">
        <h3 id={titleId()} class="text-[13px] font-semibold text-[#232a32]">{props.model.name}</h3>
        <Show when={!props.enabled}>
          <span class="rounded-md border border-[#e2e6ea] bg-[#f3f5f7] px-2 py-0.5 text-[11px] font-medium text-[#5b6168]">
            Model off
          </span>
        </Show>
      </header>
      <Show when={props.predictions.length > 0} fallback={
        <p class="min-h-[62px] px-3.5 py-3 text-[13px] text-[#535f6a]">
          {props.enabled ? props.emptyMessage : 'No predictions this run.'}
        </p>
      }>
        <ul role="list" class="mx-3.5 divide-y divide-[#e9edf0]">
          <For each={props.predictions}>
            {(prediction) => {
              const date = captureDate(prediction.timestamp);
              const time = captureTime(prediction.timestamp);
              const sources = prediction.sources.join(', ');

              return (
                <li class="flex min-h-[46px] items-center justify-between gap-2 py-1.5">
                  <div class="min-w-0">
                    <p
                      class="text-[13px] leading-[18px] font-semibold wrap-anywhere text-[#25313b]"
                      title={prediction.training === 'full' ? 'Full training' : 'Capped training'}
                    >
                      {prediction.label}
                    </p>
                    <p class="text-[11px] leading-4 wrap-anywhere text-[#5b6168] tabular-nums">
                      <time title={date ? `${date} · ${time}` : time}>
                        {date && !props.captureDay ? `${date} · ${time}` : time}
                      </time>
                      {' · '}
                      <span class="sr-only">Source IPs: </span>{sources || '—'}
                    </p>
                  </div>
                  <span class={[
                    "inline-flex shrink-0 items-center gap-[5px] rounded-md border px-[7px] py-0.5 text-xs before:size-1.5 before:rounded-full before:content-['']",
                    prediction.abnormal
                      ? 'border-[#ead8d9] bg-[#f6eded] text-[#743a40] before:bg-[#a74f54]'
                      : 'border-[#dde1e5] bg-[#eef0f2] text-[#40464c] before:bg-[#5e6871]',
                  ]}>
                    {prediction.abnormal ? 'Abnormal' : 'Normal'}
                  </span>
                </li>
              );
            }}
          </For>
        </ul>
      </Show>
    </section>
  );
}

export default function PredictionsPanel(props: PredictionsPanelProps) {
  const visiblePredictions = createMemo(() => props.replayMode ? props.predictions : []);
  const captureDay = createMemo(() => {
    const dates = new Set(visiblePredictions().map((prediction) => captureDate(prediction.timestamp)));
    return dates.size === 1 ? dates.values().next().value ?? '' : '';
  });
  const emptyMessage = () => {
    if (!props.replayMode) return 'No traffic source connected.';
    return props.running ? 'Waiting for the first prediction.' : 'No predictions this run.';
  };

  return (
    <MonitorPanel
      title="Predictions"
      titleId="predictions-title"
      class="pb-4"
      headingAside={<Show when={captureDay()}>
        <span class="text-xs font-semibold text-[#5b6168]">{captureDay()}</span>
      </Show>}
    >
      <div class="mx-4 grid grid-cols-3 divide-x divide-[#e3e8ed] overflow-hidden rounded-[5px] max-[760px]:grid-cols-1 max-[760px]:divide-x-0 max-[760px]:divide-y">
        <For each={models}>
          {(model) => {
            const predictions = createMemo(() => visiblePredictions().filter((prediction) => prediction.model === model.name));

            return (
              <PredictionHistory
                model={model}
                enabled={props.settings?.[model.id]?.enabled ?? true}
                predictions={predictions()}
                captureDay={captureDay()}
                emptyMessage={emptyMessage()}
              />
            );
          }}
        </For>
      </div>
    </MonitorPanel>
  );
}
