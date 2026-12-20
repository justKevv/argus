import { bind } from 'cuelume';
import { Loading } from 'solid-js';
import { Router } from './router';
import './App.css';

const unbind = bind();
import.meta.hot?.dispose(unbind);

export default function App() {
  return (
    <Router>
      {(props) => (
        <Loading fallback={<main class="mx-auto max-w-[1120px] px-4 py-8 lg:px-16">Loading…</main>}>
          {props.children}
        </Loading>
      )}
    </Router>
  );
}
