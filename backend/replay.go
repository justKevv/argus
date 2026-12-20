package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"time"
)

func replayEvents(client *http.Client) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		const windowSize = 10

		data, err := os.ReadFile("window.json")
		if err != nil {
			http.Error(w, "Could not read replay fixture", http.StatusInternalServerError)
			return
		}

		var fixture struct {
			Flows []json.RawMessage `json:"flows"`
		}

		if err := json.Unmarshal(data, &fixture); err != nil ||
			len(fixture.Flows) == 0 || len(fixture.Flows)%windowSize != 0 {
			http.Error(w, "Replay fixture must contain complete windows", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		controller := http.NewResponseController(w)

		send := func(event string, data []byte) error {
			if _, err := fmt.Fprintf(w, "event: %s\ndata: %s\n\n", event, data); err != nil {
				return err
			}
			return controller.Flush()
		}

		window := make([]json.RawMessage, 0, windowSize)

		for i, flow := range fixture.Flows {
			select {
			case <-r.Context().Done():
				return
			case <-time.After(200 * time.Millisecond):
			}

			window = append(window, flow)
			progress := fmt.Appendf(nil, `{"received":%d,"in_window":%d}`, i+1, len(window))
			if err := send("flow", progress); err != nil {
				return
			}

			if len(window) < windowSize {
				continue
			}

			body, err := json.Marshal(map[string][]json.RawMessage{"flows": window})
			if err != nil {
				_ = send("replay_error", []byte(`{"message":"Could not encode window"}`))
				return 
			}

			result, err := predictWindow(r.Context(), client, body)
			if err != nil {
				_ = send("replay_error", []byte(`{"message":"Inference request failed"}`))
				return
			}

			if err := send("predictions", result); err != nil {
				return
			}
			window = window[:0]
		}

		_ = send("done", []byte(`{}`))
	}
}