import React from "react";
import {
  Box,
  Container,
  Typography,
  Button,
  Card,
  CardContent,
  AppBar,
  Toolbar,
} from "@mui/material";
import {
  Shield as ShieldCheckIcon,
  Image as ImageIcon,
  Face as ScanFaceIcon,
  Logout as LogoutIcon,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import axios from "axios";

type Analysis = {
  id: string;
  filename: string;
  result: string;
  confidence: number;
  createdAt: string;
};

export default function HomePage() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = React.useState<{ name?: string } | null>(null);
  const [history, setHistory] = React.useState<Analysis[]>([]);
  const [adding, setAdding] = React.useState(false);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data } = await axios.get("/api/auth/me", { withCredentials: true });
        if (mounted) setCurrentUser(data);
        const h = await axios.get<Analysis[]>("/api/analysis", { withCredentials: true });
        if (mounted) setHistory(h.data);
      } catch {
        if (mounted) setCurrentUser(null);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await axios.post("/api/auth/logout", {}, { withCredentials: true });
    } catch {}
    navigate("/");
  };

  const addSampleAnalysis = async () => {
    setAdding(true);
    try {
      const conf = Math.round((0.6 + Math.random() * 0.39) * 100) / 100;
      const { data } = await axios.post<Analysis>(
        "/api/analysis",
        {
          filename: `sample_${Date.now()}.jpg`,
          result: conf > 0.8 ? "deepfake" : "real",
          confidence: conf,
        },
        { withCredentials: true }
      );
      setHistory((h) => [data, ...h]);
    } finally {
      setAdding(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "calc(100vh - 64px)",
        background: "linear-gradient(180deg, #8EC5FC 0%, #E0C3FC 100%)",
        py: 6,
        px: 3,
      }}
    >
      <Container maxWidth="lg">
          <Box sx={{ textAlign: "center", py: 8 }}>
            <Typography
              variant="h2"
              component="h1"
              sx={{
                fontWeight: "bold",
                color: "#27324b",
                mb: 3,
                fontSize: { xs: "2.5rem", md: "3.75rem" },
              }}
            >
              DeepFake Detection System
            </Typography>
            <Typography
              variant="h5"
              sx={{
                color: "#4b5563",
                mb: 4,
                fontSize: { xs: "1.125rem", md: "1.5rem" },
              }}
            >
              Upload a face image and find out if it's real or AI-generated. Protect
              your identity with cutting-edge deep fake detection.
            </Typography>
            <Button
              variant="contained"
              size="large"
              sx={{
                fontSize: "1.125rem",
                px: 4,
                py: 1.5,
                fontWeight: "bold",
              }}
              onClick={() => navigate("/detect")}
            >
              Get Started
            </Button>
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
              gap: 3,
              mt: 4,
            }}
          >
            <Card sx={{ boxShadow: 8, borderRadius: 3, height: "100%", background: "#ffffff" }}>
              <CardContent sx={{ p: 4, textAlign: "center" }}>
                <ScanFaceIcon sx={{ fontSize: 48, color: "#2563eb", mb: 2 }} />
                <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
                  Face Analysis
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  Our model analyzes facial features to distinguish real vs
                  deepfaked imagery.
                </Typography>
              </CardContent>
            </Card>

            <Card sx={{ boxShadow: 8, borderRadius: 3, height: "100%", background: "#ffffff" }}>
              <CardContent sx={{ p: 4, textAlign: "center" }}>
                <ImageIcon sx={{ fontSize: 48, color: "#1d4ed8", mb: 2 }} />
                <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
                  Image Upload
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  Easily upload any image containing a face and let our system
                  inspect it for fakes.
                </Typography>
              </CardContent>
            </Card>

            <Card sx={{ boxShadow: 8, borderRadius: 3, height: "100%", background: "#ffffff" }}>
              <CardContent sx={{ p: 4, textAlign: "center" }}>
                <ShieldCheckIcon sx={{ fontSize: 48, color: "#3b82f6", mb: 2 }} />
                <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
                  Secure & Accurate
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  We use advanced deep learning to ensure high accuracy and secure
                  processing.
                </Typography>
              </CardContent>
            </Card>
          </Box>
        </Container>

        <Container maxWidth="lg">
          <Box sx={{ mt: 4 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: "#27324b" }}>
              Recent Analysis History
            </Typography>
            <Button
              onClick={addSampleAnalysis}
              disabled={adding}
              variant="outlined"
              sx={{ mb: 2 }}
            >
              {adding ? "Adding…" : "Add Sample Analysis"}
            </Button>
            {history.length === 0 ? (
              <Typography color="text.secondary">No analyses yet.</Typography>
            ) : (
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
                {history.map((item) => (
                  <Card key={item.id} sx={{ p: 2 }}>
                    <CardContent>
                      <Typography sx={{ fontWeight: 600 }}>{item.filename}</Typography>
                      <Typography
                        color={item.result === "deepfake" ? "error.main" : "success.main"}
                        sx={{ textTransform: "capitalize" }}
                      >
                        {item.result} · {Math.round(item.confidence * 100)}%
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(item.createdAt).toLocaleString()}
                      </Typography>
                    </CardContent>
                  </Card>
                ))}
              </Box>
            )}
          </Box>
        </Container>
      </Box>
  );
}

