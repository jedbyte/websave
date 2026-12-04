import React, { useState } from 'react';
import App from './App';
import GetStartedScreen from './components/GetStartedScreen';
import SignInScreen from './components/SignInScreen';
import LandingPage from './components/LandingPage';

export default function AuthGate() {
  const [screen, setScreen] = useState(() =>
    sessionStorage.getItem('ws_user') ? 'app' : 'landing'
  );

  const handleGetStarted = () => setScreen('setup');
  const handleSignIn = () => setScreen('signin');

  const handleSetupComplete = ({ username }) => {
    sessionStorage.setItem('ws_user', username);
    window.dispatchEvent(new Event('websave:auth'));
    setScreen('app');
  };

  const handleSignedIn = (username) => {
    sessionStorage.setItem('ws_user', username);
    window.dispatchEvent(new Event('websave:auth'));
    setScreen('app');
  };

  const handleLogout = () => {
    sessionStorage.removeItem('ws_user');
    window.dispatchEvent(new Event('websave:auth'));
    setScreen('landing');
  };

  if (screen === 'signin') {
    return (
      <SignInScreen
        onSignIn={handleSignedIn}
        onBackToLanding={() => setScreen('landing')}
        onCreateAccount={() => setScreen('setup')}
      />
    );
  }

  if (screen === 'setup') {
    return (
      <GetStartedScreen
        onComplete={handleSetupComplete}
        onGoToSignIn={() => setScreen('signin')}
        onBackToLanding={() => setScreen('landing')}
      />
    );
  }

  if (screen === 'app') {
    return <App onLogout={handleLogout} />;
  }

  return <LandingPage onGetStarted={handleGetStarted} onSignIn={handleSignIn} />;
}