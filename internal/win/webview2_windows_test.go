//go:build windows

package win

import "testing"

func TestParseAndCompareDotVersion(t *testing.T) {
	v1, ok := parseDotVersion("158.0.4370.45")
	if !ok || len(v1) != 4 || v1[0] != 158 || v1[3] != 45 {
		t.Fatalf("unexpected parse: %v, %v", v1, ok)
	}
	if _, ok := parseDotVersion("SetupMetrics"); ok {
		t.Fatal("non-numeric directory name should not parse as version")
	}
	v2, _ := parseDotVersion("159.0.100.1")
	if compareDotVersion(v2, v1) <= 0 {
		t.Fatalf("expected %v > %v", v2, v1)
	}
	if compareDotVersion(v1, v1) != 0 {
		t.Fatal("expected equal versions to compare 0")
	}
}

func TestParseHostMessageAndResizeHitTest(t *testing.T) {
	msg, ok := parseHostMessage(`{"type":"resize","edge":"bottom-right"}`)
	if !ok || msg.Type != "resize" || msg.Edge != "bottom-right" {
		t.Fatalf("unexpected msg: %+v, %v", msg, ok)
	}
	if ht := resizeHitTest(msg.Edge); ht != htBottomRight {
		t.Fatalf("got ht=%d, want %d", ht, htBottomRight)
	}
	msg2, ok := parseHostMessage(`"{\"type\":\"theme\",\"dark\":true}"`)
	if !ok || msg2.Type != "theme" || !msg2.Dark {
		t.Fatalf("double-encoded JSON should parse: %+v, %v", msg2, ok)
	}
	if _, ok := parseHostMessage(`not-json`); ok {
		t.Fatal("invalid JSON should fail")
	}
}
