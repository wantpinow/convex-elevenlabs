import "./App.css";
import { useAction } from "convex/react";
import { api } from "../convex/_generated/api";
import { useState } from "react";

function App() {
  const startTranscription = useAction(api.elevenlabs.startTranscription);
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<object | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTranscribe = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const response = await startTranscription({ url });
      setResult({
        message: "Transcription started! Check console for webhook callback.",
        ...response,
      });
    } catch (error) {
      setResult({ error: String(error) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h1>ElevenLabs Component Example</h1>
      <div className="card">
        <h2>Audio Transcription</h2>
        <div style={{ marginBottom: "1rem" }}>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Enter audio URL"
            style={{ marginRight: "0.5rem", padding: "0.5rem", width: "70%" }}
          />
        </div>
        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
          <button onClick={handleTranscribe} disabled={loading}>
            {loading ? "Processing..." : "Start Transcription"}
          </button>
        </div>
        {result && (
          <pre
            style={{
              textAlign: "left",
              backgroundColor: "rgba(128, 128, 128, 0.1)",
              padding: "1rem",
              borderRadius: "8px",
              overflow: "auto",
              maxHeight: "400px",
            }}
          >
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
        <p style={{ fontSize: "0.9rem", color: "#666" }}>
          Transcription runs asynchronously. Results are delivered via webhook.
        </p>
        <p>
          See <code>example/convex/elevenlabs.ts</code> and{" "}
          <code>example/convex/http.ts</code> for implementation.
        </p>
      </div>
    </>
  );
}

export default App;
