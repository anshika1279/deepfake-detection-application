import React from "react";
import { Box, Container, Typography, Card, CardContent, Button, LinearProgress } from "@mui/material";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { useNavigate } from "react-router-dom";
import axios from "axios";

export default function DetectPage() {
  const navigate = useNavigate();
  const [file, setFile] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<{result: string; confidence: number; filename: string; createdAt: string} | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const onPick = () => inputRef.current?.click();

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setResult(null);
    if (f) {
      const url = URL.createObjectURL(f);
      setPreview(url);
    } else {
      setPreview(null);
    }
  };

  const onReset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onUpload = async () => {
    if (!file) return;
    setLoading(true);
    setResult(null);
    try {
      const form = new FormData();
      form.append('image', file);
      const { data } = await axios.post('/api/analysis/detect', form, { withCredentials: true });
      setResult(data);
    } catch (e) {
      // noop; in real app show error
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', background: 'linear-gradient(180deg, #8EC5FC 0%, #E0C3FC 100%)', py: 6 }}>
      <Container maxWidth="md">
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 3, color: '#27324b' }}>
          Upload an Image for Deepfake Detection
        </Typography>

        <Card sx={{ p: 3 }}>
          <CardContent>
            <input ref={inputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onFileChange} />
            <Box sx={{ display: 'flex', gap: 3, flexDirection: { xs: 'column', md: 'row' } }}>
              <Box sx={{ flex: 1, border: '2px dashed #b6c2ff', borderRadius: 2, p: 2, textAlign: 'center', background: '#f8fbff' }}>
                {preview ? (
                  <img src={preview} alt="preview" style={{ maxWidth: '100%', borderRadius: 8 }} />
                ) : !result ? (
                  <Box sx={{ color: '#4b5563' }}>
                    <Typography sx={{ mb: 1 }}>Select an image to analyze</Typography>
                    <Button variant="outlined" startIcon={<CloudUploadIcon />} onClick={onPick}>
                      Choose Image
                    </Button>
                  </Box>
                ) : null}
              </Box>

              <Box sx={{ flex: 1 }}>
                <Typography sx={{ mb: 1, color: '#4b5563' }}>Detection</Typography>
                {!result && (
                  <>
                    <Button variant="contained" disabled={!file || loading} onClick={onUpload}>
                      {loading ? 'Analyzing…' : 'Detect Deepfake'}
                    </Button>
                    {loading && <LinearProgress sx={{ mt: 2 }} />}
                  </>
                )}

                {result && (
                  <Box sx={{ mt: 2 }}>
                    {(() => {
                      const displayResult = result.result === 'deepfake' ? 'FAKE' : result.result.toUpperCase();
                      return (
                        <>
                          <Typography sx={{ fontWeight: 700 }}>Result: {displayResult}</Typography>
                          <Typography>Confidence: {Math.round(result.confidence * 100)}%</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(result.createdAt).toLocaleString()} · {result.filename}
                          </Typography>
                          <Box sx={{ display: 'flex', gap: 1.5, mt: 2 }}>
                            <Button variant="contained" onClick={() => navigate('/home')}>
                              Go to Homepage
                            </Button>
                            <Button variant="outlined" onClick={onReset}>
                              Upload Another Image
                            </Button>
                          </Box>
                        </>
                      );
                    })()}
                  </Box>
                )}
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
