//go:build windows

package ui

import (
	"crypto/sha256"
	"encoding/hex"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"modavd/internal/logx"
	"modavd/internal/win"
)

var (
	activeWV2Mu sync.Mutex
	activeWV2   *win.WebView2Window
)

// WebView2ProfileDir is the default WebView2 user-data directory under AppDataDir.
func WebView2ProfileDir() string { return filepath.Join(AppDataDir(), "ui-wv2") }

// WebView2ProfileDirFor returns a per-root WebView2 user-data directory so multiple managers running against
// different ModAVD roots do not contend on the same WebView2 profile lock.
func WebView2ProfileDirFor(rootDir string) string {
	clean := strings.TrimSpace(rootDir)
	if clean == "" {
		return WebView2ProfileDir()
	}
	sum := sha256.Sum256([]byte(strings.ToLower(filepath.Clean(clean))))
	return filepath.Join(AppDataDir(), "ui-wv2-"+hex.EncodeToString(sum[:8]))
}

func useEdgeWindow() bool {
	return strings.EqualFold(strings.TrimSpace(os.Getenv("MODAVD_WINDOW")), "edge")
}

func launchWebView2(url, profile string, dev bool) (*Window, error) {
	if useEdgeWindow() {
		return nil, win.ErrWebView2NotFound
	}
	wv, err := win.OpenWebView2Window(win.WebView2Options{
		Title:          "ModAVD 管理器",
		URL:            url,
		UserDataDir:    profile,
		Width:          1220,
		Height:         800,
		MinWidth:       860,
		MinHeight:      580,
		DevTools:       dev,
		OnOpenExternal: func(rawURL string) { _ = shellOpen(rawURL) },
	})
	if err != nil {
		return nil, err
	}
	activeWV2Mu.Lock()
	prev := activeWV2
	activeWV2 = wv
	activeWV2Mu.Unlock()
	if prev != nil && prev != wv {
		prev.Close()
	}
	go func() {
		<-wv.Done()
		activeWV2Mu.Lock()
		if activeWV2 == wv {
			activeWV2 = nil
		}
		activeWV2Mu.Unlock()
	}()
	return &Window{WebView2: true, Started: time.Now(), Done: wv.Done()}, nil
}

func launchServerWindow(url, rootDir string, dev bool, log *logx.Logger) (*Window, error) {
	if !useEdgeWindow() {
		w, err := launchWebView2(url, WebView2ProfileDirFor(rootDir), dev)
		if err == nil {
			return w, nil
		}
		if log != nil {
			log.Infof("WebView2 无边框窗口未启用，改用 Edge 窗口: %v", err)
		}
	}
	return launchEdgeOrBrowser(rootDir, url)
}

func toggleWebView2Window(toggle bool) (bool, error) {
	activeWV2Mu.Lock()
	wv := activeWV2
	activeWV2Mu.Unlock()
	if wv == nil {
		return false, nil
	}
	var ok bool
	if toggle {
		ok = wv.Toggle()
	} else {
		ok = wv.Show()
	}
	return ok, nil
}

func closeWebView2Window() {
	activeWV2Mu.Lock()
	wv := activeWV2
	activeWV2 = nil
	activeWV2Mu.Unlock()
	if wv != nil {
		wv.Close()
	}
}
