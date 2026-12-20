package main

import (
	"log"
	"net/http"
	"time"
)

func main() {
	client := &http.Client{Timeout: 5 * time.Second}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/replay/events", replayEvents(client))
	mux.HandleFunc("POST /api/predict/window", windowPredictions(client))

	log.Println("Go server listening on http://127.0.0.1:8081")
	log.Fatal(http.ListenAndServe("127.0.0.1:8081", mux))
}
