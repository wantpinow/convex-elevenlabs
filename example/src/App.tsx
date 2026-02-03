import "./App.css";
import { useAction } from "convex/react";
import { api } from "../convex/_generated/api";
import { useState, useRef } from "react";

function App() {
  const startTranscription = useAction(api.elevenlabs.startTranscription);
  const startTranscriptionFromFile = useAction(
    api.elevenlabs.startTranscriptionFromFile,
  );

  const [url, setUrl] = useState("");
  const [result, setResult] = useState<object | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleTranscribeUrl = async () => {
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

  const handleTranscribeFile = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setResult(null);
    try {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const response = await startTranscriptionFromFile({
        file: arrayBuffer,
        fileName: selectedFile.name,
      });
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
  };

  return (
    <>
      <h1>ElevenLabs Component Example</h1>
      <div className="card">
        <h2>Audio Transcription</h2>

        {/* URL Input */}
        <div style={{ marginBottom: "1.5rem" }}>
          <h3 style={{ marginBottom: "0.5rem", fontSize: "1rem" }}>From URL</h3>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Enter audio URL"
              style={{ padding: "0.5rem", flex: 1 }}
            />
            <button
              onClick={handleTranscribeUrl}
              disabled={loading || !url.trim()}
            >
              {loading ? "Processing..." : "Transcribe URL"}
            </button>
          </div>
        </div>

        {/* File Input */}
        <div style={{ marginBottom: "1.5rem" }}>
          <h3 style={{ marginBottom: "0.5rem", fontSize: "1rem" }}>
            From File
          </h3>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.webm,.ogg"
              style={{ flex: 1 }}
            />
            <button
              onClick={handleTranscribeFile}
              disabled={loading || !selectedFile}
            >
              {loading ? "Processing..." : "Transcribe File"}
            </button>
          </div>
          {selectedFile && (
            <p
              style={{
                fontSize: "0.85rem",
                color: "#666",
                marginTop: "0.5rem",
              }}
            >
              Selected: {selectedFile.name} (
              {(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          )}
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
