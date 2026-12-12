package com.jaldhara.crm;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Jaldhara CRM Android app: the live CRM in a full-screen WebView, plus the phone features
 * a plain browser tab can't give: camera/photo upload, GPS, real PDF save/share, printing,
 * and opening WhatsApp / phone / SMS links in their own apps.
 */
public class MainActivity extends Activity {
    private static final int REQ_FILE = 11;
    private static final int REQ_PERMS_FILE = 12;
    private static final int REQ_PERMS_GPS = 13;
    private static final int REQ_PERMS_STORAGE = 14;

    private WebView web;
    private ProgressBar bar;
    private String home;

    private ValueCallback<Uri[]> fileCallback;
    private WebChromeClient.FileChooserParams fileParams;
    private Uri cameraOutput;

    private String geoOrigin;
    private GeolocationPermissions.Callback geoCallback;

    private Runnable afterStoragePermission;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        home = BuildConfig.CRM_URL;

        FrameLayout root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 8);
        root.addView(bar, lp);
        setContentView(root);
        getWindow().setStatusBarColor(Color.parseColor("#0F2A4A"));
        root.setBackgroundColor(Color.parseColor("#0F2A4A"));
        web.setBackgroundColor(Color.WHITE);
        // Android 15 draws apps under the status / navigation bars: keep the CRM (and its ☰ menu)
        // below the status bar and above the keyboard / gesture bar.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int l, t, r, b;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                l = i.left; t = i.top; r = i.right; b = i.bottom;
            } else {
                l = insets.getSystemWindowInsetLeft(); t = insets.getSystemWindowInsetTop();
                r = insets.getSystemWindowInsetRight(); b = insets.getSystemWindowInsetBottom();
            }
            v.setPadding(l, t, r, b);
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : insets.consumeSystemWindowInsets();
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setUserAgentString(s.getUserAgentString() + " JaldharaApp/" + BuildConfig.VERSION_NAME);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);

        web.addJavascriptInterface(new Bridge(), "JaldharaApp");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener((url, ua, disposition, mime, length) -> download(url, ua, disposition, mime));

        if (state != null) web.restoreState(state);
        else web.loadUrl(home);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    private boolean isOurs(Uri u) {
        Uri h = Uri.parse(home);
        return u.getHost() != null && u.getHost().equalsIgnoreCase(h.getHost());
    }

    /** Open WhatsApp, phone, SMS, maps etc. in their own apps. */
    private boolean openOutside(Uri u) {
        try {
            Intent i;
            if ("intent".equals(u.getScheme())) {
                i = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME);
                i.addCategory(Intent.CATEGORY_BROWSABLE);
                i.setComponent(null);
                i.setSelector(null);
            } else {
                i = new Intent(Intent.ACTION_VIEW, u);
            }
            startActivity(i);
            return true;
        } catch (ActivityNotFoundException e) {
            toast("Is link ke liye phone me app nahi mila");
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            String sc = u.getScheme() == null ? "" : u.getScheme();
            if ((sc.equals("https") || sc.equals("http")) && isOurs(u)) return false;
            return openOutside(u);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
            if (req.isForMainFrame()) {
                String html = "<html><head><meta name='viewport' content='width=device-width'></head>"
                        + "<body style='font-family:sans-serif;text-align:center;padding:60px 20px;color:#0f2a4a'>"
                        + "<div style='font-size:48px'>📶</div><h2>Internet nahi mil raha</h2>"
                        + "<p>Net chalu karke dobara koshish karein.</p>"
                        + "<button onclick=\"location.href='" + home + "'\" style='font-size:18px;padding:12px 28px;"
                        + "border:0;border-radius:10px;background:#1e6fd9;color:#fff'>Dobara kholein</button></body></html>";
                view.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
            }
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public void onProgressChanged(WebView view, int p) {
            bar.setProgress(p);
            bar.setVisibility(p >= 100 ? View.GONE : View.VISIBLE);
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = cb;
            fileParams = params;
            List<String> need = new ArrayList<>();
            if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.CAMERA);
            if (Build.VERSION.SDK_INT <= 28 && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED)
                need.add(Manifest.permission.WRITE_EXTERNAL_STORAGE);
            if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), REQ_PERMS_FILE);
            else openChooser();
            return true;
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                cb.invoke(origin, true, false);
            } else {
                geoOrigin = origin;
                geoCallback = cb;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_PERMS_GPS);
            }
        }
    }

    /** Gallery / files picker, with "take photo" and "record video" offered alongside. */
    private void openChooser() {
        String accept = "";
        if (fileParams != null && fileParams.getAcceptTypes() != null) accept = String.join(",", fileParams.getAcceptTypes());
        boolean images = accept.isEmpty() || accept.contains("image");
        boolean videos = accept.contains("video");
        boolean camOk = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;

        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType("*/*");
        if (!accept.isEmpty()) {
            List<String> mimes = new ArrayList<>();
            for (String a : accept.split(",")) { a = a.trim(); if (a.contains("/")) mimes.add(a); }
            if (!mimes.isEmpty()) pick.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0]));
        }

        List<Intent> extra = new ArrayList<>();
        cameraOutput = null;
        if (camOk && images) {
            Uri out = newMediaUri(false);
            if (out != null) {
                Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                cam.putExtra(MediaStore.EXTRA_OUTPUT, out);
                cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                cameraOutput = out;
                extra.add(cam);
            }
        }
        if (camOk && videos) extra.add(new Intent(MediaStore.ACTION_VIDEO_CAPTURE));

        Intent chooser = Intent.createChooser(pick, "Photo / file chunein");
        if (!extra.isEmpty()) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, extra.toArray(new Intent[0]));
        try {
            startActivityForResult(chooser, REQ_FILE);
        } catch (ActivityNotFoundException e) {
            fileCallback.onReceiveValue(null);
            fileCallback = null;
        }
    }

    private Uri newMediaUri(boolean video) {
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, "jaldhara_" + System.currentTimeMillis() + (video ? ".mp4" : ".jpg"));
            v.put(MediaStore.MediaColumns.MIME_TYPE, video ? "video/mp4" : "image/jpeg");
            if (Build.VERSION.SDK_INT >= 29) v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Jaldhara");
            return getContentResolver().insert(video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_FILE || fileCallback == null) return;
        Uri[] result = null;
        if (res == RESULT_OK) {
            if (data != null && data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                result = new Uri[n];
                for (int i = 0; i < n; i++) result[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data != null && data.getData() != null) {
                result = new Uri[]{data.getData()};
            } else if (cameraOutput != null) {
                result = new Uri[]{cameraOutput};
            }
        } else if (cameraOutput != null) {
            try { getContentResolver().delete(cameraOutput, null, null); } catch (Exception ignored) { }
        }
        fileCallback.onReceiveValue(result);
        fileCallback = null;
        cameraOutput = null;
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] grants) {
        super.onRequestPermissionsResult(req, perms, grants);
        boolean ok = grants.length > 0 && grants[0] == PackageManager.PERMISSION_GRANTED;
        if (req == REQ_PERMS_FILE) {
            if (fileCallback != null) openChooser();
        } else if (req == REQ_PERMS_GPS && geoCallback != null) {
            geoCallback.invoke(geoOrigin, ok, false);
            if (!ok) toast("GPS ke liye location permission dein");
            geoCallback = null;
        } else if (req == REQ_PERMS_STORAGE) {
            if (ok && afterStoragePermission != null) afterStoragePermission.run();
            else if (!ok) toast("File save karne ke liye storage permission dein");
            afterStoragePermission = null;
        }
    }

    /** Normal file links (CSV export etc.). */
    private void download(String url, String ua, String disposition, String mime) {
        if (!url.startsWith("http")) { toast("Ye file is tarah download nahi hoti"); return; }
        try {
            String name = URLUtil.guessFileName(url, disposition, mime);
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            r.setMimeType(mime);
            r.addRequestHeader("User-Agent", ua);
            String cookie = CookieManager.getInstance().getCookie(url);
            if (cookie != null) r.addRequestHeader("Cookie", cookie);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
            toast("Download ho raha hai: " + name);
        } catch (Exception e) {
            toast("Download nahi hua: " + e.getMessage());
        }
    }

    /** Save bytes into Downloads; calls back with a content:// Uri other apps can open. */
    private interface Saved { void done(Uri uri); }

    private void saveToDownloads(String name, String mime, byte[] bytes, Saved cb) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Jaldhara");
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new Exception("save failed");
                try (OutputStream os = getContentResolver().openOutputStream(uri)) { os.write(bytes); }
                cb.done(uri);
            } else {
                Runnable work = () -> {
                    try {
                        File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Jaldhara");
                        dir.mkdirs();
                        File f = new File(dir, name);
                        try (FileOutputStream os = new FileOutputStream(f)) { os.write(bytes); }
                        MediaScannerConnection.scanFile(this, new String[]{f.getAbsolutePath()}, new String[]{mime},
                                (path, uri) -> runOnUiThread(() -> cb.done(uri)));
                    } catch (Exception e) {
                        toast("File save nahi hui: " + e.getMessage());
                    }
                };
                if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED) work.run();
                else { afterStoragePermission = work; requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_PERMS_STORAGE); }
            }
        } catch (Exception e) {
            toast("File save nahi hui: " + e.getMessage());
        }
    }

    private void toast(String m) {
        runOnUiThread(() -> Toast.makeText(this, m, Toast.LENGTH_LONG).show());
    }

    /** Called from the CRM page (window.JaldharaApp). */
    private class Bridge {
        @JavascriptInterface
        public boolean isApp() { return true; }

        @JavascriptInterface
        public void saveFile(String name, String mime, String base64) {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> saveToDownloads(name, mime, bytes, uri -> {
                toast("Save ho gaya: Downloads/Jaldhara/" + name);
                if (uri == null) return;
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, mime);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try { startActivity(i); } catch (Exception ignored) { }
            }));
        }

        @JavascriptInterface
        public void shareFile(String name, String mime, String base64, String text) {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> saveToDownloads(name, mime, bytes, uri -> {
                if (uri == null) { toast("Share nahi ho paya"); return; }
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType(mime);
                i.putExtra(Intent.EXTRA_STREAM, uri);
                if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(i, "Bhejein"));
            }));
        }

        @JavascriptInterface
        public void print(String jobName) {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                String job = (jobName == null || jobName.isEmpty()) ? "Jaldhara" : jobName;
                PrintDocumentAdapter adapter = web.createPrintDocumentAdapter(job);
                pm.print(job, adapter, new PrintAttributes.Builder().build());
            });
        }
    }
}
