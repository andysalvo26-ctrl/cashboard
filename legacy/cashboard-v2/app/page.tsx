'use client';

export default function Home() {
  const handleSubscribe = async () => {
    console.log('[HOME] Subscribe button clicked');
    
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
      });

      // Check content-type before parsing JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        console.error('[HOME] Non-JSON response received:', response.status, contentType);
        alert(`Error: Server returned invalid response (${response.status})`);
        return;
      }

      const data = await response.json();
      
      if (!data.ok) {
        console.error('[HOME] Checkout API returned error:', data.error);
        alert(`Error: ${data.error || 'Failed to start checkout'}`);
        return;
      }

      if (!data.url) {
        console.error('[HOME] Checkout API returned success but no URL');
        alert('Error: No checkout URL received');
        return;
      }

      console.log('[HOME] Checkout API returned success, redirecting to:', data.url);
      window.location.href = data.url;
    } catch (error) {
      console.error('[HOME] Error parsing checkout response:', error);
      alert('Failed to start checkout. Please try again.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex min-h-screen w-full max-w-3xl flex-col items-center justify-between py-32 px-16 bg-white dark:bg-black sm:items-start">
        <div className="flex flex-col items-center gap-6 text-center sm:items-start sm:text-left">
          <h1 className="max-w-xs text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
            Cashboard
          </h1>
          <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            Weekly Stripe revenue digest for founders.
          </p>
        </div>
        <div className="flex flex-col gap-4 text-base font-medium sm:flex-row">
          <button
            onClick={handleSubscribe}
            className="flex h-12 w-full items-center justify-center rounded-full bg-foreground px-5 text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] md:w-[158px]"
          >
            Subscribe
          </button>
        </div>
      </main>
    </div>
  );
}
