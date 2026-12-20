export const WINDOW_SIZE = 10;
export const REPLAY_INTERVAL = 200;

export const models = [
  { id: 'cnn_lstm', name: 'CNN+LSTM', accuracy: { full: '98.59%', capped: '98.15%' } },
  { id: 'decision_tree', name: 'Decision tree', accuracy: { full: '98.35%', capped: '98.10%' } },
  { id: 'linear_svm', name: 'Linear SVM', accuracy: { full: '94.71%', capped: '94.75%' } },
] as const;

export type Model = (typeof models)[number];
export type TrainingSet = 'full' | 'capped';
export type ModelSettings = Record<Model['id'], { enabled: boolean; training: TrainingSet }>;
export type Flow = Record<string, string | number | null>;

export type Prediction = {
  id: string;
  timestamp: string;
  label: string;
  abnormal: boolean;
  sources: string[];
  model: Model['name'];
  training: TrainingSet;
};

const recordings = import.meta.glob('../../backend/window.json', {
  eager: true,
  import: 'default',
  query: '?url&no-inline',
}) as Record<string, string>;

const inferenceUrl = (import.meta.env.VITE_INFERENCE_URL || '/api/inference').replace(/\/$/, '');

export async function loadRecording(signal: AbortSignal): Promise<Flow[]> {
  const url = recordings['../../backend/window.json'];
  if (!url) throw new Error('The replay recording is unavailable.');
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('The replay recording could not be loaded.');
  const { flows } = (await response.json()) as { flows?: Flow[] };
  if (!Array.isArray(flows) || flows.length === 0 || flows.length % WINDOW_SIZE !== 0) {
    throw new Error('The replay recording must contain complete windows.');
  }
  return flows;
}

export function waitForFlow(signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, REPLAY_INTERVAL);

    function cancel() {
      clearTimeout(timeout);
      reject(signal.reason);
    }

    signal.addEventListener('abort', cancel, { once: true });
  });
}

export async function classifyWindow(
  flows: Flow[],
  model: Model,
  training: TrainingSet,
  window: number,
  signal: AbortSignal,
): Promise<Prediction> {
  const query = new URLSearchParams({ model_name: model.id, scenario: training });
  const response = await fetch(`${inferenceUrl}/predict/window?${query}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ flows }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  if (!response.ok) throw new Error(`${model.name} could not classify this window.`);

  const result = await response.json();
  if (
    typeof result.timestamp !== 'string' ||
    typeof result.prediction !== 'string' ||
    typeof result.is_attack !== 'boolean'
  ) {
    throw new Error(`${model.name} returned an invalid prediction.`);
  }

  const sources = [...new Set(flows.map((flow) => endpoint(flow, 'source')).filter(Boolean))];
  return {
    id: `${window}-${model.id}`,
    timestamp: result.timestamp,
    label: result.prediction,
    abnormal: result.is_attack,
    sources,
    model: model.name,
    training,
  };
}

export function endpoint(flow: Flow, side: 'source' | 'destination'): string {
  const names = side === 'source' ? ['Src IP', 'Source IP'] : ['Dst IP', 'Destination IP'];
  for (const name of names) {
    const value = flow[name];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export function captureTime(value: Flow['Timestamp']): string {
  return typeof value === 'string' ? (value.match(/\d{2}:\d{2}:\d{2}/)?.[0] ?? '—') : '—';
}

export function captureDate(value: Flow['Timestamp']): string {
  if (typeof value !== 'string') return '';
  const date = value.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (date) return formatDay(date[1], date[2], date[3]);
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return iso ? formatDay(iso[3], iso[2], iso[1]) : '';
}

function formatDay(day: string, month: string, year: string): string {
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function protocolName(value: Flow['Protocol']): string {
  const code = String(value ?? '');
  return ({ '1': 'ICMP', '6': 'TCP', '17': 'UDP', '58': 'ICMPv6' } as Record<string, string>)[code] ??
    (code && code !== '0' ? code : '—');
}

export function byteCount(flow: Flow): string {
  const forward = flow['TotLen Fwd Pkts'];
  const backward = flow['TotLen Bwd Pkts'];
  return typeof forward === 'number' && typeof backward === 'number'
    ? new Intl.NumberFormat('en-US').format(forward + backward)
    : '—';
}
