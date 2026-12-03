import React, { useState, useCallback } from 'react';
import { CreditCard, Lock, ArrowLeft, CheckCircle, WarningCircle, Info, User, Key, UserPlus, ArrowSquareOut, XCircle, Crown } from '@phosphor-icons/react';
import WhopCheckout from './WhopCheckout';
import { useToast } from '../components/ui/Toast';
import Card from './ui/Card';
import Button from './ui/Button';
import Input from './ui/Input';
import StatusBanner from './ui/StatusBanner';
import { TIERS, isProUser } from '../lib/features';

export default function BillingView({ onBack, onShowToast, subscription: parentSubscription, onSubscriptionChange }) {
  const toast = useToast();
  const [step, setStep] = useState('welcome');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    whopUserId: '',
    username: '',
    password: '',
    confirmPassword: ''
  });
  const [userToken, setUserToken] = useState(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [retrieving, setRetrieving] = useState(false);

  const notify = (type, text) => {
    if (onShowToast) onShowToast(type, text);
  };

  const isPro = isProUser(parentSubscription);

  const fetchUserToken = useCallback(async () => {
    const trimmed = formData.whopUserId.trim();
    if (!trimmed) {
      setError('Please enter your Whop User ID');
      return;
    }
    if (!trimmed.startsWith('user_')) {
      setError('Whop User ID must start with "user_"');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/whop/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ whopUserId: trimmed })
      });

      const result = await response.json();

      if (!result.ok) {
        throw new Error(result.error || 'Failed to get user token');
      }

      setUserToken(result.userToken);
      setStep('checkout');
      notify('success', 'Ready to checkout');
    } catch (err) {
      console.error('[whop] Token fetch error:', err);
      setError(err.message || 'Failed to verify account. Please check your Whop User ID.');
    } finally {
      setLoading(false);
    }
  }, [formData.whopUserId, notify]);

  const retrieveUserId = useCallback(async () => {
    setRetrieving(true);
    setError('');
    try {
      const response = await fetch('/api/whop/me');
      const result = await response.json();
      if (!result.ok || !result.id) {
        throw new Error(result.error || 'Could not retrieve your Whop User ID');
      }
      setFormData((prev) => ({ ...prev, whopUserId: result.id }));
      notify('success', 'Whop User ID retrieved');
    } catch (err) {
      setError(err.message || 'Failed to retrieve User ID');
    } finally {
      setRetrieving(false);
    }
  }, [notify]);

  const handlePaymentSuccess = useCallback((payment) => {
    setPaymentSuccess(true);
    setStep('signup');
    notify('success', 'Payment successful! Now create your WebSave account.');
  }, [notify]);

  const handlePaymentError = useCallback((error) => {
    setError(error || 'Payment failed. Please try again.');
  }, []);

  const handleSignup = useCallback(async (e) => {
    e.preventDefault();
    setError('');
    
    const { username, password, confirmPassword, whopUserId } = formData;
    const trimmedUsername = username.trim().toLowerCase();
    const trimmedWhopUserId = whopUserId.trim();
    
    if (trimmedUsername.length < 3) {
      setError('Username must be at least 3 characters');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (!/^[a-z0-9_-]+$/.test(trimmedUsername)) {
      setError('Username can only contain lowercase letters, numbers, underscore, and hyphen');
      return;
    }
    if (!trimmedWhopUserId.startsWith('user_')) {
      setError('Invalid Whop User ID');
      return;
    }

    setLoading(true);
    try {
      const { createUser, linkWhopAccount, isSubscriptionActive } = await import('../lib/userStore');
      
      await createUser({
        username: trimmedUsername,
        password,
        whopUserId: trimmedWhopUserId,
        whopAccountId: trimmedWhopUserId
      });
      
      const membershipsResponse = await fetch(`/api/whop/subscription/${trimmedWhopUserId}`);
      const membershipsResult = await membershipsResponse.json();
      
      if (!membershipsResult.ok || !membershipsResult.hasActiveSubscription) {
        throw new Error('No active Whop subscription found for this user');
      }
      
      const updated = await linkWhopAccount(
        trimmedUsername,
        trimmedWhopUserId,
        trimmedWhopUserId,
        membershipsResult.planId,
        membershipsResult.currentPeriodEnd ? new Date(membershipsResult.currentPeriodEnd) : null
      );
      
      const subscription = { ...updated, isPro: isSubscriptionActive(updated) };
      localStorage.setItem('websave_subscription', JSON.stringify(subscription));
      if (onSubscriptionChange) onSubscriptionChange(subscription);
      
      setStep('success');
      notify('success', 'Account created and Pro subscription linked!');
    } catch (err) {
      console.error('[whop] Signup error:', err);
      setError(err.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  }, [formData, notify, onSubscriptionChange]);

  const handleDisconnect = useCallback(async () => {
    if (!window.confirm('Disconnect your Whop subscription? You will lose Pro access.')) return;
    
    setLoading(true);
    try {
      const { updateSubscriptionStatus } = await import('../lib/userStore');
      const username = parentSubscription?.username;
      if (username) {
        await updateSubscriptionStatus(username, 'free');
        localStorage.removeItem('websave_subscription');
        if (onSubscriptionChange) onSubscriptionChange(null);
        setStep('welcome');
        setFormData({ whopUserId: '', username: '', password: '', confirmPassword: '' });
        setUserToken(null);
        setPaymentSuccess(false);
        notify('success', 'Whop subscription disconnected');
      }
    } catch (err) {
      console.error('[whop] Disconnect error:', err);
      setError('Failed to disconnect');
    } finally {
      setLoading(false);
    }
  }, [parentSubscription, notify, onSubscriptionChange]);

  const renderTierCards = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
      {/* Free Tier */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-slate-950 dark:text-white">WebSave Free</h3>
          <span className="text-2xl font-bold text-slate-950 dark:text-white">$0</span>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">The complete core experience.</p>
        <ul className="space-y-2 text-sm">
          {TIERS.FREE.features.map((f, i) => (
            <li key={i} className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-success-500 shrink-0 mt-0.5" />
              <span className="text-slate-700 dark:text-slate-300">{f.text}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 pt-4 border-t border-[var(--nb-ink)]">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-medium">
            Current Plan
          </span>
        </div>
      </Card>

      {/* Pro Tier */}
      <Card className={`p-6 ${TIERS.PRO.highlight ? 'ring-2 ring-brand-500' : ''}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-bold text-slate-950 dark:text-white">WebSave Pro</h3>
            <Crown className="w-5 h-5 text-yellow-500" />
          </div>
          <div className="text-right">
            <span className="text-2xl font-bold text-brand-600 dark:text-brand-400">$20</span>
            <span className="text-sm text-slate-500 dark:text-slate-400">/month</span>
          </div>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">Everything in Free, plus advanced capabilities.</p>
        <ul className="space-y-2 text-sm">
          {TIERS.PRO.features.map((f, i) => (
            <li key={i} className={`flex items-start gap-2 ${f.bold ? 'font-semibold' : ''}`}>
              <CheckCircle className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
              <span className="text-slate-700 dark:text-slate-300">{f.text}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 pt-4 border-t border-[var(--nb-ink)]">
          {isPro ? (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-success-100 dark:bg-success-900/30 text-success-700 dark:text-success-400 text-xs font-medium">
              <CheckCircle className="w-3 h-3 mr-1" /> Active
            </span>
          ) : (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-400 text-xs font-medium">
              Upgrade
            </span>
          )}
        </div>
      </Card>
    </div>
  );

  const renderWelcome = () => (
    <>
      {renderTierCards()}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5 text-brand-600 dark:text-brand-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-slate-950 dark:text-white">Upgrade to WebSave Pro</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Unlock advanced features and capabilities.
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--nb-ink)]">
          <label htmlFor="whop-user-id" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Whop User ID
          </label>
          <div className="relative mb-3">
            <Input
              id="whop-user-id"
              type="text"
              value={formData.whopUserId}
              onChange={(e) => {
                setFormData({ ...formData, whopUserId: e.target.value });
                setError('');
              }}
              placeholder="user_abc123..."
              disabled={loading}
              className="pr-10"
              autoFocus
            />
            {loading && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-brand-600 border-t-transparent" />
              </div>
            )}
          </div>
          {error && <StatusBanner type="error" className="mb-2"><WarningCircle className="w-4 h-4 shrink-0" />{error}</StatusBanner>}
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-1">
            <Info className="w-3 h-3" />
            Find your Whop User ID in your <a href="https://whop.com/dashboard" target="_blank" rel="noopener noreferrer" className="text-brand-600 dark:text-brand-400 hover:underline">Whop Dashboard</a> → Account Settings.
          </p>

          <Button
            variant="secondary"
            size="sm"
            className="mb-3"
            onClick={retrieveUserId}
            disabled={retrieving || loading}
          >
            {retrieving ? 'Retrieving…' : 'Retrieve my User ID'}
            <User className="w-4 h-4" />
          </Button>

          <Button
            className="w-full"
            size="lg"
            onClick={fetchUserToken}
            disabled={loading || !formData.whopUserId.trim()}
          >
            {loading ? 'Verifying…' : 'Continue to Checkout'}
            <ArrowSquareOut className="w-4 h-4" />
          </Button>
        </div>
      </Card>
    </>
  );

  const renderCheckout = () => (
    <Card className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Lock className="w-5 h-5 text-slate-500 dark:text-slate-400" />
          <h3 className="text-lg font-semibold text-slate-950 dark:text-white">Secure Checkout</h3>
        </div>
        <Button variant="ghost" size="sm" onClick={() => { setStep('welcome'); setUserToken(null); }}>
          <ArrowLeft className="w-3.5 h-3.5" />
          Change Account
        </Button>
      </div>

      {error && <StatusBanner type="error"><WarningCircle className="w-4 h-4 shrink-0" />{error}</StatusBanner>}

      <div className="text-sm text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2 mb-2">
          <Crown className="w-4 h-4 text-yellow-500" />
          <strong>WebSave Pro</strong> - $20/month
        </div>
        Powered by Whop. Your payment details are handled securely by Whop — we never see your card information.
      </div>

      <WhopCheckout
        accountId={import.meta.env.VITE_WHOP_ACCOUNT_ID || ''}
        planId={import.meta.env.VITE_WHOP_PLAN_ID || ''}
        userToken={userToken}
        onSuccess={handlePaymentSuccess}
        onError={handlePaymentError}
        mode="payment"
      />
    </Card>
  );

  const renderSignup = () => (
    <Card className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-slate-500 dark:text-slate-400" />
          <h3 className="text-lg font-semibold text-slate-950 dark:text-white">Create WebSave Account</h3>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setStep('welcome')}>
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </Button>
      </div>

      <div className="flex items-center gap-2 p-3 bg-success-50 dark:bg-success-900/20 rounded-lg">
        <CheckCircle className="w-4 h-4 text-success-500 shrink-0" />
        <span className="text-sm text-success-700 dark:text-success-400">Payment successful! Create your WebSave credentials to link your Pro subscription.</span>
      </div>

      {error && <StatusBanner type="error"><WarningCircle className="w-4 h-4 shrink-0" />{error}</StatusBanner>}

      <form onSubmit={handleSignup} className="space-y-3">
        <div>
          <label htmlFor="signup-username" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Username
          </label>
          <Input
            id="signup-username"
            type="text"
            value={formData.username}
            onChange={(e) => setFormData({ ...formData, username: e.target.value })}
            placeholder="choose a username"
            disabled={loading}
            autoComplete="username"
            autoFocus
          />
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">3+ chars, lowercase, numbers, _ - only</p>
        </div>

        <div>
          <label htmlFor="signup-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Password
          </label>
          <Input
            id="signup-password"
            type="password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            placeholder="create a password"
            disabled={loading}
            autoComplete="new-password"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">6+ characters</p>
        </div>

        <div>
          <label htmlFor="signup-confirm" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Confirm Password
          </label>
          <Input
            id="signup-confirm"
            type="password"
            value={formData.confirmPassword}
            onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
            placeholder="confirm password"
            disabled={loading}
            autoComplete="new-password"
          />
        </div>

        <div>
          <label htmlFor="signup-whop-id" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Whop User ID (auto-filled)
          </label>
          <Input
            id="signup-whop-id"
            type="text"
            value={formData.whopUserId}
            disabled={true}
            className="bg-slate-50 dark:bg-slate-800/50"
            readOnly
          />
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? 'Creating account…' : 'Create Account & Link Pro Subscription'}
          <Crown className="w-4 h-4" />
        </Button>
      </form>
    </Card>
  );

  const renderSuccess = () => (
    <Card className="p-6 space-y-4 text-center">
      <div className="w-16 h-16 rounded-full bg-success-100 dark:bg-success-900/30 flex items-center justify-center mx-auto">
        <Crown className="w-8 h-8 text-yellow-500" />
      </div>
      <h3 className="text-xl font-semibold text-slate-950 dark:text-white">Welcome to WebSave Pro!</h3>
      <p className="text-slate-600 dark:text-slate-400">
        Your Whop subscription is now linked to your WebSave account. All Pro features are unlocked.
      </p>
      <Button onClick={() => { setStep('welcome'); setUserToken(null); setPaymentSuccess(false); }} className="w-full max-w-xs mx-auto">
        Continue to Settings
        <ArrowLeft className="w-4 h-4" />
      </Button>
    </Card>
  );

  const renderProActive = () => (
    <Card className="p-6 space-y-4">
      <StatusBanner type="success" className="mb-4">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-yellow-500 shrink-0" />
          <div>
            <p className="font-medium">WebSave Pro Active</p>
            <p className="text-sm opacity-80">Logged in as {parentSubscription.username}</p>
          </div>
        </div>
      </StatusBanner>

      <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
          <span>Plan</span>
          <span className="font-medium text-brand-600 dark:text-brand-400">WebSave Pro ($20/month)</span>
        </div>
        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
          <span>Status</span>
          <span className="font-medium text-success-600 dark:text-success-400">Active</span>
        </div>
        {parentSubscription.subscriptionCurrentPeriodEnd && (
          <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
            <span>Renews</span>
            <span className="font-medium">
              {new Date(parentSubscription.subscriptionCurrentPeriodEnd).toLocaleDateString()}
            </span>
          </div>
        )}
      </div>

      <Button variant="danger" onClick={handleDisconnect} disabled={loading} className="w-full">
        Disconnect Whop Subscription
        <Lock className="w-4 h-4" />
      </Button>
    </Card>
  );

  return (
    <div className="ws-page space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" />
          Back to Settings
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white">Billing & Subscription</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Manage your WebSave plan</p>
        </div>
      </div>

      {isPro ? renderProActive() : (
        step === 'welcome' ? renderWelcome() :
        step === 'checkout' ? renderCheckout() :
        step === 'signup' ? renderSignup() :
        step === 'success' ? renderSuccess() : null
      )}
    </div>
  );
}