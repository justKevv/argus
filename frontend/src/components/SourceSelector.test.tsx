import { fireEvent, render } from '@solidjs/testing-library';
import { play } from 'cuelume';
import { createSignal, flush } from 'solid-js';
import { expect, test, vi } from 'vitest';
import SourceSelector, { trafficModes, type TrafficMode } from './SourceSelector';

vi.mock('cuelume', () => ({ play: vi.fn() }));

test('a mode dot plays one cue only when the selection changes', () => {
  const { getByRole } = render(() => {
    const [mode, setMode] = createSignal<TrafficMode>(trafficModes[0]);
    return <SourceSelector value={mode()} onChange={setMode} disabled={false} />;
  });
  const replay = getByRole('radio', { name: 'Replay' });
  const simulation = getByRole('radio', { name: 'Simulation' });

  fireEvent.click(simulation);
  flush();
  expect(simulation).toBeChecked();
  expect(play).toHaveBeenCalledExactlyOnceWith('select', { emphasis: 'subtle', direction: 'forward' });

  fireEvent.click(simulation);
  flush();
  expect(play).toHaveBeenCalledTimes(1);

  fireEvent.click(replay);
  flush();
  expect(replay).toBeChecked();
  expect(play).toHaveBeenLastCalledWith('select', { emphasis: 'subtle', direction: 'back' });
});

test('the thumb resists small pulls, snaps only near a stop, and commits on release', () => {
  const { container, getByRole } = render(() => {
    const [mode, setMode] = createSignal<TrafficMode>(trafficModes[0]);
    return <SourceSelector value={mode()} onChange={setMode} disabled={false} />;
  });
  const thumb = container.querySelector<HTMLDivElement>('div[aria-hidden="true"][style]')!;
  thumb.setPointerCapture = vi.fn();
  vi.spyOn(thumb, 'getBoundingClientRect').mockReturnValue(new DOMRect(76.5, 0, 47, 29));
  vi.spyOn(thumb.parentElement!, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 0));

  fireEvent.click(getByRole('radio', { name: 'Simulation' }));
  flush();
  expect(thumb).toHaveClass('transition-[left]');

  fireEvent.pointerDown(thumb, { pointerId: 1, button: 0, clientX: 100 });
  fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 130 });
  flush();
  expect(thumb).toHaveClass('cursor-grabbing');
  const resistedPosition = parseFloat(thumb.style.left);
  expect(resistedPosition).toBeGreaterThan(50);
  expect(resistedPosition).toBeLessThan(65);

  fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 155 });
  flush();
  expect(parseFloat(thumb.style.left)).toBeGreaterThan(75);
  expect(parseFloat(thumb.style.left)).toBeLessThan(85);

  fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 187 });
  flush();
  expect(parseFloat(thumb.style.left)).toBeGreaterThan(95);
  expect(parseFloat(thumb.style.left)).toBeLessThan(100);

  fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 194 });
  flush();
  expect(thumb.style.left).toBe('100%');
  expect(getByRole('radio', { name: 'Simulation' })).toBeChecked();

  fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 165 });
  flush();
  expect(parseFloat(thumb.style.left)).toBeGreaterThan(75);
  expect(parseFloat(thumb.style.left)).toBeLessThan(90);

  fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 194 });
  fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 194 });
  flush();
  expect(getByRole('radio', { name: 'Live' })).toBeChecked();
  expect(thumb.style.left).toBe('100%');
  expect(thumb).toHaveClass('cursor-grab');
  expect(thumb).not.toHaveClass('transition-[left]');
});
