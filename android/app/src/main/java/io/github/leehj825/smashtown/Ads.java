package io.github.leehj825.smashtown;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

/**
 * Rewarded ads for the game, as window.SmashAds (see src/ads.ts). The player asks for one; the page hears back once it is closed whether
 * the reward was earned. One ad is kept loaded ahead of time.
 */
final class Ads {
    private static final String TAG = "SmashTownAds";
    private static final long RETRY_MS = 30_000;

    private final Activity activity;
    private final WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private RewardedAd ad;
    private boolean loading;
    private boolean closed;
    private volatile boolean ready;

    Ads(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        MobileAds.initialize(activity, status -> { });
        load();
    }

    private void load() {
        if (closed || loading || ad != null) return;
        loading = true;
        RewardedAd.load(activity, BuildConfig.ADMOB_REWARDED_ID, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override
            public void onAdLoaded(RewardedAd loaded) {
                loading = false;
                ad = loaded;
                ready = true;
            }

            @Override
            public void onAdFailedToLoad(LoadAdError error) {
                loading = false;
                Log.w(TAG, "No ad: " + error.getMessage());
                main.postDelayed(Ads.this::load, RETRY_MS);
            }
        });
    }

    void destroy() {
        closed = true;
        main.removeCallbacksAndMessages(null);
    }

    @JavascriptInterface
    public boolean ready() {
        return ready;
    }

    /** Called on the WebView's own thread: the ad must be shown from the main one. */
    @JavascriptInterface
    public void show(int request) {
        main.post(() -> {
            final RewardedAd showing = ad;
            if (closed || showing == null) {
                answer(request, false);
                return;
            }
            ad = null;
            ready = false;
            final boolean[] earned = { false };
            showing.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    answer(request, earned[0]);
                    load();
                }

                @Override
                public void onAdFailedToShowFullScreenContent(AdError error) {
                    Log.w(TAG, "Ad not shown: " + error.getMessage());
                    answer(request, false);
                    load();
                }
            });
            showing.show(activity, reward -> earned[0] = true);
        });
    }

    private void answer(int request, boolean earned) {
        if (closed) return;
        web.evaluateJavascript("window.__smashAdDone && window.__smashAdDone(" + request + "," + earned + ")", null);
    }
}
