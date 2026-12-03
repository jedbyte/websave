import React, { useEffect, useRef, useState } from 'react';
import { useToast } from '../components/ui/Toast';

const WHOP_ELEMENTS_SCRIPT = 'https://js.whop.com/v2/';

export default function WhopCheckout({
  accountId,
  planId,
  userToken,
  onSuccess,
  onError,
  mode = 'payment',
  className = ''
}) {
  const containerRef = useRef(null);
  const elementsRef = useRef(null);
  const checkoutRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (scriptLoaded) return;

    const script = document.createElement('script');
    script.src = WHOP_ELEMENTS_SCRIPT;
    script.async = true;
    script.onload = () => setScriptLoaded(true);
    script.onerror = () => {
      setLoading(false);
      toast('error', 'Failed to load Whop Elements. Please refresh and try again.');
    };
    document.head.appendChild(script);

    return () => {
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };
  }, [scriptLoaded, toast]);

  useEffect(() => {
    if (!scriptLoaded || !containerRef.current || !userToken) return;

    let mounted = true;

    const initElements = async () => {
      try {
        if (!window.WhopElements) {
          throw new Error('WhopElements not available');
        }

        elementsRef.current = window.WhopElements.create({
          accountId,
          userToken,
          mode: 'sandbox'
        });

        if (!mounted) return;

        const checkout = elementsRef.current.create('checkout', {
          planId,
          mode,
          onSuccess: async (data) => {
            const confirmationToken = data.confirmation_token;
            if (!confirmationToken) {
              toast('error', 'No confirmation token received');
              onError?.('No confirmation token received');
              return;
            }

            try {
              const response = await fetch('/api/whop/payment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ confirmationToken })
              });

              const result = await response.json();

              if (!result.ok) {
                throw new Error(result.error || 'Payment creation failed');
              }

              toast('success', 'Payment successful! Welcome to WebSave Pro.');
              onSuccess?.(result.payment);
            } catch (err) {
              console.error('[whop] Payment creation error:', err);
              toast('error', err.message || 'Payment processing failed. Please contact support.');
              onError?.(err.message);
            }
          },
          onError: (err) => {
            console.error('[whop] Checkout error:', err);
            toast('error', err.message || 'Checkout error. Please try again.');
            onError?.(err.message);
          },
          onDismiss: () => {
            // User closed the checkout
          }
        });

        checkoutRef.current = checkout;
        checkout.mount(containerRef.current);
        setLoading(false);
      } catch (err) {
        console.error('[whop] Elements initialization error:', err);
        if (mounted) {
          setLoading(false);
          toast('error', 'Failed to initialize checkout. Please refresh and try again.');
        }
      }
    };

    initElements();

    return () => {
      mounted = false;
      if (checkoutRef.current) {
        try {
          checkoutRef.current.unmount();
        } catch (e) {
          // ignore
        }
      }
      if (elementsRef.current) {
        try {
          elementsRef.current.destroy();
        } catch (e) {
          // ignore
        }
      }
    };
  }, [scriptLoaded, accountId, planId, userToken, mode, toast, onSuccess, onError]);

  if (loading) {
    return (
      <div ref={containerRef} className={`whop-checkout-container ${className}`} style={{ minHeight: '300px' }}>
        <div className="flex items-center justify-center h-full">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-brand-600 border-t-transparent" />
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className={`whop-checkout-container ${className}`} style={{ minHeight: '300px' }} />;
}