//go:build windows

package ui

import (
	"path/filepath"
	"strings"
	"testing"
)

func TestWebView2ProfileDirFor(t *testing.T) {
	base := WebView2ProfileDir()
	if got := WebView2ProfileDirFor(""); got != base {
		t.Fatalf("empty root: got %q, want %q", got, base)
	}
	a := WebView2ProfileDirFor(`D:\ModAVD`)
	b := WebView2ProfileDirFor(`d:\modavd\`)
	c := WebView2ProfileDirFor(`D:\ModAVD-Other`)
	if a != b {
		t.Fatalf("case/trailing-slash mismatch: %q vs %q", a, b)
	}
	if a == c {
		t.Fatalf("distinct roots collided: %q", a)
	}
	if !strings.HasPrefix(filepath.Base(a), "ui-wv2-") {
		t.Fatalf("unexpected profile dir basename: %q", a)
	}
}
