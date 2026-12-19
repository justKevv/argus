package main

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
)

func predictWindow(client *http.Client, payload []byte) ([]byte, error) {
	resp, err := client.Post(
		"http://127.0.0.1:8001/predict/window",
		"application/json",
		bytes.NewReader(payload),
	)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("inference returned %s: %s", resp.StatusCode, body)
	}

	return body, nil
}