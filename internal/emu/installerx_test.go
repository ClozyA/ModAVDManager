package emu

import (
	"os"
	"path/filepath"
	"testing"

	"modavd/internal/root"
	"modavd/internal/testutil"
)

func TestParseInstallerXProbeAndNeedsInstall(t *testing.T) {
	want := installerXPayloadInfo{
		APKSHA: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
		XMLSHA: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
	}

	got, ok := parseInstallerXProbe("apk=" + want.APKSHA + "\nxml=" + want.XMLSHA + "\nnative=0\n")
	if !ok {
		t.Fatal("expected probe parse ok")
	}
	if installerXNeedsInstall(want, got) {
		t.Fatal("exact match with no stock installer should not need install")
	}

	gotNative, ok := parseInstallerXProbe("apk=" + want.APKSHA + "\nxml=" + want.XMLSHA + "\nnative=1\n")
	if !ok || !installerXNeedsInstall(want, gotNative) {
		t.Fatal("stock installer still present must trigger install")
	}

	gotAbsent, ok := parseInstallerXProbe("apk=\nxml=\nnative=1\n")
	if !ok || !installerXNeedsInstall(want, gotAbsent) {
		t.Fatal("absent apk/xml must trigger install")
	}

	if _, ok := parseInstallerXProbe("partial output"); ok {
		t.Fatal("incomplete output should not parse as ok")
	}
}

func TestInstallerXPayloadAndOwnPackages(t *testing.T) {
	dir := testutil.TempDir(t)
	r, err := root.New(dir)
	if err != nil {
		t.Fatal(err)
	}
	m := &Manager{Root: r}
	if _, ok := m.installerXPayload(); ok {
		t.Fatal("missing apk should report ok=false")
	}
	if err := os.MkdirAll(filepath.Dir(r.InstallerAPK()), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(r.InstallerAPK(), []byte("fake-apk"), 0o644); err != nil {
		t.Fatal(err)
	}
	info, ok := m.installerXPayload()
	if !ok || info.APKPath != r.InstallerAPK() || !isSHA256Hex(info.APKSHA) || !isSHA256Hex(info.XMLSHA) {
		t.Fatalf("unexpected payload info: %+v ok=%v", info, ok)
	}
	if got := parseInstallerXResult("copying...\nRESULT installed\n"); got != "installed" {
		t.Fatalf("parseInstallerXResult = %q", got)
	}
}
