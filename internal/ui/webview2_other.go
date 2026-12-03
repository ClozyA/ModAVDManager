//go:build !windows

package ui

import "modavd/internal/logx"

func launchServerWindow(url, rootDir string, _ bool, _ *logx.Logger) (*Window, error) {
	return LaunchWindow(rootDir, url)
}

func closeWebView2Window() {}
