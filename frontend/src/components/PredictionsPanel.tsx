import { For } from 'solid-js';
import { captureDate, captureTime, type Prediction } from '../replay';
import { MonitorPanel } from './MonitorPanel';
import { MonitorTable } from './MonitorTable';

type PredictionsPanelProps = {
  replayMode: boolean;
  predictions: Prediction[];
  running: boolean;
};

const columns = [
  { label: 'Capture time', widthClass: 'w-[23.4%]' },
  { label: 'Source IPs in window', widthClass: 'w-[25.5%]' },
  { label: 'Model', widthClass: 'w-[16.7%]' },
  { label: 'Predicted label', widthClass: 'w-[16.7%]' },
  { label: 'Classification' },
];

export default function PredictionsPanel(props: PredictionsPanelProps) {
  return (
    <MonitorPanel title="Predictions" titleId="predictions-title" class="min-h-[200px]">
      <div class="max-h-[149px] overflow-auto">
        <MonitorTable
          columns={columns}
          class="min-w-[680px]"
          headingClass="sticky top-0 z-10"
          bodyClass="[&_tr:last-child_td]:border-b-0"
          hasRows={props.replayMode && props.predictions.length > 0}
          emptyMessage={props.running ? 'Waiting for the first prediction.' : 'Predictions will appear here as windows are classified.'}
        >
          <For each={props.predictions}>
            {(prediction) => (
              <tr>
                <td>{captureDate(prediction.timestamp)} · {captureTime(prediction.timestamp)}</td>
                <td class="truncate" title={prediction.sources.join(', ')}>{prediction.sources.join(', ') || '—'}</td>
                <td title={`${prediction.model} · ${prediction.training === 'full' ? 'Full' : 'Capped'} training`}>{prediction.model}</td>
                <td>{prediction.label}</td>
                <td><span class={[
                  "inline-flex items-center gap-[5px] rounded-md border px-[7px] py-0.5 text-xs before:size-1.5 before:rounded-full before:content-['']",
                  prediction.abnormal
                    ? 'border-[#ead8d9] bg-[#f6eded] text-[#743a40] before:bg-[#a74f54]'
                    : 'border-[#dde1e5] bg-[#eef0f2] text-[#40464c] before:bg-[#5e6871]',
                ]}>
                  {prediction.abnormal ? 'Abnormal' : 'Normal'}
                </span></td>
              </tr>
            )}
          </For>
        </MonitorTable>
      </div>
    </MonitorPanel>
  );
}
