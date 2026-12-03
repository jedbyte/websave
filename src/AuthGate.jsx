import React, { useState } from 'react';
import App from './App';
import GetStartedScreen from './components/GetStartedScreen';
import LandingPage from './components/LandingPage';
import PinLockScreen from './components/PinLockScreen';
import { createPinVerifier, verifyPin } from './lib/pinSecurity';

function readPinConfig() {
  try {
    const parsed = JSON.parse(localStorage.getItem('osm_pin_config') || '{"enabled":false,"code":""}');
    return {
      enabled: Boolean(parsed?.enabled && (parsed?.code || parsed?.hash)),
      code: typeof parsed?.code === 'string' ? parsed.code : '',
      hash: parsed?.hash || '',
      salt: parsed?.salt || '',
      algorithm: parsed?.algorithm || '',
      iterations: parsed?.iterations
    };
  } catch {
    return { enabled: false, code: '' };
  }
}

export default function AuthGate() {
  const [pinConfig, setPinConfig] = useState(readPinConfig);
  const [screen, setScreen] = useState(() => {
    const loggedIn = sessionStorage.getItem('ws_logged_in') === 'true';
    if (!loggedIn) return 'landing';
    const cfg = readPinConfig();
    if (cfg.enabled && sessionStorage.getItem('osm_pin_unlocked') !== 'true') {
      return 'pin';
    }
    return 'app';
  });

  const handleSignIn = () => {
    if (pinConfig.enabled) {
      setScreen('pin');
    } else {
      setScreen('setup');
    }
  };

  const handleGetStarted = () => {
    setScreen('setup');
  };

  const handleSetupComplete = async ({ enableLock, pin }) => {
    if (enableLock && pin) {
      const next = await createPinVerifier(pin);
      localStorage.setItem('osm_pin_config', JSON.stringify(next));
      setPinConfig(next);
      sessionStorage.setItem('osm_pin_unlocked', 'true');
    } else {
      localStorage.removeItem('osm_pin_config');
      setPinConfig({ enabled: false, code: '' });
      sessionStorage.removeItem('osm_pin_unlocked');
    }
    sessionStorage.setItem('ws_logged_in', 'true');
    setScreen('app');
  };

  const handleUnlock = async () => {
    if (pinConfig.code) {
      const upgraded = await createPinVerifier(pinConfig.code);
      localStorage.setItem('osm_pin_config', JSON.stringify(upgraded));
      setPinConfig(upgraded);
    }
    sessionStorage.setItem('osm_pin_unlocked', 'true');
    sessionStorage.setItem('ws_logged_in', 'true');
    setScreen('app');
  };

  const handleLogout = () => {
    sessionStorage.removeItem('ws_logged_in');
    sessionStorage.removeItem('osm_pin_unlocked');
    setScreen('landing');
  };

  const handleUpdatePin = async (enabled, code) => {
    const next = enabled && code
      ? await createPinVerifier(String(code))
      : { enabled: false };
    localStorage.setItem('osm_pin_config', JSON.stringify(next));
    setPinConfig(next);
    if (next.enabled) {
      sessionStorage.setItem('osm_pin_unlocked', 'true');
    } else {
      sessionStorage.removeItem('osm_pin_unlocked');
    }
  };

  if (screen === 'pin') {
    return (
      <PinLockScreen
        onVerify={(enteredPin) => verifyPin(enteredPin, pinConfig)}
        onUnlock={handleUnlock}
        onForgotPin={() => setScreen('setup')}
        onBackToLanding={() => setScreen('landing')}
      />
    );
  }

  if (screen === 'setup') {
    return (
      <GetStartedScreen
        isLocked={pinConfig.enabled}
        onComplete={handleSetupComplete}
        onGoToSignIn={() => setScreen('pin')}
        onBackToLanding={() => setScreen('landing')}
      />
    );
  }

  if (screen === 'app') {
    return (
      <App
        pinEnabled={pinConfig.enabled}
        onUpdatePin={handleUpdatePin}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <LandingPage
      isLocked={pinConfig.enabled}
      onGetStarted={handleGetStarted}
      onSignIn={handleSignIn}
    />
  );
}
