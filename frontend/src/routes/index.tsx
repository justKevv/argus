import { Title } from '@solidjs/meta';
import { Show, createSignal, onCleanup } from 'solid-js';
import IncomingTraffic from '../components/IncomingTraffic';
import ModelsPanel from '../components/ModelsPanel';
import { GuidedMonitorSection, MonitorGuide } from '../components/MonitorGuides';
import PredictionsPanel from '../components/PredictionsPanel';
import { trafficModes, type TrafficMode } from '../components/SourceSelector';
import TrafficToolbar from '../components/TrafficToolbar';
import {
  WINDOW_SIZE,
  classifyWindow,
  loadRecording,
  models,
  waitForFlow,
  type Flow,
  type Model,
  type ModelSettings,
  type Prediction,
} from '../replay';

type RunStatus = 'ready' | 'running' | 'stopped' | 'complete' | 'error';
const statusLabels: Record<RunStatus, string> = {
  ready: 'Ready to replay',
  running: 'Replaying · 1 flow every 200 ms',
  stopped: 'Replay stopped',
  complete: 'Replay complete',
  error: 'Replay stopped',
};

export default function Home() {
  const [mode, setMode] = createSignal<TrafficMode>(trafficModes[0]);
  const [status, setStatus] = createSignal<RunStatus>('ready');
  const [received, setReceived] = createSignal(0);
  const [inWindow, setInWindow] = createSignal(0);
  const [traffic, setTraffic] = createSignal<{ id: number; flow: Flow }[]>([]);
  const [predictions, setPredictions] = createSignal<Prediction[]>([]);
  const [error, setError] = createSignal('');
  const [settings, setSettings] = createSignal<ModelSettings>({
    cnn_lstm: { enabled: true, training: 'full' },
    decision_tree: { enabled: false, training: 'capped' },
    linear_svm: { enabled: true, training: 'full' },
  });

  let replay: AbortController | undefined;

  const running = () => status() === 'running';
  const replayMode = () => mode().id === 'replay';
  const enabledCount = () => models.filter((model) => settings()[model.id].enabled).length;
  const actionLabel = () => {
    if (!replayMode()) return 'Connect source';
    if (running()) return 'Stop replay';
    return status() === 'complete' ? 'Replay again' : 'Start replay';
  };

  function updateModel(id: Model['id'], change: Partial<ModelSettings[Model['id']]>) {
    if (replay) return;
    setSettings((previous) => ({ ...previous, [id]: { ...previous[id], ...change } }));
  }

  function stopReplay() {
    replay?.abort();
    replay = undefined;
    setStatus('stopped');
  }

  async function handleReplay() {
    if (replay) {
      stopReplay();
      return;
    }
    if (!replayMode()) return;

    const selection = settings();
    const enabled = models.filter((model) => selection[model.id].enabled);
    if (enabled.length === 0) return;

    const controller = new AbortController();
    const { signal } = controller;
    replay = controller;
    setReceived(0);
    setInWindow(0);
    setTraffic([]);
    setPredictions([]);
    setError('');
    setStatus('running');

    try {
      const flows = await loadRecording(signal);
      let window: Flow[] = [];
      for (const [index, flow] of flows.entries()) {
        await waitForFlow(signal);
        signal.throwIfAborted();
        window.push(flow);
        setReceived(index + 1);
        setInWindow(window.length);
        setTraffic((previous) => [{ id: index, flow }, ...previous].slice(0, 5));

        if (window.length === WINDOW_SIZE) {
          const results = await Promise.allSettled(
            enabled.map((model) =>
              classifyWindow(window, model, selection[model.id].training, index, signal),
            ),
          );
          signal.throwIfAborted();
          const predictions = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
          if (!predictions.length) throw new Error('Inference is unavailable. Check the inference service and try again.');
          window = [];
          setInWindow(0);
          setPredictions((previous) => [...predictions, ...previous]);
          if (predictions.length !== enabled.length) {
            setError('Some models did not return a prediction.');
          }
        }
      }
      setStatus('complete');
    } catch (failure) {
      if (!signal.aborted) {
        setStatus('error');
        setError(failure instanceof Error ? failure.message : 'The replay could not be completed.');
      }
    } finally {
      if (replay === controller) replay = undefined;
    }
  }

  onCleanup(() => replay?.abort());

  return (
    <main class="isolate overflow-x-clip">
      <Title>Argus · Traffic monitor</Title>
      <div class="relative mx-auto min-h-dvh max-w-[1120px] px-(--monitor-gutter) pt-[34px] pb-[42px] [--monitor-gutter:clamp(18px,5.714vw,64px)]">
        <MonitorGuide axis="vertical" class="inset-y-0 left-[calc(var(--monitor-gutter)-4px)]" />
        <MonitorGuide axis="vertical" class="inset-y-0 right-[calc(var(--monitor-gutter)-4px)]" />
        <header class="mb-[18px]">
          <p class="mb-0.5 text-[13px] leading-5 font-extrabold tracking-[2px]">ARGUS</p>
          <h1 class="text-[clamp(28px,4.5vw,34px)] leading-[48px] font-bold tracking-[-1.4px]">Traffic monitor</h1>
        </header>

        <GuidedMonitorSection class="mb-[22px]">
          <TrafficToolbar
            mode={mode()}
            statusText={replayMode() ? statusLabels[status()] : 'No source connected'}
            enabledCount={enabledCount()}
            running={running()}
            actionDisabled={!replayMode() || (!running() && enabledCount() === 0)}
            actionLabel={actionLabel()}
            onModeChange={setMode}
            onReplay={handleReplay}
          />
        </GuidedMonitorSection>

        <Show when={Boolean(error()) && replayMode()}>
          <p class="-mt-[7px] mb-3.5 rounded-md border border-[#d8dde2] bg-white px-3 py-2 text-[13px] text-[#5b3840]" role="status">{error()}</p>
        </Show>

        <GuidedMonitorSection class="mb-[19px] grid grid-cols-[minmax(0,1fr)_minmax(310px,316px)] items-stretch gap-5 max-[760px]:grid-cols-1 max-[760px]:gap-4">
          <MonitorGuide axis="vertical" class="col-start-2 col-end-3 -inset-y-[3px] -left-[18px] max-[760px]:hidden" />
          <MonitorGuide axis="vertical" class="col-start-2 col-end-3 -inset-y-[3px] -left-1 max-[760px]:hidden" />
          <IncomingTraffic replayMode={replayMode()} flows={traffic()} received={received()} inWindow={inWindow()} />
          <ModelsPanel settings={settings()} running={running()} enabledCount={enabledCount()} onUpdate={updateModel} />
        </GuidedMonitorSection>

        <GuidedMonitorSection>
          <PredictionsPanel replayMode={replayMode()} predictions={predictions()} running={running()} settings={settings()} />
        </GuidedMonitorSection>
      </div>
    </main>
  );
}
