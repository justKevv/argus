package main

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
)

func requestWindowPrediction(ctx context.Context, client *http.Client, query string, body io.Reader) (*http.Response, error) {
	endpoint := url.URL{Scheme: "http", Host: "127.0.0.1:8001", Path: "/predict/window", RawQuery: query}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint.String(), body)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	return client.Do(req)
}

func windowPredictions(client *http.Client) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		resp, err := requestWindowPrediction(r.Context(), client, r.URL.RawQuery, r.Body)
		if err != nil {
			http.Error(w, "Inference request failed", http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()

		w.Header().Set("Content-Type", resp.Header.Get("Content-Type"))
		w.WriteHeader(resp.StatusCode)
		_, _ = io.Copy(w, resp.Body)
	}
}

func predictWindow(ctx context.Context, client *http.Client, payload []byte) ([]byte, error) {
	resp, err := requestWindowPrediction(ctx, client, "", bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("inference returned %s: %s", resp.Status, body)
	}

	return body, nil
}
