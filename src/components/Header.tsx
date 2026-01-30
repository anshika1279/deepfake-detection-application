import React from 'react';
import { AppBar, Toolbar, Typography, Button } from '@mui/material';
import { Logout as LogoutIcon } from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';

export default function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const [currentUser, setCurrentUser] = React.useState<{ name?: string } | null>(null);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data } = await axios.get('/api/auth/me', { withCredentials: true });
        if (mounted) setCurrentUser(data);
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
      await axios.post('/api/auth/logout', {}, { withCredentials: true });
    } catch {}
    navigate('/');
  };

  const isAuthPage = location.pathname === '/';

  return (
    <AppBar 
      position="static" 
      sx={{ background: 'linear-gradient(90deg, #3b82f6 0%, #60a5fa 50%, #93c5fd 100%)' }}
    >
      <Toolbar>
        <img 
          src="/logo.png" 
          alt="Deepfake Detector Logo" 
          style={{ height: '40px', marginRight: '16px' }} 
        />
        {!isAuthPage && (
          <>
            <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
              Welcome, {currentUser?.name || 'User'}!
            </Typography>
            <Button color="inherit" onClick={handleLogout} startIcon={<LogoutIcon />}>
              Logout
            </Button>
          </>
        )}
      </Toolbar>
    </AppBar>
  );
}
