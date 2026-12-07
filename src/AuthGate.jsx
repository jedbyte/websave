import React, { useState, useEffect } from 'react';
import App from './App';
import LandingPage from './components/LandingPage';
import SignInScreen from './components/SignInScreen';
import SignUpScreen from './components/SignUpScreen';
import ForgotPasswordScreen from './components/ForgotPasswordScreen';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirebaseAuth } from './lib/firebase';
import { getUser } from './lib/userStore';

export default function AuthGate() {
  const [screen, setScreen] = useState(() => {
    const loggedIn = sessionStorage.getItem('ws_user') === 'true';
    if (!loggedIn) return 'landing';
    return 'app';
  });
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        // User is signed in - fetch their profile from Firestore
        try {
          const userDoc = await getUser(user.uid);
          if (userDoc) {
            setCurrentUser({ ...user, ...userDoc });
          } else {
            setCurrentUser(user);
          }
        } catch {
          setCurrentUser(user);
        }
        sessionStorage.setItem('ws_user', 'true');
      } else {
        setCurrentUser(null);
        sessionStorage.removeItem('ws_user');
      }
    });
    return () => unsubscribe();
  }, []);

  const handleGetStarted = () => {
    // If already signed in, go to app; otherwise show sign up
    if (currentUser) {
      setScreen('app');
    } else {
      setScreen('setup');
    }
  };

  const handleSignIn = () => setScreen('signin');

  const handleSignedIn = (user) => {
    setScreen('app');
  };

  const handleLogout = async () => {
    const auth = getFirebaseAuth();
    await signOut(auth);
    // onAuthStateChanged will clear currentUser
  };

  if (screen === 'landing') {
    return (
      <LandingPage
        onGetStarted={handleGetStarted}
        onSignIn={() => setScreen('signin')}
      />
    );
  }

  if (screen === 'signin') {
    return (
      <SignInScreen
        onSignedIn={(user) => setScreen('app')}
        onCreateAccount={() => setScreen('setup')}
        onForgotPassword={() => setScreen('forgot')}
        onBackToLanding={() => setScreen('landing')}
      />
    );
  }

  if (screen === 'forgot') {
    return (
      <ForgotPasswordScreen
        onBackToSignIn={() => setScreen('signin')}
      />
    );
  }

  if (screen === 'setup') {
    return (
      <SignUpScreen
        onComplete={(userData) => {
          // User is already signed in via Firebase Auth, just go to app
          setScreen('app');
        }}
        onGoToSignIn={() => setScreen('signin')}
        onBackToLanding={() => setScreen('landing')}
      />
    );
  }

  // app screen
  return <App onLogout={handleLogout} />;
}