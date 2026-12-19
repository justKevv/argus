package main

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"time"
)

func main() {
	client := &http.Client{Timeout: 5 * time.Second}

	resp, err := client.Get("http://127.0.0.1:8001/health")
	if err != nil {
		log.Fatalf("Could not reach Python inference: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		log.Fatalf("Python health check returned %s", resp.Status)
	}

	if _, err := io.Copy(os.Stdout, resp.Body); err != nil {
		log.Fatalf("Could not read the health response: %v", err)
	}

	fmt.Println()

	payload, err := os.ReadFile("window.json")
	if err != nil {
		log.Fatal(err)
	}

	var replay struct {
		Flows []json.RawMessage `json:"flows`
	}

	if err := json.Unmarshal(payload, &replay); err != nil {
		log.Fatalf("could not read replay fixture: %v", err)
	}

	const windowSize = 10
	window := make([]json.RawMessage, 0, windowSize)

	for _, flow := range replay.Flows {
		time.Sleep(200 * time.Millisecond)
		window = append(window, flow)
		fmt.Printf("Flow arrived (%d/%d)\n", len(window), windowSize)
	
		if len(window) < windowSize {
			continue
		}
	
		body, err := json.Marshal(map[string][]json.RawMessage{"flows": window})
		if err != nil {
			log.Fatal(err)
		}
	
		result, err := predictWindow(client, body)
		if err != nil {
			log.Fatal(err)
		}
	
		fmt.Printf("Prediction %s\n", result)
		window = window[:0]
	}
}