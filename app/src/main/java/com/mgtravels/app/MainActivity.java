package com.mgtravels.app;

import android.annotation.SuppressLint;
import android.annotation.TargetApi;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String APP_HOST = "appassets.mgtravels.local";
    private static final String APP_ORIGIN = "https://" + APP_HOST;
    private static final int FILE_CHOOSER_REQUEST_CODE = 1001;
    private static final int EXPORT_FILE_REQUEST_CODE = 1002;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingExportContent;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View view, WindowInsets insets) {
                return applySystemWindowInsets(view, insets);
            }
        });
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        webView.addJavascriptInterface(new AndroidBridge(), "MGTravelsAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(
                    WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (url != null && APP_HOST.equalsIgnoreCase(url.getHost())) {
                    return serveLocalAsset(url.getPath());
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(
                    WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) {
                    return false;
                }
                String scheme = uri.getScheme() != null
                        ? uri.getScheme().toLowerCase(Locale.ROOT)
                        : "";
                if ("blob".equals(scheme) || "data".equals(scheme) || "about".equals(scheme)) {
                    return false;
                }
                if (APP_HOST.equalsIgnoreCase(uri.getHost())) {
                    return false;
                }
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                    startActivity(intent);
                } catch (Exception ignored) {
                    // No external handler installed for this URI scheme
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> filePathCallbackParam,
                    FileChooserParams fileChooserParams) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = filePathCallbackParam;

                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");

                try {
                    startActivityForResult(
                            Intent.createChooser(intent, "Select File"),
                            FILE_CHOOSER_REQUEST_CODE);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(APP_ORIGIN + "/index.html");
        }
    }

    @SuppressWarnings("deprecation")
    private WindowInsets applySystemWindowInsets(View view, WindowInsets insets) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            return Api30InsetsHelper.apply(view, insets);
        }
        view.setPadding(
                insets.getSystemWindowInsetLeft(),
                insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),
                insets.getSystemWindowInsetBottom());
        return insets.consumeSystemWindowInsets();
    }

    @TargetApi(Build.VERSION_CODES.R)
    private static class Api30InsetsHelper {
        static WindowInsets apply(View view, WindowInsets insets) {
            android.graphics.Insets sys = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
            view.setPadding(sys.left, sys.top, sys.right, sys.bottom);
            return WindowInsets.CONSUMED;
        }
    }

    private class AndroidBridge {
        @JavascriptInterface
        public void saveExportFile(final String filename, final String mimeType, final String content) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingExportContent = content != null ? content : "";
                    String cleanMime = "*/*";
                    if (mimeType != null && !mimeType.trim().isEmpty()) {
                        int semi = mimeType.indexOf(';');
                        cleanMime = (semi > 0 ? mimeType.substring(0, semi) : mimeType).trim();
                    }

                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType(cleanMime);
                    intent.putExtra(
                            Intent.EXTRA_TITLE,
                            (filename != null && !filename.trim().isEmpty())
                                    ? filename.trim()
                                    : "mg-travels-export.txt");

                    try {
                        startActivityForResult(intent, EXPORT_FILE_REQUEST_CODE);
                    } catch (Exception e) {
                        pendingExportContent = null;
                        Toast.makeText(
                                MainActivity.this,
                                "Unable to open file saver on this device.",
                                Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }

        @JavascriptInterface
        public void printPage(final String jobName) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (webView == null) {
                        return;
                    }
                    PrintManager printManager =
                            (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    if (printManager == null) {
                        Toast.makeText(
                                MainActivity.this,
                                "Printing service is unavailable on this device.",
                                Toast.LENGTH_SHORT).show();
                        return;
                    }
                    String safeJob = (jobName != null && !jobName.trim().isEmpty())
                            ? jobName.trim()
                            : "MG TRAVELS Document";
                    PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(safeJob);
                    printManager.print(safeJob, adapter, new PrintAttributes.Builder().build());
                }
            });
        }
    }

    private WebResourceResponse serveLocalAsset(String rawPath) {
        String path = (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath))
                ? "index.html"
                : rawPath.replaceFirst("^/+", "");

        if (path.contains("..")) {
            path = "index.html";
        }

        String assetPath = "www/" + path;
        try {
            InputStream stream = getAssets().open(assetPath);
            return new WebResourceResponse(
                    detectMimeType(path),
                    detectEncoding(path),
                    stream);
        } catch (IOException notFound) {
            try {
                InputStream fallback = getAssets().open("www/index.html");
                return new WebResourceResponse("text/html", "UTF-8", fallback);
            } catch (IOException ignored) {
                return null;
            }
        }
    }

    private String detectMimeType(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".ttf")) return "font/ttf";
        return "application/octet-stream";
    }

    private String detectEncoding(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html")
                || lower.endsWith(".js")
                || lower.endsWith(".mjs")
                || lower.endsWith(".css")
                || lower.endsWith(".json")
                || lower.endsWith(".svg")) {
            return "UTF-8";
        }
        return null;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST_CODE) {
            if (filePathCallback != null) {
                Uri[] results = null;
                if (resultCode == Activity.RESULT_OK && data != null && data.getData() != null) {
                    results = new Uri[] { data.getData() };
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
            return;
        }
        if (requestCode == EXPORT_FILE_REQUEST_CODE) {
            if (resultCode == Activity.RESULT_OK
                    && data != null
                    && data.getData() != null
                    && pendingExportContent != null) {
                Uri destUri = data.getData();
                try (OutputStream os = getContentResolver().openOutputStream(destUri)) {
                    if (os != null) {
                        os.write(pendingExportContent.getBytes(StandardCharsets.UTF_8));
                        os.flush();
                        Toast.makeText(this, "Export file saved.", Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    Toast.makeText(this, "Failed to save export file.", Toast.LENGTH_SHORT).show();
                }
            }
            pendingExportContent = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
