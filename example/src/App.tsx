import "./App.css";
import { useAction } from "convex/react";
import { api } from "../convex/_generated/api";
import { useState } from "react";

function App() {
  const transcribe = useAction(api.elevenlabs.transcribe);
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<object | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTranscribe = async () => {
    if (!url.trim()) return;
    setLoading(true);
    try {
      const response = await transcribe({ url });
      setResult(response);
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
          <button onClick={handleTranscribe} disabled={loading}>
            {loading ? "Transcribing..." : "Transcribe"}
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
            }}
          >
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
        <p>
          See <code>example/convex/elevenlabs.ts</code> for how to use this
          component
        </p>
      </div>
    </>
  );
}

export default App;
