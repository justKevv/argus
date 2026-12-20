import { For } from 'solid-js';
import { models, type Model, type ModelSettings, type TrainingSet } from '../replay';
import { MonitorButton } from './MonitorButton';
import { MonitorPanel, MonitorPanelFooter } from './MonitorPanel';

type ModelsPanelProps = {
  settings: ModelSettings;
  running: boolean;
  enabledCount: number;
  onUpdate: (id: Model['id'], change: Partial<ModelSettings[Model['id']]>) => void;
};

export default function ModelsPanel(props: ModelsPanelProps) {
  return (
    <MonitorPanel title="Models" titleId="models-title" class="flex flex-col">
      <div class="mx-4">
        <table class="w-full table-fixed border-collapse text-left tabular-nums [&_:is(th,td):nth-child(2)]:text-center [&_:is(th,td):nth-child(3)]:pr-[5px] [&_:is(th,td):nth-child(3)]:text-right [&_:is(th,td):nth-child(4)]:text-center">
          <colgroup><col class="w-[32%]" /><col class="w-[24.8%]" /><col class="w-[22%]" /><col /></colgroup>
          <thead class="border-b border-[#e3e7eb] text-[11px] font-semibold text-[#535f6a] [&_th]:h-6">
            <tr><th>Model</th><th>Training</th><th>Accuracy</th><th>Power</th></tr>
          </thead>
          <tbody class="divide-y divide-[#edf0f2] text-[13px] max-[390px]:text-[11px] [&_th]:font-semibold [&_:is(th,td)]:h-[63px] [&_:is(th,td)]:align-middle [&_tr:first-child_:is(th,td)]:h-[55px]">
            <For each={models}>
              {(model) => (
                <tr>
                  <th class="whitespace-nowrap" scope="row">{model.name}</th>
                  <td>
                    <span class="relative inline-flex w-[67px] max-w-full items-center after:pointer-events-none after:absolute after:right-[6px] after:size-[5px] after:-translate-y-px after:rotate-45 after:border-r after:border-b after:border-[#687783] after:content-['']">
                      <select
                        class="h-[26px] w-full appearance-none rounded-[5px] border border-[#dfe5ea] bg-[#f6f8fa] pr-3.5 pl-1.5 text-[11px] text-[#3e4d59] enabled:cursor-pointer disabled:opacity-70"
                        data-cuelume-select=""
                        aria-label={`${model.name} training set`}
                        value={props.settings[model.id].training}
                        disabled={props.running}
                        onChange={(event) => props.onUpdate(model.id, { training: event.currentTarget.value as TrainingSet })}
                      >
                        <option value="full">Full</option>
                        <option value="capped">Capped</option>
                      </select>
                    </span>
                  </td>
                  <td class="font-semibold text-[#2b3944]">{model.accuracy[props.settings[model.id].training]}</td>
                  <td>
                    <MonitorButton
                      class="h-[25px] w-[58px] max-w-full rounded-md border-[#cbd4dc] bg-linear-to-b from-white to-[#f7f9fa] text-[11px] shadow-[0_2px_0_#cbd4dc] aria-checked:border-[#b9c9d6] aria-checked:from-[#ecf2f7] aria-checked:to-[#d7e2ea] aria-checked:text-[#253f52] aria-checked:shadow-[0_2px_0_#a8b8c6] disabled:opacity-70"
                      role="switch"
                      data-cuelume-toggle=""
                      aria-label={`Enable ${model.name}`}
                      aria-checked={props.settings[model.id].enabled ? 'true' : 'false'}
                      disabled={props.running}
                      onClick={() => props.onUpdate(model.id, { enabled: !props.settings[model.id].enabled })}
                    >
                      <i class="relative size-[9px] rounded-full border border-current border-t-transparent before:absolute before:-top-0.5 before:left-[3px] before:h-1.5 before:w-px before:bg-current before:content-['']" aria-hidden="true" />
                      <span>{props.settings[model.id].enabled ? 'On' : 'Off'}</span>
                    </MonitorButton>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <MonitorPanelFooter class="mt-auto">
        {props.enabledCount === 0 ? 'Enable a model to start replay.' : 'Notebook test split · 322,724 held-out windows'}
      </MonitorPanelFooter>
    </MonitorPanel>
  );
}
