#!/usr/bin/env python3
"""Run the Argus development stack in a single terminal."""

import curses
import os
import re
import selectors
import signal
import subprocess
import sys
import time
from collections import deque
from contextlib import suppress
from pathlib import Path


ROOT = Path(__file__).resolve().parent
ANSI_ESCAPE = re.compile(rb"\x1b\[[0-?]*[ -/]*[@-~]")


class Service:
    def __init__(self, name, port, directory, command):
        self.title = f"{name}  http://localhost:{port}"
        self.directory = ROOT / directory
        self.command = command
        self.process = None
        self.logs = deque(maxlen=500)
        self.pending = b""
        self.scroll = 0

    def start(self, selector):
        try:
            self.process = subprocess.Popen(
                self.command,
                cwd=self.directory,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                env={**os.environ, "PYTHONUNBUFFERED": "1", "NO_COLOR": "1"},
                start_new_session=True,
            )
        except OSError as error:
            self.logs.append(str(error))
            return
        selector.register(self.process.stdout, selectors.EVENT_READ, self)

    def read(self, selector, pipe):
        chunk = os.read(pipe.fileno(), 65536)
        if chunk:
            lines = (self.pending + chunk).split(b"\n")
            self.pending = lines.pop()
        else:
            lines = [self.pending] if self.pending else []
            self.pending = b""
            selector.unregister(pipe)
            pipe.close()

        for line in lines:
            clean = ANSI_ESCAPE.sub(b"", line).decode(errors="replace")
            self.logs.append(clean.rstrip("\r").replace("\r", " ").expandtabs(4))
        if self.scroll:
            self.scroll += len(lines)

    def status(self):
        if self.process is None:
            return "failed to start"
        code = self.process.poll()
        return "running" if code is None else f"exited ({code})"


def draw(screen, services, selected):
    height, width = screen.getmaxyx()
    screen.erase()

    def write(row, text, style=0):
        # Some log lines contain wide characters that reach the right margin early.
        with suppress(curses.error):
            screen.addnstr(row, 0, text, width - 1, style)

    if height < 8 or width < 30:
        write(0, "Resize terminal or press q")
        return

    write(0, "Argus dev  |  Tab: select  ↑/↓: scroll  End: live  q: stop")
    rows, extra = divmod(height - 1, len(services))
    top = 1
    for index, service in enumerate(services):
        pane_height = rows + (index < extra)
        visible = pane_height - 1
        service.scroll = min(service.scroll, max(0, len(service.logs) - visible))
        paused = "  |  scrollback" if service.scroll else ""
        marker = ">" if index == selected else " "
        write(top, f"{marker} {service.title}  |  {service.status()}{paused}", curses.A_REVERSE)

        end = len(service.logs) - service.scroll
        for row, line in enumerate(list(service.logs)[max(0, end - visible):end], top + 1):
            write(row, line)
        top += pane_height


def dashboard(screen, services, selector):
    with suppress(curses.error):
        curses.curs_set(0)
    screen.nodelay(True)
    selected = 0
    while True:
        for key, _ in selector.select(timeout=0.1):
            key.data.read(selector, key.fileobj)
        draw(screen, services, selected)
        screen.refresh()

        key = screen.getch()
        if key in (ord("q"), 27):
            return
        if key == ord("\t"):
            selected = (selected + 1) % len(services)
        elif key == curses.KEY_UP:
            services[selected].scroll += 1
        elif key == curses.KEY_DOWN:
            services[selected].scroll = max(0, services[selected].scroll - 1)
        elif key == curses.KEY_END:
            services[selected].scroll = 0


def stop(services):
    processes = [service.process for service in services if service.process is not None]
    groups = {process.pid for process in processes}
    for group in groups:
        with suppress(ProcessLookupError):
            os.killpg(group, signal.SIGINT)

    deadline = time.monotonic() + 2
    while groups and time.monotonic() < deadline:
        for process in processes:
            process.poll()
        for group in list(groups):
            try:
                os.killpg(group, 0)
            except ProcessLookupError:
                groups.remove(group)
        if groups:
            time.sleep(0.05)

    for group in groups:
        with suppress(ProcessLookupError):
            os.killpg(group, signal.SIGKILL)
    for process in processes:
        process.wait()
        process.stdout.close()


def interrupt(_signum, _frame):
    raise KeyboardInterrupt


def main():
    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        sys.exit("Run ./sh from an interactive terminal to see the log panes.")

    inference = [".venv/bin/python", "-m"]
    if not (ROOT / "inference/.venv/bin/python").is_file():
        inference = ["uv", "run", "--locked"]
    services = [
        Service("Bun / Vite", 3000, "frontend", ["bun", "dev"]),
        Service(
            "Uvicorn", 8001, "inference",
            [*inference, "uvicorn", "main:app", "--port", "8001", "--reload"],
        ),
        Service("Go", 8081, "backend", ["go", "run", "."]),
    ]

    signal.signal(signal.SIGTERM, interrupt)
    signal.signal(signal.SIGHUP, interrupt)
    with selectors.DefaultSelector() as selector:
        try:
            for service in services:
                service.start(selector)
            curses.wrapper(dashboard, services, selector)
        except KeyboardInterrupt:
            pass
        finally:
            stop(services)


if __name__ == "__main__":
    main()
