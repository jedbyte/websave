export async function pollForPayment(email, uid, config) {
  const {
    stopPolling: stopPollingFn,
    setWaiting,
    fetchUserAndCheck,
    onSubscriptionChange,
    notify,
    setError,
    setLoading,
    maxAttempts = 120,
    intervalMs = 5000
  } = config;

  let attempts = 0;
  let stopped = false;

  const poll = async () => {
    if (stopped) return { success: false, error: 'Stopped' };
    if (attempts >= maxAttempts) {
      stopped = true;
      stopPollingFn();
      setWaiting(false);
      setError('Payment verification timed out. Please use "Verify payment" button.');
      return { success: false, error: 'Timeout' };
    }

    attempts++;

    try {
      const user = await fetchUserAndCheck(uid);
      if (user && user.isPro) {
        stopped = true;
        stopPollingFn();
        setWaiting(false);
        const next = { ...user, isPro: true, email };
        onSubscriptionChange?.(next);
        notify('success', 'Payment confirmed — WebSave Pro is active!');
        return { success: true };
      }
    } catch (err) {
      console.warn('[pollForPayment] Check failed:', err.message);
    }

    return null;
  };

  const interval = setInterval(async () => {
    if (stopped) {
      clearInterval(interval);
      return;
    }
    const result = await poll();
    if (result) {
      clearInterval(interval);
    }
  }, intervalMs);

  const cleanup = () => {
    stopped = true;
    clearInterval(interval);
  };

  const initialResult = await poll();
  if (initialResult) {
    cleanup();
    return initialResult;
  }

  return { success: false, pending: true, cleanup };
}